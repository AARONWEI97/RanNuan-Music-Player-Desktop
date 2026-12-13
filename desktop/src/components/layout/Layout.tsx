import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useState, useCallback, useRef } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow, LogicalSize, LogicalPosition } from '@tauri-apps/api/window'
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts'
import { usePageScroll } from '@/hooks/usePageScroll'
import { useBackNavigation } from '@/hooks/useBackNavigation'
import { togglePlay } from '@/services/audioService'
import { useContextMenu, hideContextMenu } from '@/hooks/useContextMenu'
import { matchPath, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import PlayerBar from './PlayerBar'
import TitleBar from './TitleBar'
import PlaylistDrawer from './PlaylistDrawer'
import GlobalSearch from './GlobalSearch'
import MiniPlayer from './MiniPlayer'
import FloatingLyrics from './FloatingLyrics'
import ToastContainer from '@/components/common/Toast'
import ContextMenu from '@/components/common/ContextMenu'
import AddToPlaylistModal from '@/components/common/AddToPlaylistModal'
import DownloadProgressToast from '@/components/common/DownloadProgressToast'
import { showToast } from '@/utils/toast'
import { useDesktopPreferences } from '@/store/desktopPreferences'

const MINI_WIDTH = 360
const MINI_HEIGHT = 72
const MINI_EXPANDED_HEIGHT = 400

interface SavedWindowState {
  width: number
  height: number
  x: number
  y: number
  isMaximized: boolean
}

export default function Layout({ children }: { children: ReactNode }) {
  useGlobalShortcuts()
  const { menu } = useContextMenu()
  const location = useLocation()
  const isSongDetail = Boolean(matchPath('/song/:id', location.pathname))
  const isUniverse = location.pathname === '/universe'
  const goBack = useBackNavigation()
  useEffect(() => { hideContextMenu() }, [location.key])
  const [isMiniPlayer, setIsMiniPlayer] = useState(false)
  const { mainRef, contentRef } = usePageScroll(isMiniPlayer)
  const detailExit = useRef<Animation | null>(null)
  const [taskbarDocked, setTaskbarDocked] = useState(false)
  const savedWindowState = useRef<SavedWindowState | null>(null)

  useLayoutEffect(() => () => {
    detailExit.current?.cancel()
    detailExit.current = null
  }, [location.key, isMiniPlayer])

  const closeSongDetail = async () => {
    if (detailExit.current) return
    const main = mainRef.current
    if (!main?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      goBack()
      return
    }

    const { opacity, transform } = getComputedStyle(main)
    const animation = main.animate([{ opacity, transform }, { opacity: 0, transform: 'translateY(24px)' }], {
      duration: 180,
      easing: 'cubic-bezier(.4, 0, 1, 1)',
      fill: 'forwards',
    })
    detailExit.current = animation
    await animation.finished.catch(() => {})
    if (detailExit.current === animation) goBack()
  }

  useEffect(() => {
    if (!isTauri()) return
    let unlisten: (() => void) | undefined
    let disposed = false
    import('@tauri-apps/api/core').then(({ invoke }) => {
      invoke<boolean>('is_taskbar_mini_open')
        .then((open) => { if (!disposed) setTaskbarDocked(open) })
        .catch(() => {})
    })
    import('@tauri-apps/api/event').then(({ listen }) => {
      listen<boolean>('taskbar-mini:visible', (event) => {
        setTaskbarDocked(!!event.payload)
      }).then((fn) => {
        if (disposed) fn()
        else unlisten = fn
      })
    })
    return () => {
      disposed = true
      unlisten?.()
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const interactive = e.target instanceof Element &&
        e.target.closest('input, textarea, select, button, a[href], [contenteditable="true"], [role="button"]')
      if (!e.defaultPrevented && e.code === 'Space' && !interactive) {
        e.preventDefault()
        togglePlay()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // 进入迷你模式：缩小窗口
  const enterMiniMode = useCallback(async () => {
    if (!isTauri()) {
      setIsMiniPlayer(true)
      return
    }
    const appWindow = getCurrentWindow()
    try {
      // 保存当前窗口状态
      const isMaximized = await appWindow.isMaximized()
      let outerPos = await appWindow.outerPosition()
      let outerSize = await appWindow.outerSize()

      // 如果最大化，先取消最大化以获取真实位置
      if (isMaximized) {
        await appWindow.unmaximize()
        // 等待窗口状态更新
        await new Promise((r) => setTimeout(r, 50))
        outerPos = await appWindow.outerPosition()
        outerSize = await appWindow.outerSize()
      }

      savedWindowState.current = {
        width: outerSize.width,
        height: outerSize.height,
        x: outerPos.x,
        y: outerPos.y,
        isMaximized
      }

      // 取消最小尺寸限制
      await appWindow.setMinSize(new LogicalSize(1, 1))
      // 设置最大尺寸限制为迷你尺寸（防止用户拖拽调整大小）
      await appWindow.setMaxSize(new LogicalSize(MINI_WIDTH, MINI_HEIGHT))
      // 设置为不可调整大小
      await appWindow.setResizable(false)
      // 取消最大化（如果还是的话）
      if (await appWindow.isMaximized()) {
        await appWindow.unmaximize()
      }
      // 缩小窗口到迷你尺寸
      await appWindow.setSize(new LogicalSize(MINI_WIDTH, MINI_HEIGHT))
      // 置顶
      await appWindow.setAlwaysOnTop(true)

      setIsMiniPlayer(true)
    } catch (err) {
      console.error('进入迷你模式失败:', err)
      setIsMiniPlayer(true)
    }
  }, [])

  // 退出迷你模式：恢复窗口
  const exitMiniMode = useCallback(async () => {
    if (!isTauri()) {
      setIsMiniPlayer(false)
      return
    }
    const appWindow = getCurrentWindow()
    try {
      const saved = savedWindowState.current
      // 恢复可调整大小
      await appWindow.setResizable(true)
      // 取消最大尺寸限制
      await appWindow.setMaxSize(null)
      // 取消置顶
      await appWindow.setAlwaysOnTop(false)

      if (saved) {
        // 恢复最小尺寸
        await appWindow.setMinSize(new LogicalSize(900, 600))
        // 先设置位置再设置大小
        await appWindow.setPosition(new LogicalPosition(saved.x, saved.y))
        // 恢复窗口大小（限制不超过当前默认最大尺寸，防止旧缓存数据过大）
        const restoreWidth = Math.min(saved.width, 1100)
        const restoreHeight = Math.min(saved.height, 720)
        await appWindow.setSize(new LogicalSize(restoreWidth, restoreHeight))
        // 如果之前是最大化，恢复最大化
        if (saved.isMaximized) {
          await appWindow.maximize()
        }
      } else {
        // 没有保存的状态，使用默认值
        await appWindow.setMinSize(new LogicalSize(900, 600))
        await appWindow.setSize(new LogicalSize(1100, 720))
        await appWindow.center()
      }

      setIsMiniPlayer(false)
    } catch (err) {
      console.error('退出迷你模式失败:', err)
      setIsMiniPlayer(false)
    }
  }, [])

  // Windows 把迷你播放条嵌进任务栏；其他系统或初始化失败时回退成缩小主窗口。
  const toggleMini = useCallback(async () => {
    const preferTaskbar = useDesktopPreferences.getState().miniPlayerMode === 'automatic'
    if (isTauri() && (taskbarDocked || (!isMiniPlayer && preferTaskbar))) {
      try {
        await invoke<boolean>('toggle_taskbar_mini')
        return
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (!msg.includes('仅支持 Windows')) {
          showToast('任务栏迷你播放不可用', '已改用窗口内迷你模式')
        }
      }
    }
    if (isMiniPlayer) await exitMiniMode()
    else await enterMiniMode()
  }, [isMiniPlayer, taskbarDocked, enterMiniMode, exitMiniMode])

  // 迷你模式下播放列表展开/收起时调整窗口高度
  const handlePlaylistToggle = useCallback(async (open: boolean) => {
    if (!isTauri()) return
    const appWindow = getCurrentWindow()
    try {
      const height = open ? MINI_EXPANDED_HEIGHT : MINI_HEIGHT
      await appWindow.setMaxSize(new LogicalSize(MINI_WIDTH, height))
      await appWindow.setSize(new LogicalSize(MINI_WIDTH, height))
    } catch (err) {
      console.error('调整迷你窗口高度失败:', err)
    }
  }, [])

  if (isMiniPlayer) {
    return (
      <div className="dog-app-shell w-full h-full bg-transparent overflow-hidden">
        <MiniPlayer onRestore={exitMiniMode} onPlaylistToggle={handlePlaylistToggle} />
        <FloatingLyrics />
        <ContextMenu menu={menu} />
        <AddToPlaylistModal />
      </div>
    )
  }

  return (
    <div className="dog-app-shell relative flex flex-col h-full bg-white dark:bg-[#1a1a1a] text-gray-900 dark:text-white overflow-hidden"
      data-song-detail={isSongDetail || isUniverse || undefined} data-universe={isUniverse || undefined}>
      {/* Atmosphere layers — only visible under dog-theme via CSS */}
      <div className="dog-ambiance" aria-hidden>
        <span className="dog-blob dog-blob-a" />
        <span className="dog-blob dog-blob-b" />
        <span className="dog-blob dog-blob-c" />
        <span className="dog-vignette" />
        <span className="dog-dust" />
      </div>
      <TitleBar universe={isUniverse} onCloseSongDetail={isUniverse ? goBack : isSongDetail ? closeSongDetail : undefined} />
      <div className="relative z-[1] flex flex-1 overflow-hidden min-h-0">
        <Sidebar />
        <main ref={mainRef} className="dog-main flex-1 overflow-y-auto p-6 pb-24 relative [scrollbar-gutter:stable]"
          data-home-page={location.pathname === '/' || undefined}
          data-settings-page={location.pathname === '/settings' || undefined}
          data-artist-page={location.pathname.startsWith('/artist/') || undefined}>
          <div className="dog-corner-pet" aria-hidden>
            <span className="dog-corner-glow" />
            <img src="/logo.png" alt="" />
          </div>
          <div ref={contentRef} className="route-content">{children}</div>
        </main>
      </div>
      <PlaylistDrawer />
      <GlobalSearch />
      <PlayerBar onCloseSongDetail={isSongDetail ? closeSongDetail : undefined}
        onMiniMode={toggleMini} miniDocked={taskbarDocked || isMiniPlayer} />
      <FloatingLyrics />
      <ToastContainer />
      <DownloadProgressToast />
      <ContextMenu menu={menu} />
      <AddToPlaylistModal />
    </div>
  )
}
