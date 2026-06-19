import { GoogleGenerativeAI } from '@google/generative-ai'
import { ProductAnalysis } from '@/types'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

const ANALYSIS_PROMPT = `You are a social media trend analyst. Given a product description or URL, analyze it and return a JSON object with:
- productName: the product name
- category: product category (e.g., "fitness", "food", "tech", "fashion")
- vibe: the target video vibe ("funny", "inspirational", "trendy", "energetic", "chill")
- keywords: 3-5 search keywords for finding background videos, GIFs, and music
- tagline: a catchy 3-6 word tagline for the video overlay
- description: one-sentence summary of what it does

Return ONLY valid JSON, no markdown formatting.`

export async function analyzeProduct(text: string): Promise<ProductAnalysis> {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })

  const prompt = `${ANALYSIS_PROMPT}\n\nProduct: ${text}`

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
