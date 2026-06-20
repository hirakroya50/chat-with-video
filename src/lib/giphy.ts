import { GifAsset } from '@/types'

const GIPHY_BASE = 'https://api.giphy.com/v1/gifs'

async function searchGiphySingle(query: string): Promise<GifAsset[]> {
  const url = `${GIPHY_BASE}/search?api_key=${process.env.GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=3&rating=g`
  const res = await fetch(url)

  if (!res.ok) {
    const err = await res.text()
    console.warn(`[giphy] API error ${res.status}: ${err.substring(0, 200)}`)
    return []
  }

  const data = await res.json()

  if (!data.data?.length) {
    console.warn(`[giphy] No results for query: "${query}"`)
    return []
  }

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

export async function searchGifs(query: string): Promise<GifAsset[]> {
  const queries = [
    query,
    ...query.split(',').map(s => s.trim()).filter(Boolean),
    query.split(/[, ]/).filter(Boolean).slice(0, 3).join(' '),
    'fitness motivation',
    'workout',
  ]

  const seen = new Set<string>()
  for (const q of queries) {
    if (seen.has(q)) continue
    seen.add(q)
    console.log(`[giphy] Trying: "${q}"`)
    const results = await searchGiphySingle(q)
    if (results.length > 0) return results
  }

  return []
}
