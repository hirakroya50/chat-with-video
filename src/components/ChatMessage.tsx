'use client'

import { cn } from '@/lib/utils'

interface ChatMessageProps {
  role: 'user' | 'assistant'
  content: string
  videoUrl?: string | null
}

export function ChatMessage({ role, content, videoUrl }: ChatMessageProps) {
  return (
    <div
      className={cn(
        'flex w-full mb-4',
        role === 'user' ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={cn(
          'max-w-[80%] rounded-lg px-4 py-3',
          role === 'user'
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted'
        )}
      >
        <p className="whitespace-pre-wrap text-sm">{content}</p>
        {videoUrl && (
          <video
            controls
            className="mt-2 rounded-md w-full max-w-sm"
            style={{ aspectRatio: '9/16' }}
          >
            <source src={videoUrl} type="video/mp4" />
          </video>
        )}
      </div>
    </div>
  )
}
