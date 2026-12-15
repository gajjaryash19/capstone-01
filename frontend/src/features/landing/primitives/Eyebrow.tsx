import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface EyebrowProps {
  children: ReactNode
  className?: string
  dotClassName?: string
}

export function Eyebrow({ children, className, dotClassName }: EyebrowProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-foreground-muted sm:text-xs',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn('h-1.5 w-1.5 rounded-full bg-primary', dotClassName)}
      />
      <span>{children}</span>
    </div>
  )
}
