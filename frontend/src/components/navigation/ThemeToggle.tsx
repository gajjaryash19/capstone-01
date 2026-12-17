import { useRef, type KeyboardEvent } from 'react'
import { Sun, Moon, Monitor } from 'lucide-react'
import { m, AnimatePresence, useReducedMotion } from 'motion/react'
import { useTheme, type Theme } from '@/hooks/useTheme'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { EASINGS, DURATION } from '@/styles/motion'
import { cn } from '@/lib/utils'

export interface ThemeSwitcherProps {
  className?: string
  variant?: 'icon' | 'segmented'
  align?: 'start' | 'center' | 'end'
}

const SEGMENT_OPTIONS: ReadonlyArray<{
  value: Theme
  label: string
  icon: typeof Sun
}> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'dark', label: 'Dark', icon: Moon },
]

export function ThemeSwitcher({ className, variant = 'icon' }: ThemeSwitcherProps) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const shouldReduceMotion = useReducedMotion()
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([])

  const isDark = resolvedTheme === 'dark'

  const handleSegmentKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % SEGMENT_OPTIONS.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + SEGMENT_OPTIONS.length) % SEGMENT_OPTIONS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = SEGMENT_OPTIONS.length - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    setTheme(SEGMENT_OPTIONS[nextIndex].value)
    radioRefs.current[nextIndex]?.focus()
  }

  if (variant === 'segmented') {
    const activeIndex = Math.max(
      0,
      SEGMENT_OPTIONS.findIndex((option) => option.value === theme),
    )

    return (
      <div
        role="radiogroup"
        aria-label="Theme preference"
        className={cn(
          'relative inline-grid grid-cols-3 items-center rounded-full border border-border bg-background/80 p-0.5 select-none',
          className,
        )}
      >
        <span
          aria-hidden="true"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
          className="pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-full bg-primary-light border border-border-strong shadow-xs transition-transform duration-180 ease-[cubic-bezier(0.23,1,0.32,1)]"
        />
        {SEGMENT_OPTIONS.map((option, index) => {
          const Icon = option.icon
          const isSelected = theme === option.value

          return (
            <button
              key={option.value}
              ref={(node) => {
                radioRefs.current[index] = node
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setTheme(option.value)}
              onKeyDown={(event) => handleSegmentKeyDown(event, index)}
              className={cn(
                'relative inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                isSelected
                  ? 'text-foreground'
                  : 'text-foreground-muted hover-fine:hover:text-foreground',
              )}
            >
              <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="relative z-10">{option.label}</span>
            </button>
          )
        })}
      </div>
    )
  }

  const nextTheme = isDark ? 'light' : 'dark'
  const currentStateLabel =
    theme === 'system' ? `System (${isDark ? 'Dark' : 'Light'})` : isDark ? 'Dark' : 'Light'
  const actionLabel = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'

  return (
    <SimpleTooltip content={`${currentStateLabel} · ${actionLabel}`}>
      <button
        type="button"
        onClick={() => setTheme(nextTheme)}
        aria-pressed={isDark}
        aria-label={`Current theme: ${currentStateLabel}. ${actionLabel}`}
        className={cn(
          'group relative flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface/90 text-foreground-muted transition-[color,background-color,border-color,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:text-foreground hover-fine:hover:bg-surface-elevated hover-fine:hover:border-border-strong active:scale-95 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring overflow-hidden',
          className,
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <m.span
              key="sun"
              aria-hidden="true"
              initial={shouldReduceMotion ? false : { rotate: -40, scale: 0.9, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { rotate: 40, scale: 0.9, opacity: 0 }}
              transition={{
                duration: shouldReduceMotion ? 0.01 : DURATION.fast,
                ease: EASINGS.out,
              }}
              className="flex items-center justify-center"
            >
              <Sun
                className="h-4 w-4 transition-transform duration-200 hover-fine:group-hover:rotate-12"
                aria-hidden="true"
              />
            </m.span>
          ) : (
            <m.span
              key="moon"
              aria-hidden="true"
              initial={shouldReduceMotion ? false : { rotate: 40, scale: 0.9, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { rotate: -40, scale: 0.9, opacity: 0 }}
              transition={{
                duration: shouldReduceMotion ? 0.01 : DURATION.fast,
                ease: EASINGS.out,
              }}
              className="flex items-center justify-center"
            >
              <Moon
                className="h-4 w-4 transition-transform duration-200 hover-fine:group-hover:-rotate-12"
                aria-hidden="true"
              />
            </m.span>
          )}
        </AnimatePresence>
      </button>
    </SimpleTooltip>
  )
}

export const ThemeToggle = ThemeSwitcher
export default ThemeToggle
