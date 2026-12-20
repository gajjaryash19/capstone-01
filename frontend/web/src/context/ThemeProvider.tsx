import { useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { prefersReducedMotion } from '@/lib/motion/device'
import { ThemeContext } from './ThemeContext'
import {
  type Theme,
  type ResolvedTheme,
  STORAGE_KEY,
  getStoredTheme,
  getSystemTheme,
} from './theme-types'

const THEME_COLOR_HEX: Record<ResolvedTheme, string> = {
  dark: '#040405',
  light: '#f8f8f6',
}

interface ViewTransitionLike {
  finished: Promise<void>
  skipTransition?: () => void
}

function applyThemeToDOM(resolved: ResolvedTheme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.setAttribute('data-theme', resolved)
  root.classList.toggle('dark', resolved === 'dark')
  root.classList.toggle('light', resolved === 'light')
  root.style.colorScheme = resolved

  const metaTheme = document.querySelector('meta[name="theme-color"]')
  if (metaTheme) {
    metaTheme.setAttribute('content', THEME_COLOR_HEX[resolved])
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(getStoredTheme)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)
  const transitionTimerRef = useRef<number | null>(null)
  const activeViewTransitionRef = useRef<ViewTransitionLike | null>(null)

  // Derived state: zero cascading setState within useEffect
  const resolvedTheme: ResolvedTheme = theme === 'system' ? systemTheme : theme

  // Synchronize DOM attributes and localStorage on theme or resolvedTheme change
  useEffect(() => {
    applyThemeToDOM(resolvedTheme)

    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // In private browsing or quota exceeded
    }
  }, [theme, resolvedTheme])

  // Cleanup theme transition state on unmount
  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current)
      }
      if (activeViewTransitionRef.current) {
        activeViewTransitionRef.current.skipTransition?.()
        activeViewTransitionRef.current = null
      }
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove('theme-transitioning', 'theme-view-transition')
      }
    }
  }, [])

  // System media query change listener
  useEffect(() => {
    if (typeof window === 'undefined') return

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light')
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  const setTheme = useCallback(
    (newTheme: Theme) => {
      if (newTheme === theme) return

      const nextResolved: ResolvedTheme = newTheme === 'system' ? systemTheme : newTheme
      const visualThemeChanged = nextResolved !== resolvedTheme

      if (typeof document === 'undefined' || !visualThemeChanged || prefersReducedMotion()) {
        setThemeState(newTheme)
        return
      }

      const root = document.documentElement
      const docWithTransition = document as Document & {
        startViewTransition?: (updateCallback: () => void) => ViewTransitionLike
      }

      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current)
        transitionTimerRef.current = null
      }
      if (activeViewTransitionRef.current) {
        activeViewTransitionRef.current.skipTransition?.()
        activeViewTransitionRef.current = null
      }

      // Smooth unified GPU opacity crossfade via View Transitions API
      if (typeof docWithTransition.startViewTransition === 'function') {
        root.classList.remove('theme-transitioning')
        root.classList.add('theme-view-transition')

        try {
          const transition = docWithTransition.startViewTransition(() => {
            applyThemeToDOM(nextResolved)
            flushSync(() => {
              setThemeState(newTheme)
            })
          })
          activeViewTransitionRef.current = transition

          void transition.finished
            .catch(() => undefined)
            .finally(() => {
              if (activeViewTransitionRef.current === transition) {
                activeViewTransitionRef.current = null
                root.classList.remove('theme-view-transition')
              }
            })
          return
        } catch {
          root.classList.remove('theme-view-transition')
        }
      }

      // Fallback CSS surface transition when View Transitions API is unavailable
      root.classList.add('theme-transitioning')
      transitionTimerRef.current = window.setTimeout(() => {
        root.classList.remove('theme-transitioning')
        transitionTimerRef.current = null
      }, 320)
      setThemeState(newTheme)
    },
    [resolvedTheme, systemTheme, theme],
  )

  const contextValue = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  )

  return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>
}
