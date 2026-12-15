import { Loader2 } from 'lucide-react'
import { VyoraLogo } from '@/components/brand/VyoraLogo'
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
  if (fullPage) {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'fixed inset-0 z-[9970] overflow-hidden bg-background text-foreground select-none',
          className,
        )}
      >
        <div className="pointer-events-none absolute top-9 left-8 sm:top-13 sm:left-14 lg:top-14 lg:left-16 flex items-center gap-3">
          <VyoraLogo variant="primary" size="sm" />
        </div>

        <div className="pointer-events-none absolute bottom-10 left-8 sm:bottom-14 sm:left-14 lg:bottom-16 lg:left-16 space-y-1">
          <div className="font-display text-sm font-medium text-foreground">
            Customer Spend Intelligence
          </div>
          <div className="font-mono text-xs text-foreground-muted">{message}</div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-border">
          <div className="h-full w-1/3 bg-accent animate-route-sweep" />
        </div>
      </div>
    )
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center text-center p-8 text-xs text-muted-foreground select-none h-48',
        className,
      )}
    >
      {branded ? (
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="font-mono text-xs font-medium tracking-[0.06em] text-foreground-muted">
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
