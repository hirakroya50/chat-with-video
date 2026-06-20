import { ProductAnalysis } from '@/types'

const GROQ_API_KEY = process.env.GROQ_API_KEY!
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'
const MODEL = 'llama-3.3-70b-versatile'

async function fetchUrlContent(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const html = await res.text()
    const text = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&[^;]+;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    return text.substring(0, 5000)
  } catch {
    return null
  }
}

const URL_REGEX = /https?:\/\/[^\s]+/

const SYSTEM_PROMPT = `You are a social media trend analyst. Given a product description or URL, analyze it and return a JSON object with:
- productName: the product name
- category: product category (e.g., "fitness", "food", "tech", "fashion")
- vibe: the target video vibe ("funny", "inspirational", "trendy", "energetic", "chill")
- keywords: 3-5 search keywords for finding background videos, GIFs, and music
- tagline: a catchy 3-6 word tagline for the video overlay
- description: one-sentence summary of what it does

Return ONLY valid JSON, no explanation or markdown.`

async function sleep(ms: number) {
  return new Promise(r => setTimeout(r, ms))
}

export async function analyzeProduct(text: string): Promise<ProductAnalysis> {
  const urlMatch = text.match(URL_REGEX)
  let productText = text

  if (urlMatch) {
    const pageContent = await fetchUrlContent(urlMatch[0])
    if (pageContent) {
      productText = `${text}\n\nPage content:\n${pageContent.substring(0, 3000)}`
    }
  }

  let lastError: Error | null = null

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: productText },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.7,
          max_tokens: 512,
        }),
      })

      if (!res.ok) {
        const errBody = await res.text()
        const msg = `Groq API error ${res.status}: ${errBody}`
        if (res.status === 429) {
          throw { retryable: true, message: msg }
        }
        throw new Error(msg)
      }

      const data = await res.json()
      const raw = data.choices?.[0]?.message?.content
      if (!raw) throw new Error('Empty response from Groq')

      return JSON.parse(raw) as ProductAnalysis
    } catch (error: any) {
      if (error?.retryable) {
        lastError = new Error(error.message)
        const delay = Math.min(2000 * Math.pow(2, attempt), 30000)
        console.warn(`[groq] Rate limited (attempt ${attempt + 1}/3), retrying in ${delay}ms...`)
        await sleep(delay)
        continue
      }
      if (error instanceof SyntaxError) {
        throw new Error('Failed to parse Groq response as JSON')
      }
      throw error instanceof Error ? error : new Error(String(error))
    }
  }

  throw lastError || new Error('Groq request failed after 3 retries')
}
