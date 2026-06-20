import { execFile } from 'child_process'
import fs from 'fs/promises'
import path from 'path'

const GOOGLE_TTS_URL = 'https://translate.google.com/translate_tts'

async function googleTts(text: string, outputPath: string): Promise<number | null> {
  const url = `${GOOGLE_TTS_URL}?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(text)}`
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
  if (!res.ok) return null
  const buffer = Buffer.from(await res.arrayBuffer())
  if (buffer.length < 1000) return null
  await fs.writeFile(outputPath, buffer)
  return Math.max(1, Math.round(buffer.length / 8000))
}

async function sayTts(text: string, outputPath: string): Promise<number | null> {
  const aiffPath = outputPath.replace(/\.\w+$/, '.aiff')
  return new Promise((resolve) => {
    const proc = execFile('say', ['-o', aiffPath, text])
    proc.on('exit', async (code) => {
      if (code !== 0) return resolve(null)
      try {
        const stat = await fs.stat(aiffPath)
        if (stat.size < 1000) { await fs.unlink(aiffPath).catch(() => {}); return resolve(null) }
        const duration = Math.round(stat.size / 22050 / 2)
        await fs.rename(aiffPath, outputPath).catch(() => {})
        return resolve(Math.max(1, duration))
      } catch { return resolve(null) }
    })
    proc.on('error', () => resolve(null))
  })
}

export async function generateNarration(text: string, outputPath: string): Promise<{ duration: number } | null> {
  if (!text.trim()) return null

  const ext = path.extname(outputPath)
  const mp3Path = ext === '.mp3' ? outputPath : outputPath.replace(ext, '.mp3')

  const googleResult = await googleTts(text, mp3Path)
  if (googleResult !== null) return { duration: googleResult }

  const sayResult = await sayTts(text, mp3Path)
  if (sayResult !== null) return { duration: sayResult }

  return null
}
