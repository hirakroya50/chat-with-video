import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import fs from 'fs/promises'
import sharp from 'sharp'
import ffmpeg from 'fluent-ffmpeg'
import { VideoConfig } from '@/types'

const OUTPUT_DIR = path.join(process.cwd(), 'public', 'generated')
const TARGET_WIDTH = 1080
const TARGET_HEIGHT = 1920
const TARGET_DURATION = 8

function ensureDir(dir: string): Promise<void> {
  return fs.mkdir(dir, { recursive: true }).then(() => {})
}

function downloadFile(url: string, dest: string): Promise<void> {
  return fetch(url)
    .then(res => {
      if (!res.ok) throw new Error(`Failed to download: ${url}`)
      return res.arrayBuffer()
    })
    .then(buffer => fs.writeFile(dest, Buffer.from(buffer)))
}

function createTextSvg(tagline: string, productName: string): string {
  const escapedTagline = tagline.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
  const escapedProduct = productName.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
  return `<svg width="${TARGET_WIDTH}" height="${TARGET_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="shadow" x="-10%" y="-10%" width="130%" height="130%">
      <feDropShadow dx="3" dy="3" stdDeviation="3" flood-color="black" flood-opacity="0.9"/>
    </filter>
  </defs>
  <rect x="0" y="80" width="${TARGET_WIDTH}" height="220" fill="rgba(0,0,0,0.55)" rx="12"/>
  <text x="${TARGET_WIDTH / 2}" y="175" font-family="Arial,Helvetica,sans-serif" font-size="52" fill="white" filter="url(#shadow)" text-anchor="middle" font-weight="bold">${escapedTagline}</text>
  <text x="${TARGET_WIDTH / 2}" y="245" font-family="Arial,Helvetica,sans-serif" font-size="38" fill="#FFD700" filter="url(#shadow)" text-anchor="middle" font-weight="600">${escapedProduct}</text>
</svg>`
}

const VIBE_CHORDS: Record<string, number[]> = {
  energetic: [261.63, 329.63, 392.00],
  chill: [220.00, 277.18, 329.63],
  inspirational: [349.23, 440.00, 523.25],
  funny: [293.66, 369.99, 466.16],
  trendy: [246.94, 311.13, 392.00],
}

function generateSynthAudio(outputPath: string, duration: number, vibe: string): Promise<void> {
  const freqs = VIBE_CHORDS[vibe] || VIBE_CHORDS.chill
  return new Promise((resolve, reject) => {
    let cmd = ffmpeg()
    freqs.forEach((f) => {
      cmd = cmd.input(`sine=frequency=${f}:duration=${duration}`).inputFormat('lavfi')
    })
    const filter = freqs.map((_, i) => `[${i}:a]`).join('') +
      `amix=inputs=${freqs.length}:duration=first,volume=0.5[a]`
    cmd
      .complexFilter([filter])
      .outputOptions(['-map', '[a]'])
      .audioCodec('libmp3lame')
      .audioBitrate(128)
      .on('end', () => resolve())
      .on('error', reject)
      .save(outputPath)
  })
}

