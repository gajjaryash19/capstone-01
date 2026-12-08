import { Sun, Moon, Monitor } from 'lucide-react'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { useTheme, type Theme } from '@/hooks/useTheme'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { EASINGS } from '@/styles/motion'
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

  const isDark = resolvedTheme === 'dark'

  if (variant === 'segmented') {
    return (
      <div
        role="radiogroup"
        aria-label="Theme preference"
        className={cn(
          'inline-flex items-center rounded-full border border-border bg-surface p-0.5 select-none',
          className,
        )}
      >
        {SEGMENT_OPTIONS.map((option) => {
          const Icon = option.icon
          const isSelected = theme === option.value

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setTheme(option.value)}
              className={cn(
                'relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-ring',
                isSelected ? 'text-foreground' : 'text-foreground-muted hover:text-foreground',
              )}
            >
              {isSelected && (
                <motion.span
                  layoutId="valora-theme-pill"
                  transition={{
                    duration: shouldReduceMotion ? 0.01 : 0.22,
                    ease: EASINGS.drawer,
                  }}
                  className="absolute inset-0 rounded-full bg-surface-elevated border border-border-strong shadow-xs"
                  aria-hidden="true"
                />
              )}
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
          'group relative flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface/90 text-foreground-muted transition-all duration-180 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-foreground hover:bg-surface-elevated hover:border-border-strong active:scale-90 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-ring overflow-hidden',
          className,
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="sun"
              initial={shouldReduceMotion ? false : { rotate: -40, scale: 0.65, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { rotate: 40, scale: 0.65, opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0.01 : 0.18, ease: EASINGS.drawer }}
              className="flex items-center justify-center"
            >
              <Sun className="h-4 w-4 transition-transform duration-200 group-hover:rotate-12" />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              initial={shouldReduceMotion ? false : { rotate: 40, scale: 0.65, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { rotate: -40, scale: 0.65, opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0.01 : 0.18, ease: EASINGS.drawer }}
              className="flex items-center justify-center"
            >
              <Moon className="h-4 w-4 transition-transform duration-200 group-hover:-rotate-12" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </SimpleTooltip>
  )
}

export const ThemeToggle = ThemeSwitcher
export default ThemeToggle
