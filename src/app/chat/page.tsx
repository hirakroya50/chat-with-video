import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { ChatLayout } from '@/components/ChatLayout'

export default async function ChatPage() {
  const session = await auth()

  if (!session?.user?.id) {
    redirect('/auth/signin')
  }

  const latestSession = await prisma.chatSession.findFirst({
    where: { userId: session.user.id },
    orderBy: { updatedAt: 'desc' },
  })

  if (latestSession) {
    redirect(`/chat/${latestSession.id}`)
  }

  const newSession = await prisma.chatSession.create({
    data: { userId: session.user.id },
  })

  redirect(`/chat/${newSession.id}`)
}
