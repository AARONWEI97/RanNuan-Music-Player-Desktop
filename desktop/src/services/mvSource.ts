import { getMvUrl } from '@shared'

export interface MvSource {
  url: string
  quality: number
}

export async function findMvSource(mvId: number, qualities: number[], signal: AbortSignal): Promise<MvSource | null> {
  for (const quality of qualities) {
    if (signal.aborted) break
    try {
      const { data } = await getMvUrl(mvId, quality, { signal, noRetry: true, silent: true, preserveAuthCookie: true, timeout: 6000 })
      const result = data.data ?? data
      if (!result.url) continue

      const url = new URL(result.url)
      if (url.protocol === 'http:' && url.hostname.endsWith('.vod.126.net')) url.protocol = 'https:'
      const actualQuality = Number(result.r) || quality
      if ((url.protocol === 'https:' || url.protocol === 'http:') && actualQuality <= quality) {
        return { url: url.href, quality: actualQuality }
      }
    } catch {
      if (signal.aborted) break
    }
  }
  return null
}
