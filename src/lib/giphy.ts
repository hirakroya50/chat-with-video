import { GifAsset } from '@/types'

const GIPHY_BASE = 'https://api.giphy.com/v1/gifs'

export async function searchGifs(query: string): Promise<GifAsset[]> {
  const res = await fetch(
    `${GIPHY_BASE}/search?api_key=${process.env.GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=3&rating=g`,
  )

  if (!res.ok) return []

  const data = await res.json()

  if (!data.data?.length) return []

  return data.data.map((gif: {
    images: {
      original: { url: string; width: string; height: string }
    }
  }) => ({
    url: gif.images.original.url,
    width: parseInt(gif.images.original.width),
    height: parseInt(gif.images.original.height),
  }))
}
