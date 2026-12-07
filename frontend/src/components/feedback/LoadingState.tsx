import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LoadingStateProps {
  message?: string
  className?: string
  fullPage?: boolean
  branded?: boolean
}

export function LoadingState({
  message = 'Loading...',
  className,
  fullPage = false,
  branded = false,
}: LoadingStateProps) {
  const showBranded = branded || fullPage

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center text-center p-8 text-xs text-muted-foreground select-none',
        fullPage ? 'min-h-[50vh]' : 'h-48',
        className,
      )}
    >
      {showBranded ? (
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="font-mono text-[10px] font-medium tracking-[0.18em] text-foreground-muted uppercase">
            {message}
          </span>
        </div>
      ) : (
        <>
          <Loader2 className="h-4 w-4 animate-spin text-foreground mb-2.5" aria-hidden="true" />
          <span className="text-xs text-foreground-muted">{message}</span>
        </>
      )}
    </div>
  )
}
