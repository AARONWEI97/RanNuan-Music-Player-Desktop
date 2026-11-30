import { Channel, invoke, isTauri, Resource } from '@tauri-apps/api/core'
import { useSettingsStore, type SongResult } from '@shared'
import { getMusicUrl } from '@shared/api/music'
import { musicParser } from '@shared/services/musicParser'
import { useDesktopPreferences } from '@/store/desktopPreferences'
import { getSongAlbum, getSongArtists, isOnlineSong, type MusicEntity } from './songMetadata'
import { showToast } from './toast'

export type DownloadState = 'queued' | 'downloading' | 'completed' | 'failed' | 'cancelled'

export interface SongMeta {
  artists?: MusicEntity[]
  albumId?: number
  picUrl?: string
  album?: string
}

export interface DownloadTask extends SongMeta {
  taskId: string
  songId: number
  songName: string
  artist?: string
  state: DownloadState
  progress: number
  loaded: number
  total: number
  createdAt: number
  error?: string
}

interface QueuedDownload {
  task: DownloadTask
  directory: string | null
  source: string | SongResult
}

interface DownloadProgress {
  loaded: number
  total: number | null
}

interface SavedDownload {
  directory?: string
  fileName: string
  fileSize: number
}

type ProgressCallback = (taskId: string, progress: number, loaded: number, total: number) => void
type StateCallback = (taskId: string, state: DownloadState, error?: string, file?: SavedDownload) => void
type TaskQueuedCallback = (task: DownloadTask) => void

const MAX_CONCURRENT = 2
const queue: QueuedDownload[] = []
const controllers = new Map<string, AbortController>()
let running = 0
let sequence = 0

let onProgress: ProgressCallback | null = null
let onStateChange: StateCallback | null = null
let onTaskQueued: TaskQueuedCallback | null = null

export function setDownloadCallbacks(
  progress: ProgressCallback,
  state: StateCallback,
  queued: TaskQueuedCallback,
) {
  onProgress = progress
  onStateChange = state
  onTaskQueued = queued
}

function errorKind(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'kind' in error ? error.kind : undefined
}

function errorMessage(error: unknown): string {
  return typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : String(error)
}

async function saveNativeDownload(
  url: string,
  directory: string | null,
  name: string,
  signal: AbortSignal,
  reportProgress: (progress: DownloadProgress) => void,
): Promise<SavedDownload> {
  const resource = new Resource(await invoke<number>('create_music_download'))
  let closing: Promise<void> | undefined
  const close = () => closing ??= resource.close()
  const cancel = () => { void close().catch(console.warn) }

  signal.addEventListener('abort', cancel, { once: true })
  try {
    signal.throwIfAborted()
    const onProgress = new Channel<DownloadProgress>(reportProgress)
    return await invoke('download_music_file', { rid: resource.rid, url, directory, name, onProgress })
  } finally {
    signal.removeEventListener('abort', cancel)
    await close().catch(console.warn)
  }
}

async function saveBrowserDownload(
  url: string,
  name: string,
  signal: AbortSignal,
  reportProgress: (progress: DownloadProgress) => void,
): Promise<SavedDownload> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  if (!response.body) throw new Error('音源未返回文件')

  const total = Number(response.headers.get('content-length')) || null
  const reader = response.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let loaded = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    loaded += value.length
    reportProgress({ loaded, total })
  }
  signal.throwIfAborted()
  if (!loaded) throw new Error('音源返回了空文件')

  const fileName = name + '.mp3'
  const blobUrl = URL.createObjectURL(new Blob(chunks, { type: 'application/octet-stream' }))
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000)
  return { fileName, fileSize: loaded }
}

async function* downloadUrls(source: string | SongResult, signal: AbortSignal): AsyncGenerator<string> {
  if (typeof source === 'string') {
    yield source
    return
  }
  const quality = useSettingsStore.getState().musicQuality
  try {
    const response = await getMusicUrl(Number(source.id), true, signal)
    const media = response?.data?.data?.[0]
    if (media?.url && !media.freeTrialInfo) yield media.url
  } catch (error) {
    signal.throwIfAborted()
    console.warn('[Download] Download URL request failed:', errorMessage(error))
  }
  signal.throwIfAborted()
  yield* musicParser.parseDownloadUrls(source, quality, signal)
}

