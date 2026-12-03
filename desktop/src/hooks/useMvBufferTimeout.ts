import { useEffect, useEffectEvent, type RefObject } from 'react'

export function useMvBufferTimeout(
  videoRef: RefObject<HTMLVideoElement | null>,
  source: string | undefined,
  enabled: boolean,
  onTimeout: () => void,
  timeoutMs = 4000,
) {
  const handleTimeout = useEffectEvent(onTimeout)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !source || !enabled) return
    let timer: ReturnType<typeof setTimeout> | undefined

    const clearTimer = () => {
      clearTimeout(timer)
      timer = undefined
    }
    const isBuffering = () => !video.paused && !video.ended && video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA
    const checkBuffer = () => {
      if (timer !== undefined || !isBuffering()) return
      timer = setTimeout(() => {
        timer = undefined
        if (isBuffering()) handleTimeout()
      }, timeoutMs)
    }

    const startEvents = ['waiting', 'stalled'] as const
    const stopEvents = ['playing', 'pause', 'ended', 'emptied'] as const
    startEvents.forEach(event => video.addEventListener(event, checkBuffer))
    stopEvents.forEach(event => video.addEventListener(event, clearTimer))
    checkBuffer()

    return () => {
      clearTimer()
      startEvents.forEach(event => video.removeEventListener(event, checkBuffer))
      stopEvents.forEach(event => video.removeEventListener(event, clearTimer))
    }
  }, [enabled, source, timeoutMs, videoRef])
}
