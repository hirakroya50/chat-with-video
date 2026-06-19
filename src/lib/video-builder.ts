import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import fs from 'fs/promises'
import { writeFileSync } from 'fs'
import ffmpeg from 'fluent-ffmpeg'
import { VideoConfig } from '@/types'

const OUTPUT_DIR = path.join(process.cwd(), 'public', 'generated')
const TARGET_WIDTH = 1080
const TARGET_HEIGHT = 1920
const TARGET_DURATION = 8

// macOS default font path — configure FONT_PATH for other platforms as needed
const FONT_PATH = '/System/Library/Fonts/Helvetica.ttc'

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

export async function buildVideo(config: VideoConfig): Promise<string> {
  await ensureDir(OUTPUT_DIR)

  const jobId = uuidv4()
  const outputPath = path.join(OUTPUT_DIR, `${jobId}.mp4`)
  const bgPath = path.join(OUTPUT_DIR, `${jobId}_bg.mp4`)
  const audioPath = path.join(OUTPUT_DIR, `${jobId}_audio.mp3`)
  const tempFiles: string[] = [bgPath]

  const gifPaths = (
    await Promise.all(
      config.gifs.slice(0, 2).map((gif, i) => {
        const dest = path.join(OUTPUT_DIR, `${jobId}_gif${i}.gif`)
        tempFiles.push(dest)
        return downloadFile(gif.url, dest)
          .then(() => dest)
          .catch(() => {
            console.warn(`GIF download failed: ${gif.url}`)
            return null as string | null
          })
      })
    )
  ).filter((p): p is string => p !== null)

  try {
    await downloadFile(config.background.url, bgPath)
  } catch {
    console.warn('Background download failed, generating fallback color video')
    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input(`color=c=0x1a1a2e:s=${TARGET_WIDTH}x${TARGET_HEIGHT}:d=${TARGET_DURATION}`)
        .inputFormat('lavfi')
        .noAudio()
        .output(bgPath)
        .on('end', () => resolve())
        .on('error', reject)
        .save(bgPath)
    })
  }

  let hasAudio = false
  if (config.audio) {
    try {
      await downloadFile(config.audio.url, audioPath)
      tempFiles.push(audioPath)
      hasAudio = true
    } catch {
      console.warn('Audio download failed, proceeding without audio')
    }
  }

  // Write text to temp files for safe FFmpeg drawtext usage (avoids shell escaping issues)
  const taglineFile = path.join(OUTPUT_DIR, `${jobId}_tagline.txt`)
  const productFile = path.join(OUTPUT_DIR, `${jobId}_product.txt`)
  writeFileSync(taglineFile, config.text.tagline)
  writeFileSync(productFile, config.text.productName)
  tempFiles.push(taglineFile, productFile)

  const cleanup = () => {
    Promise.all(tempFiles.map(f => fs.unlink(f).catch(() => {}))).catch(() => {})
  }

  return new Promise((resolve, reject) => {
    let command = ffmpeg(bgPath)
      .duration(TARGET_DURATION)
      .fps(30)
      .videoBitrate(4000)
      .audioBitrate(128)

    const filters: ffmpeg.FilterSpecification[] = []

    // Scale background to target dimensions
    filters.push({
      filter: 'scale',
      options: { width: TARGET_WIDTH, height: TARGET_HEIGHT },
      inputs: '0:v',
      outputs: 'scaled',
    })

    // Add tagline text overlay
    let currentInput = 'scaled'
    filters.push({
      filter: 'drawtext',
      options: {
        textfile: taglineFile,
        fontfile: FONT_PATH,
        fontsize: 48,
        fontcolor: 'white',
        x: '(w-text_w)/2',
        y: 'h*0.1',
        shadowcolor: 'black',
        shadowx: 2,
        shadowy: 2,
      },
      inputs: currentInput,
      outputs: 'with_tagline',
    })
    currentInput = 'with_tagline'

    // Add product name text overlay
    filters.push({
      filter: 'drawtext',
      options: {
        textfile: productFile,
        fontfile: FONT_PATH,
        fontsize: 36,
        fontcolor: 'yellow',
        x: '(w-text_w)/2',
        y: 'h*0.1+60',
        shadowcolor: 'black',
        shadowx: 2,
        shadowy: 2,
      },
      inputs: currentInput,
      outputs: 'with_text',
    })
    currentInput = 'with_text'

    // Overlay GIF if available
    if (gifPaths.length > 0) {
      command = command.input(gifPaths[0])
      filters.push({
        filter: 'overlay',
        options: { x: TARGET_WIDTH - 320, y: TARGET_HEIGHT - 360 },
        inputs: [currentInput, '1:v'],
        outputs: 'final',
      })
      currentInput = 'final'
    }

    command = command.complexFilter(filters)

    const outputMaps = ['-map', `[${currentInput}]`]

    if (hasAudio) {
      command = command
        .input(audioPath)
        .audioCodec('aac')
      outputMaps.push('-map', '1:a', '-shortest')
    } else {
      outputMaps.push('-map', '0:a?')
    }

    command = command.outputOptions(outputMaps)

    command
      .on('end', () => {
        cleanup()
        resolve(`/generated/${jobId}.mp4`)
      })
      .on('error', (err) => {
        cleanup()
        console.error('FFmpeg error:', err)
        reject(err)
      })
      .save(outputPath)
  })
}
