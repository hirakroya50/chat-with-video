'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { ChatMessage } from '@/components/ChatMessage'
import { ChatInput } from '@/components/ChatInput'
import { VideoProgress } from '@/components/VideoProgress'
import { AlertCircle, RefreshCw } from 'lucide-react'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  videoUrl: string | null
  generatedVideo: { status: string; error: string | null } | null
}

interface VideoGenStatus {
  progress: 'analyzing' | 'fetching' | 'rendering' | 'done' | 'error' | null
  error?: string
}

export function ChatView({ sessionId }: { sessionId: string }) {
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [videoStatus, setVideoStatus] = useState<VideoGenStatus>({ progress: null })
  const [genError, setGenError] = useState<string | null>(null)
  const [genRound, setGenRound] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (genRound === 0) return
    setVideoStatus({ progress: 'analyzing' })
    const t1 = setTimeout(() => setVideoStatus({ progress: 'fetching' }), 2000)
    const t2 = setTimeout(() => setVideoStatus({ progress: 'rendering' }), 4000)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [genRound])

  async function loadMessages() {
    const res = await fetch(`/api/chat/sessions/${sessionId}`)
    if (!res.ok) {
      router.push('/chat')
      return
    }
    const data = await res.json()
    setMessages(data.messages || [])
    setLoading(false)
  }

  useEffect(() => {
    loadMessages()
  }, [sessionId])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, videoStatus, genError])

  async function handleSend(content: string) {
    setSending(true)
    setGenError(null)
    setVideoStatus({ progress: null })

    const msgRes = await fetch(`/api/chat/sessions/${sessionId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    })

    if (!msgRes.ok) {
      setGenError('Failed to send message. Please try again.')
      setSending(false)
      return
    }

    const userMsg = await msgRes.json()
    setMessages(prev => [...prev, userMsg])

    setGenRound(prev => prev + 1)

    const genRes = await fetch('/api/generate-video', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: userMsg.id }),
    })

    if (genRes.ok) {
      const data = await genRes.json()
      setMessages(prev => [...prev, data.message])
      setVideoStatus({ progress: 'done' })
    } else {
      let errMsg = 'Video generation failed'
      try {
        const err = await genRes.json()
        errMsg = err.error || errMsg
      } catch {}
      setVideoStatus({ progress: 'error', error: errMsg })
      setGenError(errMsg)
    }

    setSending(false)
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col">
      <ScrollArea ref={scrollRef} className="flex-1 p-4">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <p className="text-muted-foreground text-center max-w-md">
              Paste a product URL or describe your product to generate a UGC-style video.
            </p>
          </div>
        )}
        {messages.map((msg) => (
          <ChatMessage
            key={msg.id}
            role={msg.role}
            content={msg.content}
            videoUrl={msg.videoUrl}
          />
        ))}
        {(sending || genError) && (
          <div className="flex justify-start mb-4">
            {sending ? (
              <VideoProgress
                status={videoStatus.progress || 'analyzing'}
              />
            ) : genError ? (
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 max-w-sm">
                <div className="flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-destructive">Generation failed</p>
                    <p className="text-sm text-muted-foreground mt-1">{genError}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => setGenError(null)}
                    >
                      <RefreshCw className="h-3 w-3 mr-1" /> Dismiss
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </ScrollArea>
      <ChatInput onSend={handleSend} disabled={sending} />
    </div>
  )
}
