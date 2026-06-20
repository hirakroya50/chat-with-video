import { AudioAsset } from '@/types'

const PIXABAY_BASE = 'https://pixabay.com/api'

const VIBE_KEYWORDS: Record<string, string[]> = {
  funny: ['comedy', 'playful', 'funny'],
  inspirational: ['cinematic', 'inspirational', 'uplifting'],
  trendy: ['pop', 'modern', 'trendy'],
  energetic: ['upbeat', 'energetic', 'driving'],
  chill: ['chill', 'relaxing', 'ambient'],
  default: ['upbeat', 'corporate', 'technology'],
}

async function searchPixabayMusic(query: string): Promise<AudioAsset | null> {
  const url = `${PIXABAY_BASE}/music/?key=${process.env.PIXABAY_API_KEY}&q=${encodeURIComponent(query)}&per_page=5`

  const res = await fetch(url)

  if (!res.ok) {
    const err = await res.text()
    console.warn(`[pixabay] API error ${res.status}: ${err.substring(0, 200)}`)
    return null
  }

  const data = await res.json()

  if (!data.hits?.length) {
    console.warn(`[pixabay] No results for query: "${query}"`)
    return null
  }

  const track = data.hits[0]
  return {
    url: track.audio,
    duration: track.duration,
    title: track.title,
  }
}



export async function searchMusic(query: string, vibe?: string): Promise<AudioAsset | null> {
  const vibeWords = VIBE_KEYWORDS[vibe || ''] || VIBE_KEYWORDS.default
  const queries = [
    ...vibeWords.map(w => `${w} background music`),
    `${vibeWords[0]} technology corporate`,
    'upbeat corporate',
    'motivational background',
    'ambient technology',
    `${query} ${vibeWords[0]}`,
  ]

  for (const q of queries) {
    console.log(`[pixabay] Trying: "${q}"`)
    const result = await searchPixabayMusic(q)
    if (result) return result
  }

  console.warn('[pixabay] No music found for any query')
  return null
}
