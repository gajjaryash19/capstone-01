import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface EyebrowProps {
  children: ReactNode
  className?: string
}

export function Eyebrow({ children, className }: EyebrowProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 font-mono text-xs font-medium text-foreground-muted',
        className,
      )}
    >
      <span>{children}</span>
    </div>
  )
}
