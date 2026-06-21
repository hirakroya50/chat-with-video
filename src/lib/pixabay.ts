import { AudioAsset } from '@/types'

const CCMIXTER_API = 'http://ccmixter.org/api/query'

const VIBE_TAGS: Record<string, string[]> = {
  funny: ['funny', 'comedy', 'playful'],
  inspirational: ['uplifting', 'cinematic', 'inspirational'],
  trendy: ['pop', 'modern', 'trendy'],
  energetic: ['upbeat', 'energetic', 'driving'],
  chill: ['chill', 'relaxing', 'ambient'],
  default: ['upbeat', 'corporate', 'technology'],
}

interface CcMixterFile {
  download_url: string
  file_format_info?: { ps?: string }
}

interface CcMixterResult {
  upload_name: string
  user_name: string
  license_name: string
  files: CcMixterFile[]
}

function parseDuration(d: string): number {
  const p = d.split(':')
  return p.length === 2 ? parseInt(p[0]) * 60 + parseInt(p[1]) : 8
}

export async function searchMusic(_query: string, vibe?: string): Promise<AudioAsset | null> {
  const tags = VIBE_TAGS[vibe || ''] || VIBE_TAGS.default

  // ccMixter ANDs comma-separated tags — try one at a time
  for (const tag of tags) {
    for (const q of [tag, `${tag} background`]) {
      try {
        console.log(`[music] Trying ccMixter tag: "${q}"`)
        const controller = new AbortController()
        const tid = setTimeout(() => controller.abort(), 5000)
        const res = await fetch(`${CCMIXTER_API}?f=json&limit=3&tags=${encodeURIComponent(q)}`, { signal: controller.signal })
        clearTimeout(tid)
        if (!res.ok) continue
        const data: CcMixterResult[] = await res.json()
        const valid = data.filter(item => item.files?.[0]?.download_url)
        if (valid.length > 0) {
          const track = valid[Math.floor(Math.random() * valid.length)]
          const file = track.files[0]
          console.log(`[music] Selected: "${track.upload_name}" by ${track.user_name} (${track.license_name})`)
          return {
            url: file.download_url,
            duration: file.file_format_info?.ps ? parseDuration(file.file_format_info.ps) : 8,
            title: track.upload_name,
          }
        }
      } catch { /* ccMixter timeout or error, try next tag */ }
    }
  }

  console.warn(`[music] No results from ccMixter for vibe: ${vibe || 'default'}`)
  return null
}