async function doDownload({ task, source, directory }: QueuedDownload) {
  const { taskId, songName, artist } = task
  const controller = new AbortController()
  const { signal } = controller
  controllers.set(taskId, controller)
  onStateChange?.(taskId, 'downloading')

  try {
    const name = (songName || '未知歌曲') + (artist ? ' - ' + artist : '')
    const attempted = new Set<string>()
    let lastError: unknown
    const reportProgress = ({ loaded, total }: DownloadProgress) => {
      const progress = total ? Math.min(99, Math.round(loaded / total * 100)) : 0
      onProgress?.(taskId, progress, loaded, total ?? 0)
    }

    for await (const url of downloadUrls(source, signal)) {
      signal.throwIfAborted()
      if (!/^https?:\/\//i.test(url) || attempted.has(url)) continue
      attempted.add(url)
      reportProgress({ loaded: 0, total: null })

      let file: SavedDownload
      try {
        file = isTauri()
          ? await saveNativeDownload(url, directory, name, signal, reportProgress)
          : await saveBrowserDownload(url, name, signal, reportProgress)
      } catch (error) {
        signal.throwIfAborted()
        if (isTauri() && errorKind(error) !== 'media') throw error
        lastError = error
        continue
      }

      onStateChange?.(taskId, 'completed', undefined, file)
      showToast('下载完成', songName)
      return
    }

    signal.throwIfAborted()
    throw lastError ?? new Error('未找到可用的下载链接')
  } catch (error) {
    if (signal.aborted || errorKind(error) === 'cancelled') {
      onStateChange?.(taskId, 'cancelled')
    } else {
      const message = errorMessage(error)
      onStateChange?.(taskId, 'failed', message)
      showToast('下载失败', songName + ' · ' + message)
    }
  } finally {
    controllers.delete(taskId)
    running--
    pumpQueue()
  }
}

function pumpQueue() {
  while (running < MAX_CONCURRENT && queue.length > 0) {
    const next = queue.shift()
    if (!next) break
    running++
    void doDownload(next)
  }
}

function enqueueDownload(
  songId: number,
  songName: string,
  source: string | SongResult,
  artist?: string,
  meta?: SongMeta,
): string {
  const createdAt = Date.now()
  const task: DownloadTask = {
    ...meta,
    taskId: 'dl_' + songId + '_' + createdAt + '_' + sequence++,
    songId,
    songName,
    artist,
    state: 'queued',
    progress: 0,
    loaded: 0,
    total: 0,
    createdAt,
  }
  const { downloadDirectory: directory } = useDesktopPreferences.getState()
  queue.push({ task, directory, source })
  onTaskQueued?.(task)
  pumpQueue()
  return task.taskId
}

export function addDownload(
  songId: number,
  songName: string,
  url: string,
  artist?: string,
  meta?: SongMeta,
): string {
  return enqueueDownload(songId, songName, url, artist, meta)
}

export const downloadSong = addDownload

export function queueSongDownload(song: SongResult): boolean {
  if (!isOnlineSong(song)) return false
  const artists = getSongArtists(song)
  const artist = artists.map(item => item.name).join(' / ') || undefined
  const album = getSongAlbum(song)
  enqueueDownload(Number(song.id), song.name, song, artist, {
    picUrl: song.picUrl || album?.picUrl,
    album: album?.name,
    artists,
    albumId: album?.id,
  })
  showToast('已加入下载队列', song.name)
  return true
}

export function batchDownload(songs: Array<{ songId: number; songName: string; url: string; artist?: string; picUrl?: string; album?: string }>) {
  const ids = songs.map(song => addDownload(song.songId, song.songName, song.url, song.artist, {
    picUrl: song.picUrl,
    album: song.album,
  }))
  showToast('批量下载', songs.length + ' 首歌曲已加入队列')
  return ids
}

export function cancelDownload(taskId: string) {
  controllers.get(taskId)?.abort()
  const index = queue.findIndex(({ task }) => task.taskId === taskId)
  if (index >= 0) {
    queue.splice(index, 1)
    onStateChange?.(taskId, 'cancelled')
  }
}

export function getQueueSnapshot(): DownloadTask[] {
  return queue.map(({ task }) => task)
}
