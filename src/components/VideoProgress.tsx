'use client'

import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react'

interface VideoProgressProps {
  status: 'analyzing' | 'fetching' | 'rendering' | 'done' | 'error'
  error?: string
}

const steps = [
  { key: 'analyzing', label: 'Analyzing product...' },
  { key: 'fetching', label: 'Fetching assets...' },
  { key: 'rendering', label: 'Rendering video...' },
]

export function VideoProgress({ status, error }: VideoProgressProps) {
  const currentIndex = steps.findIndex(s => s.key === status)

  return (
    <div className="bg-muted rounded-lg p-4 max-w-sm">
      {steps.map((step, i) => {
        const isActive = status === step.key
        const isDone = currentIndex > i || status === 'done'
        const isError = status === 'error' && i === currentIndex

        return (
          <div key={step.key} className="flex items-center gap-2 mb-2 last:mb-0">
            {isDone ? (
              <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
            ) : isError ? (
              <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
            ) : (
              <Loader2 className={`h-4 w-4 shrink-0 ${isActive ? 'animate-spin' : 'text-muted-foreground'}`} />
            )}
            <span className={`text-sm ${isActive ? 'font-medium' : isDone ? 'text-green-600' : 'text-muted-foreground'}`}>
              {step.label}
              {isActive && status !== 'error' && (
                <span className="inline-flex ml-1">
                  <span className="animate-pulse">.</span>
                  <span className="animate-pulse delay-150">.</span>
                  <span className="animate-pulse delay-300">.</span>
                </span>
              )}
            </span>
          </div>
        )
      })}
      {error && (
        <p className="text-sm text-red-500 mt-2">{error}</p>
      )}
    </div>
  )
}
