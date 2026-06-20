import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { SignInForm } from './SignInForm'

export default async function SignInPage() {
  const session = await auth()

  if (session) {
    redirect('/chat')
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="w-full max-w-sm space-y-6 px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold">UGC Video Generator</h1>
          <p className="text-muted-foreground mt-1">Sign in to get started</p>
        </div>
        <SignInForm />
      </div>
    </div>
  )
}
