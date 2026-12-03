import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import { getMusicDetail, type SongResult } from '@shared'
import { getAudioPlaybackClock, subscribeToAudioPlaybackClock } from '@/services/audioService'
import { findMvSource, type MvSource } from '@/services/mvSource'
import { useDesktopPreferences } from '@/store/desktopPreferences'
import { isOnlineSong } from '@/utils/songMetadata'
import { useMvBufferTimeout } from './useMvBufferTimeout'

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

function subscribeToMotion(callback: () => void) {
  reducedMotion.addEventListener('change', callback)
  return () => reducedMotion.removeEventListener('change', callback)
}

function subscribeToVisibility(callback: () => void) {
  document.addEventListener('visibilitychange', callback)
  return () => document.removeEventListener('visibilitychange', callback)
}

const backgroundQualities = [480, 240]
const syncTolerance = 0.6

type SongMvSource = MvSource & { mvId: number }

function isBuffered(video: HTMLVideoElement, time: number) {
  const ranges = video.buffered
  for (let i = 0; i < ranges.length; i++) {
    if (ranges.start(i) <= time && ranges.end(i) >= time + 0.3) return true
  }
  return false
}

export function useSongBackgroundMv(song: SongResult | null, isCurrentSong: boolean, isPlaying: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [source, setSource] = useState<SongMvSource | null>()
  const [failedSource, setFailedSource] = useState<SongMvSource>()
  const [frameSource, setFrameSource] = useState('')
  const preferLessMotion = useSyncExternalStore(subscribeToMotion, () => reducedMotion.matches)
  const windowVisible = useSyncExternalStore(subscribeToVisibility, () => !document.hidden)
  const preference = useDesktopPreferences(state => state.showSongBackgroundMv)
  const enabled = preference ?? !preferLessMotion

  const songId = song && isOnlineSong(song) ? Number(song.id) : 0
  const mvId = Number(song?.mv) || Number(song?.mvid) || 0
  const missingMvMetadata = song?.mv == null && song?.mvid == null
  const canLoad = Boolean(songId && (mvId > 0 || missingMvMetadata))
  const shouldFollow = canLoad && enabled && windowVisible && isCurrentSong
  const shouldPlay = shouldFollow && isPlaying
  const videoSource = enabled && canLoad ? source?.url : undefined

  function recoverVideo() {
    if (!source) return
    setFrameSource('')
    setFailedSource(source)
    setSource(undefined)
  }

  const handleVideoError = useEffectEvent(recoverVideo)

  useEffect(() => {
    if (!canLoad || !enabled || !windowVisible || source !== undefined) return
    const controller = new AbortController()
    const { signal } = controller
    const qualities = backgroundQualities.filter(quality => !failedSource || quality < failedSource.quality)

    async function load() {
      if (!qualities.length) return null
      let resolvedId = failedSource?.mvId || mvId
      if (!resolvedId) {
        const { data } = await getMusicDetail([songId], { signal, noRetry: true, silent: true, preserveAuthCookie: true, timeout: 8000 })
        const details = data.songs?.[0]
        resolvedId = Number(details?.mv) || Number(details?.mvid)
      }
      if (!Number.isSafeInteger(resolvedId) || resolvedId <= 0) return null
      const result = await findMvSource(resolvedId, qualities, signal)
      return result && { ...result, mvId: resolvedId }
    }

    void load().then(result => {
      if (!signal.aborted) setSource(result)
    }).catch(() => {
      if (!signal.aborted) setSource(null)
    })
    return () => controller.abort()
  }, [canLoad, enabled, failedSource, mvId, songId, source, windowVisible])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !videoSource) return
    video.muted = true
    const onError = () => handleVideoError()
    const onPlaying = () => setFrameSource(videoSource)
    video.addEventListener('error', onError)
    video.addEventListener('playing', onPlaying)
    video.src = videoSource

    return () => {
      video.removeEventListener('error', onError)
      video.removeEventListener('playing', onPlaying)
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [videoSource])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !videoSource) return
    if (!shouldFollow) {
      video.pause()
      return
    }

    let active = true
    let alignOnResume = true

    function syncVideo(event?: string) {
      if (!video) return
      const clock = getAudioPlaybackClock()
      const advancing = shouldPlay && clock.advancing
      if (!advancing) {
        alignOnResume = true
        if (!video.paused) video.pause()
      }

      if (video.playbackRate !== clock.rate) video.playbackRate = clock.rate
      const audioSeeked = event === 'seeked'
      if ((!video.seeking || audioSeeked) && video.duration > 0 && Number.isFinite(video.duration) &&
        (advancing || audioSeeked)) {
        const time = clock.time % video.duration
        const difference = Math.abs(time - video.currentTime)
        const drift = Math.min(difference, video.duration - difference)
        const align = alignOnResume || audioSeeked
        const tolerance = audioSeeked ? 0.15 : syncTolerance
        // Steady playback only corrects within the buffer. A seek or resume can request a new range.
        if (drift > tolerance && (align || isBuffered(video, time))) video.currentTime = time
        alignOnResume = false
      }

      if (advancing && video.paused) {
        void video.play().catch((error: DOMException) => {
          if (active && error.name === 'NotAllowedError') setSource(null)
        })
      }
    }

    const onLoadedMetadata = () => syncVideo()
    video.addEventListener('loadedmetadata', onLoadedMetadata)
    const unsubscribe = subscribeToAudioPlaybackClock(syncVideo)
    syncVideo()

    return () => {
      active = false
      unsubscribe()
      video.removeEventListener('loadedmetadata', onLoadedMetadata)
    }
  }, [shouldFollow, shouldPlay, videoSource])

  useMvBufferTimeout(videoRef, videoSource, shouldPlay, recoverVideo, 2800)

  return {
    videoRef, videoSource, enabled,
    toggle: () => {
      setFrameSource('')
      useDesktopPreferences.setState({ showSongBackgroundMv: !enabled })
    },
    canToggle: canLoad && source !== null,
    visible: Boolean(videoSource && videoSource === frameSource),
  }
}