export async function buildVideo(config: VideoConfig): Promise<string> {
  await ensureDir(OUTPUT_DIR)

  const jobId = uuidv4()
  const outputPath = path.join(OUTPUT_DIR, `${jobId}.mp4`)
  const bgExt = path.extname(config.background.url) || '.jpg'
  const bgPath = path.join(OUTPUT_DIR, `${jobId}_bg${bgExt}`)
  const textPath = path.join(OUTPUT_DIR, `${jobId}_text.png`)
  const audioPath = path.join(OUTPUT_DIR, `${jobId}_audio.mp3`)
  const tempFiles: string[] = [bgPath]

  const gifPath = config.gifs[0]
    ? await (async () => {
        const dest = path.join(OUTPUT_DIR, `${jobId}_gif0.gif`)
        tempFiles.push(dest)
        try {
          await downloadFile(config.gifs[0].url, dest)
          return dest
        } catch {
          console.warn(`GIF download failed: ${config.gifs[0].url}`)
          return null
        }
      })()
    : null

  try {
    await downloadFile(config.background.url, bgPath)
  } catch {
    console.warn('Background download failed, generating fallback')
    const ff = ffmpeg()
      .input(`color=c=0x1a1a2e:s=${TARGET_WIDTH}x${TARGET_HEIGHT}:d=${TARGET_DURATION}`)
      .inputFormat('lavfi')
      .duration(TARGET_DURATION)
      .videoCodec('libx264')
      .outputOptions('-pix_fmt yuv420p')
    return new Promise((resolve, reject) => {
      ff.on('end', () => {
        tempFiles.forEach(f => fs.unlink(f).catch(() => {}))
        resolve(`/generated/${jobId}.mp4`)
      }).on('error', reject).save(outputPath)
    })
  }

  let hasAudio = false
  if (config.audio) {
    try {
      await downloadFile(config.audio.url, audioPath)
      tempFiles.push(audioPath)
      hasAudio = true
    } catch {
      console.warn('Audio download failed, will generate synthetic audio')
    }
  }

  if (!hasAudio) {
    try {
      await generateSynthAudio(audioPath, TARGET_DURATION, config.vibe || 'chill')
      tempFiles.push(audioPath)
      hasAudio = true
      console.log('[video-builder] Generated synthetic audio')
    } catch (err) {
      console.warn('Synthetic audio generation failed:', err)
    }
  }

  // Generate text overlay PNG from SVG using sharp
  let hasText = false
  if (config.text.tagline || config.text.productName) {
    try {
      const svg = createTextSvg(config.text.tagline, config.text.productName)
      const pngBuffer = await sharp(Buffer.from(svg)).png().toBuffer()
      await fs.writeFile(textPath, pngBuffer)
      tempFiles.push(textPath)
      hasText = true
    } catch (err) {
      console.warn('Text overlay generation failed:', err)
    }
  }

  console.log(`[video-builder] assets: bg=${!!bgPath}, text=${hasText}, gif=${!!gifPath}, audio=${hasAudio}`)

  // Count how many overlay inputs we have (text + GIF = overlay inputs)
  const overlayInputs: string[] = []
  if (hasText) overlayInputs.push(textPath)
  if (gifPath) overlayInputs.push(gifPath)

  const filterParts: string[] = []
  filterParts.push(`[0:v]fps=30,scale=${TARGET_WIDTH}:${TARGET_HEIGHT}:force_original_aspect_ratio=increase,crop=${TARGET_WIDTH}:${TARGET_HEIGHT}[bg]`)

  let currentLabel = 'bg'
  let overlayIdx = 1

  // Overlay text first (if available)
  if (hasText) {
    filterParts.push(`[${currentLabel}][${overlayIdx}:v]overlay=0:0[t${overlayIdx}]`)
    currentLabel = `t${overlayIdx}`
    overlayIdx++
  }

  // Overlay GIF (if available) - scaled to fit
  if (gifPath) {
    filterParts.push(
      `[${overlayIdx}:v]scale=w=300:h=-1[gif_scaled]`,
      `[${currentLabel}][gif_scaled]overlay=${TARGET_WIDTH - 320}:${TARGET_HEIGHT - 360}[final]`
    )
    currentLabel = 'final'
    overlayIdx++
  }

  const audioInputIdx = overlayIdx // audio is always the last input

  return new Promise((resolve, reject) => {
    let command = ffmpeg()
      .input(bgPath)
      .inputOptions(['-loop', '1'])
      .duration(TARGET_DURATION)
      .videoCodec('libx264')
      .outputOptions('-pix_fmt yuv420p')
      .fps(30)

    overlayInputs.forEach(p => { command = command.input(p) })

    command = command.complexFilter(filterParts)

    const outputMaps: string[] = ['-map', `[${currentLabel}]`]

    if (hasAudio) {
      command = command.input(audioPath).audioCodec('aac')
      outputMaps.push('-map', `${audioInputIdx}:a`, '-shortest')
    }

    command = command.outputOptions(outputMaps)

    command
      .on('end', () => {
        tempFiles.forEach(f => fs.unlink(f).catch(() => {}))
        resolve(`/generated/${jobId}.mp4`)
      })
      .on('error', (err) => {
        tempFiles.forEach(f => fs.unlink(f).catch(() => {}))
        console.error('FFmpeg error:', err)
        reject(err)
      })
      .save(outputPath)
  })
}
