use std::{
    io,
    path::{Path, PathBuf},
    sync::{Arc, OnceLock},
    time::{Duration, Instant},
};

use reqwest::{header::CONTENT_TYPE, Client, Url};
use serde::Serialize;
use tauri::{ipc::Channel, AppHandle, Manager, Resource, ResourceId, Webview, Window};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;
use tempfile::NamedTempFile;
use tokio::io::AsyncWriteExt;
use tokio_util::sync::CancellationToken;

fn default_directory(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .download_dir()
        .or_else(|_| app.path().home_dir().map(|home| home.join("Downloads")))
        .map_err(|error| error.to_string())
}

fn download_directory(app: &AppHandle, directory: Option<PathBuf>) -> Result<PathBuf, String> {
    if let Some(path) = directory {
        if !path.is_absolute() || !path.is_dir() {
            return Err("下载文件夹不可用，请在设置中重新选择".into());
        }
        return Ok(path);
    }
    let path = default_directory(app)?;
    std::fs::create_dir_all(&path).map_err(|error| error.to_string())?;
    Ok(path)
}

#[tauri::command]
pub(crate) fn get_downloads_path(app: AppHandle) -> Result<PathBuf, String> {
    default_directory(&app)
}

#[tauri::command]
pub(crate) async fn choose_download_directory(
    window: Window,
    current_directory: Option<PathBuf>,
) -> Result<Option<PathBuf>, String> {
    let mut dialog = window.dialog().file().set_title("选择歌曲下载文件夹");
    dialog = dialog.set_parent(&window);
    if let Some(path) = current_directory.filter(|path| path.is_dir()) {
        dialog = dialog.set_directory(path);
    }
    let (sender, receiver) = tokio::sync::oneshot::channel();
    dialog.pick_folder(move |path| {
        let _ = sender.send(path);
    });
    receiver
        .await
        .map_err(|error| error.to_string())?
        .map(|path| path.into_path().map_err(|error| error.to_string()))
        .transpose()
}

#[tauri::command]
pub(crate) fn open_downloads_folder(
    app: AppHandle,
    directory: Option<PathBuf>,
) -> Result<(), String> {
    let path = download_directory(&app, directory)?;
    app.opener()
        .open_path(path.to_string_lossy(), None::<&str>)
        .map_err(|error| error.to_string())
}

struct MusicDownload(CancellationToken);

impl Resource for MusicDownload {
    fn close(self: Arc<Self>) {
        self.0.cancel();
    }
}

