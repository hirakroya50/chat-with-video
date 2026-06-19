import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { ChatLayout } from '@/components/ChatLayout'
import { ChatView } from './ChatView'

export default async function SessionPage({
  params,
}: {
  params: { sessionId: string }
}) {
  const session = await auth()

  if (!session?.user) {
    redirect('/auth/signin')
  }

  return (
    <ChatLayout>
      <ChatView sessionId={params.sessionId} />
    </ChatLayout>
  )
}
