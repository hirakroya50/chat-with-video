import { AudioAsset } from '@/types'

const PIXABAY_BASE = 'https://pixabay.com/api'

export async function searchMusic(query: string): Promise<AudioAsset | null> {
  const res = await fetch(
    `${PIXABAY_BASE}/music/?key=${process.env.PIXABAY_API_KEY}&q=${encodeURIComponent(query)}&per_page=5`,
  )

  if (!res.ok) return null

  const data = await res.json()

  if (!data.hits?.length) return null

  const track = data.hits[0]

  return {
    url: track.audio,
    duration: track.duration,
    title: track.title,
  }
}