#[tauri::command]
pub(crate) fn create_music_download(webview: Webview) -> ResourceId {
    webview
        .resources_table()
        .add(MusicDownload(CancellationToken::new()))
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub(crate) enum DownloadError {
    Media(String),
    Storage(String),
    Cancelled,
}

impl From<reqwest::Error> for DownloadError {
    fn from(error: reqwest::Error) -> Self {
        Self::Media(error.without_url().to_string())
    }
}

impl From<io::Error> for DownloadError {
    fn from(error: io::Error) -> Self {
        Self::Storage(error.to_string())
    }
}

#[derive(Serialize)]
pub(crate) struct DownloadProgress {
    loaded: u64,
    total: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct SavedMusic {
    directory: PathBuf,
    file_name: String,
    file_size: u64,
}

fn media_client() -> Result<&'static Client, DownloadError> {
    static CLIENT: OnceLock<Client> = OnceLock::new();
    if let Some(client) = CLIENT.get() {
        return Ok(client);
    }
    let client = Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .read_timeout(Duration::from_secs(20))
        .user_agent("RanNuan Music")
        .build()?;
    Ok(CLIENT.get_or_init(|| client))
}

#[tauri::command]
pub(crate) async fn download_music_file(
    webview: Webview,
    app: AppHandle,
    rid: ResourceId,
    directory: Option<PathBuf>,
    name: String,
    url: String,
    on_progress: Channel<DownloadProgress>,
) -> Result<SavedMusic, DownloadError> {
    let transfer = webview
        .resources_table()
        .get::<MusicDownload>(rid)
        .map_err(|_| DownloadError::Cancelled)?;
    let directory = download_directory(&app, directory).map_err(DownloadError::Storage)?;
    save_music(
        media_client()?,
        directory,
        &name,
        &url,
        &transfer.0,
        |progress| {
            let _ = on_progress.send(progress);
        },
    )
    .await
}

async fn save_music(
    client: &Client,
    directory: PathBuf,
    name: &str,
    url: &str,
    cancel: &CancellationToken,
    on_progress: impl FnMut(DownloadProgress),
) -> Result<SavedMusic, DownloadError> {
    let (file, extension, file_size) = tokio::select! {
        biased;
        _ = cancel.cancelled() => return Err(DownloadError::Cancelled),
        result = transfer_music(client, &directory, url, on_progress) => result?,
    };
    let file_name = persist_music(file, &directory, &safe_file_stem(name), extension)?;
    Ok(SavedMusic {
        directory,
        file_name,
        file_size,
    })
}

async fn transfer_music(
    client: &Client,
    directory: &Path,
    url: &str,
    mut on_progress: impl FnMut(DownloadProgress),
) -> Result<(NamedTempFile, &'static str, u64), DownloadError> {
    let mut response = client.get(url).send().await?.error_for_status()?;
    let total = response.content_length();
    let content_type = response
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("")
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    let first_chunk = response
        .chunk()
        .await?
        .ok_or_else(|| DownloadError::Media("音源返回了空文件".into()))?;
    let extension = audio_extension(&first_chunk, &content_type, response.url())
        .ok_or_else(|| DownloadError::Media("音源未返回可识别的音频文件".into()))?;

    let temporary = tempfile::Builder::new()
        .prefix(".rannuan-")
        .suffix(".part")
        .tempfile_in(directory)?;
    let mut file = tokio::fs::File::from_std(temporary.reopen()?);
    file.write_all(&first_chunk).await?;
    let mut loaded = first_chunk.len() as u64;
    on_progress(DownloadProgress { loaded, total });
    let mut last_progress = Instant::now();
    while let Some(chunk) = response.chunk().await? {
        file.write_all(&chunk).await?;
        loaded += chunk.len() as u64;
        if last_progress.elapsed() >= Duration::from_millis(100) {
            on_progress(DownloadProgress { loaded, total });
            last_progress = Instant::now();
        }
    }
    file.flush().await?;
    Ok((temporary, extension, loaded))
}

fn audio_extension(bytes: &[u8], content_type: &str, url: &Url) -> Option<&'static str> {
    if bytes.starts_with(b"fLaC") {
        return Some("flac");
    }
    if bytes.starts_with(b"ID3") {
        return Some("mp3");
    }
    if bytes.starts_with(b"OggS") {
        return Some(if bytes.windows(8).any(|part| part == b"OpusHead") {
            "opus"
        } else {
            "ogg"
        });
    }
    if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WAVE") {
        return Some("wav");
    }
    if bytes.get(4..8) == Some(b"ftyp") {
        return Some("m4a");
    }

    let extension = match content_type {
        "audio/mpeg" | "audio/mp3" => Some("mp3"),
        "audio/flac" | "audio/x-flac" => Some("flac"),
        "audio/wav" | "audio/wave" | "audio/x-wav" => Some("wav"),
        "audio/mp4" | "audio/x-m4a" => Some("m4a"),
        "audio/aac" | "audio/aacp" => Some("aac"),
        "audio/ogg" | "application/ogg" => Some("ogg"),
        "audio/opus" => Some("opus"),
        "audio/webm" => Some("webm"),
        "audio/ape" | "audio/x-ape" => Some("ape"),
        "" | "application/octet-stream" | "binary/octet-stream" => {
            let (_, suffix) = url.path().rsplit_once('.').unwrap_or_default();
            match suffix.to_ascii_lowercase().as_str() {
                "mp3" => Some("mp3"),
                "flac" => Some("flac"),
                "wav" => Some("wav"),
                "m4a" => Some("m4a"),
                "aac" => Some("aac"),
                "ogg" => Some("ogg"),
                "opus" => Some("opus"),
                "webm" => Some("webm"),
                "ape" => Some("ape"),
                _ => None,
            }
        }
        _ => None,
    };
    if extension.is_some() {
        return extension;
    }
    if matches!(
        content_type,
        "" | "application/octet-stream" | "binary/octet-stream"
    ) && bytes.len() >= 2
        && bytes[0] == 0xff
        && bytes[1] & 0xe0 == 0xe0
    {
        return Some(if bytes[1] & 0xf6 == 0xf0 {
            "aac"
        } else {
            "mp3"
        });
    }
    None
}

fn safe_file_stem(name: &str) -> String {
    let mut stem = String::new();
    for character in name.chars() {
        if stem.len() + character.len_utf8() > 200 {
            break;
        }
        stem.push(
            if character.is_control() || r#"\/:*?"<>|"#.contains(character) {
                '_'
            } else {
                character
            },
        );
    }
    let stem = stem.trim_matches([' ', '.']);
    if stem.is_empty() {
        return "未知歌曲".into();
    }
    let first = stem
        .split('.')
        .next()
        .unwrap_or(stem)
        .trim_end()
        .to_ascii_uppercase();
    match first.as_str() {
        "CON" | "PRN" | "AUX" | "NUL" | "COM1" | "COM2" | "COM3" | "COM4" | "COM5" | "COM6"
        | "COM7" | "COM8" | "COM9" | "COM¹" | "COM²" | "COM³" | "LPT1" | "LPT2" | "LPT3"
        | "LPT4" | "LPT5" | "LPT6" | "LPT7" | "LPT8" | "LPT9" | "LPT¹" | "LPT²" | "LPT³" => {
            format!("_{stem}")
        }
        _ => stem.into(),
    }
}

