import { VideoAsset } from '@/types'

const PEXELS_BASE = 'https://api.pexels.com/videos'

export async function searchBackgroundVideo(query: string): Promise<VideoAsset | null> {
  const res = await fetch(
    `${PEXELS_BASE}/search?query=${encodeURIComponent(query)}&per_page=5&orientation=portrait`,
    {
      headers: {
        Authorization: process.env.PEXELS_API_KEY!,
      },
    }
  )

  if (!res.ok) return null

  const data = await res.json()

  if (!data.videos?.length) return null

  const video = data.videos[0]

  const videoFile = video.video_files?.find(
    (f: { width: number; height: number; link: string }) =>
      f.width >= 720 && f.height >= 1280 && f.link
  ) || video.video_files?.[0]

  if (!videoFile) return null

  return {
    url: videoFile.link,
    width: videoFile.width || video.width,
    height: videoFile.height || video.height,
    duration: video.duration,
  }
}
