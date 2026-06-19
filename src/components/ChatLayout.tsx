'use client'

import { ChatSidebar } from './ChatSidebar'
import { SignInButton } from './SignInButton'

export function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      <ChatSidebar />
      <div className="flex-1 flex flex-col">
        <header className="h-14 border-b flex items-center justify-between px-4 shrink-0">
          <h1 className="font-semibold text-lg">UGC Video Generator</h1>
          <SignInButton />
        </header>
        {children}
      </div>
    </div>
  )
}
