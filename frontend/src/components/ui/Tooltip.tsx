import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cn } from '@/lib/utils'

const TooltipProviderPresenceContext = React.createContext(false)

export function AppTooltipProvider({
  children,
  delayDuration = 300,
  skipDelayDuration = 250,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipProviderPresenceContext.Provider value={true}>
      <TooltipPrimitive.Provider
        delayDuration={delayDuration}
        skipDelayDuration={skipDelayDuration}
        {...props}
      >
        {children}
      </TooltipPrimitive.Provider>
    </TooltipProviderPresenceContext.Provider>
  )
}

export const TooltipProvider = TooltipPrimitive.Provider
export const Tooltip = TooltipPrimitive.Root
export const TooltipTrigger = TooltipPrimitive.Trigger

export const TooltipContent = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 6, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'z-50 overflow-hidden rounded-md border border-border-strong bg-popover px-2.5 py-1 text-[11px] text-popover-foreground shadow-popover select-none',
        'origin-[var(--radix-tooltip-content-transform-origin)]',
        'data-[state=delayed-open]:[animation:scaleIn_125ms_var(--ease-out)]',
        'data-[state=instant-open]:animate-none',
        className,
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName

interface SimpleTooltipProps {
  content: React.ReactNode
  children: React.ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  delayDuration?: number
  disabled?: boolean
}

export function SimpleTooltip({
  content,
  children,
  side = 'top',
  delayDuration = 250,
  disabled = false,
}: SimpleTooltipProps) {
  const hasRootProvider = React.useContext(TooltipProviderPresenceContext)

  const tooltipTree = (
    <Tooltip open={disabled ? false : undefined}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      {!disabled && <TooltipContent side={side}>{content}</TooltipContent>}
    </Tooltip>
  )

  if (hasRootProvider) {
    return tooltipTree
  }

  return (
    <TooltipProvider delayDuration={delayDuration} skipDelayDuration={250}>
      {tooltipTree}
    </TooltipProvider>
  )
}
