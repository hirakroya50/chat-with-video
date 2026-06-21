import path from 'path'
import fs from 'fs/promises'
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { analyzeProduct } from '@/lib/deepseek'
import { searchBackgroundImage } from '@/lib/pexels'
import { searchGifs } from '@/lib/giphy'
import { searchMusic } from '@/lib/pixabay'
import { buildVideo } from '@/lib/video-builder'

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { messageId } = await req.json()
  if (!messageId) {
    return NextResponse.json({ error: 'messageId required' }, { status: 400 })
  }

  // Get the user message
  const message = await prisma.message.findFirst({
    where: { id: messageId, session: { userId: session.user.id } },
  })

  if (!message) {
    return NextResponse.json({ error: 'Message not found' }, { status: 404 })
  }

  // Create GeneratedVideo record
  const generatedVideo = await prisma.generatedVideo.create({
    data: {
      messageId,
      status: 'processing',
    },
  })

  try {
    // Step 1: AI Analysis
    const analysis = await analyzeProduct(message.content)

    // Step 2: Fetch assets in parallel (audio uses free Pixabay trending music)
    const [background, gifs, musicTrack] = await Promise.all([
      searchBackgroundImage(analysis.keywords.join(' ')),
      searchGifs(analysis.keywords.join(' ')),
      searchMusic(analysis.keywords.join(' '), analysis.vibe),
    ])

    // If Pixabay music found, use it; otherwise fall back to synthetic audio (built into video-builder)
    let audio = null
    if (musicTrack) {
      const musicPath = path.join(process.cwd(), 'public', 'generated', `${messageId}_music.mp3`)
      const musicRes = await fetch(musicTrack.url)
      if (musicRes.ok) {
        const musicBuffer = Buffer.from(await musicRes.arrayBuffer())
        await fs.writeFile(musicPath, musicBuffer)
        audio = { url: musicPath, duration: musicTrack.duration, title: musicTrack.title }
      }
    }

    if (!background) {
      throw new Error('Could not find suitable background image')
    }

    console.log('\n=== Video Generation Assets ===')
    console.log('[analysis] product:', analysis.productName)
    console.log('[analysis] tagline:', analysis.tagline)
    console.log('[analysis] description:', analysis.description)
    console.log('[analysis] keywords:', analysis.keywords.join(', '))
    console.log('[background] url:', background.url)
    console.log('[gifs] count:', gifs.length, gifs[0]?.url ? `first: ${gifs[0].url}` : 'none')
    console.log('[audio]', audio ? `title: ${audio.title}, duration: ${audio.duration}s` : 'none (will use synthetic fallback)')
    console.log('===============================\n')

    // Step 3: Build video
    const videoUrl = await buildVideo({
      background,
      gifs,
      audio,
      vibe: analysis.vibe,
      text: {
        tagline: analysis.tagline,
        productName: analysis.productName,
      },
    })

    // Step 4: Create assistant message with video URL
    const assistantMessage = await prisma.message.create({
      data: {
        sessionId: message.sessionId,
        role: 'assistant',
        content: `Here's a UGC-style video for **${analysis.productName}**! 🎬`,
        videoUrl,
      },
    })

    // Update generated video record
    await prisma.generatedVideo.update({
      where: { id: generatedVideo.id },
      data: { status: 'done', filePath: videoUrl, duration: 8 },
    })

    return NextResponse.json({
      message: assistantMessage,
      videoUrl,
      analysis,
    })
  } catch (error) {
    console.error('[generate-video] Error:', error)
    const errMsg = error instanceof Error ? error.message : 'Video generation failed'

    await prisma.generatedVideo.update({
      where: { id: generatedVideo.id },
      data: { status: 'failed', error: errMsg },
    })

    return NextResponse.json(
      { error: errMsg },
      { status: 500 }
    )
  }
}
