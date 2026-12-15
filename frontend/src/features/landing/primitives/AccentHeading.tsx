import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AccentHeadingProps {
  as?: 'h1' | 'h2' | 'h3' | 'h4'
  children: ReactNode
  accentWord?: string
  withPeriod?: boolean
  className?: string
  accentClassName?: string
}

export function AccentHeading({
  as: Tag = 'h2',
  children,
  accentWord,
  withPeriod = true,
  className,
  accentClassName,
}: AccentHeadingProps) {
  return (
    <Tag
      className={cn(
        'font-sans font-semibold tracking-tight text-balance text-foreground',
        className,
      )}
    >
      {children}
      {accentWord && (
        <>
          {' '}
          <span className={cn('text-primary', accentClassName)}>{accentWord}</span>
        </>
      )}
      {withPeriod && (
        <span aria-hidden="true" className={cn('text-primary', accentClassName)}>
          .
        </span>
      )}
    </Tag>
  )
}
