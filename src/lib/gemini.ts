import { GoogleGenerativeAI } from '@google/generative-ai'
import { ProductAnalysis } from '@/types'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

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

const ANALYSIS_PROMPT = `You are a social media trend analyst. Given a product description or URL, analyze it and return a JSON object with:
- productName: the product name
- category: product category (e.g., "fitness", "food", "tech", "fashion")
- vibe: the target video vibe ("funny", "inspirational", "trendy", "energetic", "chill")
- keywords: 3-5 search keywords for finding background videos, GIFs, and music
- tagline: a catchy 3-6 word tagline for the video overlay
- description: one-sentence summary of what it does

Return ONLY valid JSON, no markdown formatting.`

export async function analyzeProduct(text: string): Promise<ProductAnalysis> {
  const urlMatch = text.match(URL_REGEX)
  let productText = text

  if (urlMatch) {
    const pageContent = await fetchUrlContent(urlMatch[0])
    if (pageContent) {
      productText = `${text}\n\nPage content:\n${pageContent.substring(0, 3000)}`
    }
  }

  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })

  const prompt = `${ANALYSIS_PROMPT}\n\nProduct: ${productText}`

  const result = await model.generateContent(prompt)
  const response = await result.response
  const raw = response.text().trim()

  // Strip possible markdown code fences
  const cleaned = raw.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '')

  try {
    return JSON.parse(cleaned) as ProductAnalysis
  } catch {
    throw new Error('Failed to parse Gemini response as JSON')
  }
}
