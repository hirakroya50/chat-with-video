import { v4 as uuidv4 } from 'uuid'
import path from 'path'
import fs from 'fs/promises'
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

export async function buildVideo(config: VideoConfig): Promise<string> {
  await ensureDir(OUTPUT_DIR)

  const jobId = uuidv4()
  const outputPath = path.join(OUTPUT_DIR, `${jobId}.mp4`)
  const bgPath = path.join(OUTPUT_DIR, `${jobId}_bg.mp4`)
  const audioPath = path.join(OUTPUT_DIR, `${jobId}_audio.mp3`)
  const gifPaths = await Promise.all(
    config.gifs.slice(0, 2).map((gif, i) => {
      const dest = path.join(OUTPUT_DIR, `${jobId}_gif${i}.gif`)
      return downloadFile(gif.url, dest).then(() => dest)
    })
  )

  await downloadFile(config.background.url, bgPath)

  if (config.audio) {
    await downloadFile(config.audio.url, audioPath)
  }

  return new Promise((resolve, reject) => {
    let command = ffmpeg(bgPath)
      .size(`${TARGET_WIDTH}x${TARGET_HEIGHT}`)
      .autopad(true, 'black')
      .duration(TARGET_DURATION)
      .fps(30)
      .videoBitrate(4000)
      .audioBitrate(128)

    // Overlay GIF(s)
    if (gifPaths.length > 0) {
      const gifX = TARGET_WIDTH - 320
      const gifY = TARGET_HEIGHT - 360
      command = command.input(gifPaths[0])
        .complexFilter([
          {
            filter: 'overlay',
            options: { x: gifX, y: gifY },
            inputs: ['0:v', '1:v'],
            outputs: 'overlaid',
          },
        ])
        .outputOptions(['-map', '[overlaid]'])
    }

    // Add text overlay (tagline centered near top)
    const escapedTagline = config.text.tagline.replace(/'/g, "'\\\\\\''")
    const escapedProduct = config.text.productName.replace(/'/g, "'\\\\\\''")

    command = command
      .outputOptions([
        '-vf',
        `drawtext=text='${escapedTagline}':fontfile=/System/Library/Fonts/Helvetica.ttc:fontsize=48:fontcolor=white:x=(w-text_w)/2:y=h*0.1:shadowcolor=black:shadowx=2:shadowy=2:enable='between(t,0,${TARGET_DURATION})', drawtext=text='${escapedProduct}':fontfile=/System/Library/Fonts/Helvetica.ttc:fontsize=36:fontcolor=yellow:x=(w-text_w)/2:y=h*0.1+60:shadowcolor=black:shadowx=2:shadowy=2:enable='between(t,0,${TARGET_DURATION})'`,
      ])

    // Add background music if available
    if (config.audio) {
      command = command
        .input(audioPath)
        .audioCodec('aac')
        .outputOptions([
          '-shortest',
          '-map', '0:v',
          '-map', '1:a',
        ])
    }

    command
      .on('end', () => resolve(`/generated/${jobId}.mp4`))
      .on('error', (err) => {
        console.error('FFmpeg error:', err)
        reject(err)
      })
      .save(outputPath)
  })
}
