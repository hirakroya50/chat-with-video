import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { SignInButton } from '@/components/SignInButton'

export default async function SignInPage() {
  const session = await auth()

  if (session) {
    redirect('/chat')
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center space-y-4">
        <h1 className="text-2xl font-bold">UGC Video Generator</h1>
        <p className="text-muted-foreground">Sign in to get started</p>
        <SignInButton />
      </div>
    </div>
  )
}
