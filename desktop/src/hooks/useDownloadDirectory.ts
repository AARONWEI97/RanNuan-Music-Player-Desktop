import { useEffect, useState } from 'react'
import { getDownloadsPath } from '@/services/shellService'
import { useDesktopPreferences } from '@/store/desktopPreferences'

export function useDownloadDirectory() {
  const directory = useDesktopPreferences(state => state.downloadDirectory)
  const [defaultPath, setDefaultPath] = useState('系统下载文件夹')

  useEffect(() => {
    let active = true
    getDownloadsPath().then(path => {
      if (active) setDefaultPath(path)
    }, () => {})
    return () => { active = false }
  }, [])

  return { directory, defaultPath, currentPath: directory ?? defaultPath }
}
