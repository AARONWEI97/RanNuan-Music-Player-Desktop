import { invoke, isTauri } from '@tauri-apps/api/core'
import { showToast } from '@/utils/toast'

let defaultDownloadsPath: string | undefined

export async function getDownloadsPath(): Promise<string> {
  if (!isTauri()) return '浏览器的下载目录'
  defaultDownloadsPath ??= await invoke<string>('get_downloads_path')
  return defaultDownloadsPath
}

export async function chooseDownloadDirectory(currentDirectory: string | null): Promise<string | null> {
  return invoke('choose_download_directory', {
    currentDirectory: currentDirectory ?? await getDownloadsPath().catch(() => null),
  })
}

export async function openDownloadsFolder(directory: string | null): Promise<void> {
  if (!isTauri()) return
  try {
    await invoke('open_downloads_folder', { directory })
  } catch (error) {
    showToast('无法打开下载文件夹', String(error))
  }
}
