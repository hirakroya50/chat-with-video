import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ChatLayout } from '@/components/ChatLayout'
import { ChatView } from './ChatView'

export default async function SessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>
}) {
  const session = await auth()

  if (!session?.user) {
    redirect('/auth/signin')
  }

  const { sessionId } = await params

  return (
    <ChatLayout>
      <ChatView sessionId={sessionId} />
    </ChatLayout>
  )
}