fn persist_music(
    mut file: NamedTempFile,
    directory: &Path,
    stem: &str,
    extension: &str,
) -> io::Result<String> {
    for number in 0.. {
        let file_name = if number == 0 {
            format!("{stem}.{extension}")
        } else {
            format!("{stem} ({number}).{extension}")
        };
        match file.persist_noclobber(directory.join(&file_name)) {
            Ok(_) => return Ok(file_name),
            Err(error) if error.error.kind() == io::ErrorKind::AlreadyExists => file = error.file,
            Err(error) => return Err(error.error),
        }
    }
    unreachable!()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::{Read, Write},
        net::{TcpListener, TcpStream},
        thread,
    };

    fn serve(handler: impl FnOnce(TcpStream) + Send + 'static) -> (String, thread::JoinHandle<()>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/stream", listener.local_addr().unwrap());
        let server = thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = [0; 4096];
            assert!(stream.read(&mut request).unwrap() > 0);
            handler(stream);
        });
        (url, server)
    }

    fn test_client() -> Client {
        Client::builder()
            .no_proxy()
            .timeout(Duration::from_secs(5))
            .build()
            .unwrap()
    }

    #[tokio::test]
    async fn saves_audio_to_selected_directory_without_overwriting() {
        let directory = tempfile::tempdir().unwrap();
        let original = directory.path().join("测试_歌曲.flac");
        std::fs::write(&original, b"original").unwrap();
        let (url, server) = serve(|mut stream| {
            stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: 8\r\nConnection: close\r\n\r\nfLaCtest").unwrap();
        });
        let saved = save_music(
            &test_client(),
            directory.path().into(),
            "测试/歌曲",
            &url,
            &CancellationToken::new(),
            |_| {},
        )
        .await
        .unwrap();
        server.join().unwrap();

        assert_eq!(saved.directory, directory.path());
        assert_eq!(saved.file_name, "测试_歌曲 (1).flac");
        assert_eq!(saved.file_size, 8);
        assert_eq!(std::fs::read(original).unwrap(), b"original");
        assert_eq!(
            std::fs::read(saved.directory.join(saved.file_name)).unwrap(),
            b"fLaCtest"
        );
        assert_eq!(std::fs::read_dir(directory.path()).unwrap().count(), 2);
    }

    #[tokio::test]
    async fn rejects_html_and_removes_incomplete_audio() {
        let responses: [&[u8]; 2] = [
            b"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: 6\r\nConnection: close\r\n\r\n<html>",
            b"HTTP/1.1 200 OK\r\nContent-Type: audio/mpeg\r\nContent-Length: 1000\r\nConnection: close\r\n\r\nID3",
        ];
        let directory = tempfile::tempdir().unwrap();
        for response in responses {
            let (url, server) = serve(move |mut stream| stream.write_all(response).unwrap());
            let result = save_music(
                &test_client(),
                directory.path().into(),
                "Test",
                &url,
                &CancellationToken::new(),
                |_| {},
            )
            .await;
            server.join().unwrap();
            assert!(matches!(result, Err(DownloadError::Media(_))));
            assert_eq!(std::fs::read_dir(directory.path()).unwrap().count(), 0);
        }
    }

    #[tokio::test]
    async fn cancelling_a_transfer_removes_the_temporary_file() {
        let directory = tempfile::tempdir().unwrap();
        let (release, done) = std::sync::mpsc::channel();
        let (url, server) = serve(move |mut stream| {
            stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: audio/mpeg\r\nContent-Length: 1000\r\nConnection: close\r\n\r\nID3").unwrap();
            done.recv_timeout(Duration::from_secs(5)).unwrap();
        });
        let cancel = CancellationToken::new();
        let result = save_music(
            &test_client(),
            directory.path().into(),
            "Test",
            &url,
            &cancel,
            |_| {
                cancel.cancel();
            },
        )
        .await;
        release.send(()).unwrap();
        server.join().unwrap();
        assert!(matches!(result, Err(DownloadError::Cancelled)));
        assert_eq!(std::fs::read_dir(directory.path()).unwrap().count(), 0);
    }
}
