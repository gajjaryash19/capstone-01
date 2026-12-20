import * as React from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error = false, disabled, ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        disabled={disabled}
        className={cn(
          'flex h-9 w-full rounded-md border bg-card px-3 py-1 text-xs text-foreground shadow-xs',
          'transition-[border-color,box-shadow,background-color] duration-150 ease-out',
          'placeholder:text-muted-foreground file:border-0 file:bg-transparent file:text-xs file:font-medium',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-0 focus-visible:border-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          error
            ? 'border-destructive focus-visible:ring-destructive/40'
            : 'border-border hover:border-border-strong',
          className,
        )}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'
