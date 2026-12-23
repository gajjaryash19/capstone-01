import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface FieldValidTickProps {
  visible: boolean
  className?: string
}

/**
 * Subtle zero-layout-shift inline checkmark shown instantly once a form field meets its rule.
 */
export function FieldValidTick({ visible, className }: FieldValidTickProps) {
  return (
    <span
      aria-hidden="true"
      data-valid-tick={visible ? 'true' : 'false'}
      className={cn(
        'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-success/15 text-success transition-[opacity,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)]',
        visible ? 'opacity-100 scale-100' : 'opacity-0 scale-75',
        className,
      )}
    >
      <Check className="h-3 w-3 stroke-[2.5]" />
    </span>
  )
}
