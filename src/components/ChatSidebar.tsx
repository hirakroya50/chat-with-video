'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Plus, MessageSquare } from 'lucide-react'

interface ChatSessionSummary {
  id: string
  createdAt: string
  messages: { content: string }[]
}

export function ChatSidebar() {
  const router = useRouter()
  const params = useParams()
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([])
  const [loading, setLoading] = useState(true)

  async function loadSessions() {
    const res = await fetch('/api/chat/sessions')
    if (res.ok) {
      const data = await res.json()
      setSessions(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    loadSessions()
  }, [])

  async function newSession() {
    const res = await fetch('/api/chat/sessions', { method: 'POST' })
    if (res.ok) {
      const session = await res.json()
      router.push(`/chat/${session.id}`)
    }
  }

  return (
    <div className="w-64 h-full border-r flex flex-col bg-muted/30">
      <div className="p-3 border-b">
        <Button onClick={newSession} className="w-full" size="sm">
          <Plus className="mr-2 h-4 w-4" /> New Chat
        </Button>
      </div>
      <ScrollArea className="flex-1 p-2">
        {loading ? (
          <p className="text-sm text-muted-foreground p-2">Loading...</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground p-2">No chats yet</p>
        ) : (
          sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => router.push(`/chat/${s.id}`)}
              className={`w-full text-left p-2 rounded-md text-sm flex items-start gap-2 hover:bg-accent transition-colors mb-1 ${
                params?.sessionId === s.id ? 'bg-accent' : ''
              }`}
            >
              <MessageSquare className="h-4 w-4 mt-0.5 shrink-0" />
              <span className="truncate">
                {s.messages[0]?.content ?? 'New conversation'}
              </span>
            </button>
          ))
        )}
      </ScrollArea>
    </div>
  )
}
