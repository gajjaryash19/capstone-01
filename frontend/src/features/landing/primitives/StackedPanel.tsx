import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type StackedPanelVariant = 'dark' | 'light' | 'accent'

export interface StackedPanelProps {
  id?: string
  variant?: StackedPanelVariant
  children: ReactNode
  className?: string
  innerClassName?: string
  roundedTop?: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
}

const variantClasses: Record<StackedPanelVariant, string> = {
  dark: 'bg-background text-foreground',
  light: 'bg-surface text-foreground',
  accent: 'bg-primary text-primary-foreground',
}

export function StackedPanel({
  id,
  variant = 'dark',
  children,
  className,
  innerClassName,
  roundedTop = true,
  ...ariaProps
}: StackedPanelProps) {
  return (
    <section
      id={id}
      data-panel-variant={variant}
      className={cn(
        'relative w-full',
        roundedTop && 'rounded-t-[32px] md:rounded-t-[48px]',
        variantClasses[variant],
        className,
      )}
      {...ariaProps}
    >
      <div className={cn('mx-auto w-full max-w-7xl px-5 py-16 sm:px-8 md:py-24', innerClassName)}>
        {children}
      </div>
    </section>
  )
}
