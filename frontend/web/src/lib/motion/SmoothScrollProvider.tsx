/**
 * Vyora Lenis Smooth Scroll React Integration Provider
 *
 * Mounts Lenis cleanly in an effect so React 19 StrictMode lifecycles
 * avoid side effects during render, and leaves native scrolling intact
 * on touch viewports or when prefers-reduced-motion is active.
 */

import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import type Lenis from 'lenis'
import { canUseSmoothWheelScroll, isTouchOrMobileDevice } from './device'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import type { SmoothScrollOptions } from './lenis'
import { SmoothScrollContext, type SmoothScrollContextValue } from './useSmoothScroll'

export interface SmoothScrollProviderProps {
  children: ReactNode
  options?: SmoothScrollOptions
  enabled?: boolean
}

export function SmoothScrollProvider({
  children,
  options,
  enabled = true,
}: SmoothScrollProviderProps) {
  const isMobile = useMemo(() => isTouchOrMobileDevice(), [])
  const isReducedMotion = useExperienceStore((s) => s.reducedMotion)
  const pendingTarget = useRef<MutationObserver | null>(null)
  const engine = useRef<typeof import('./lenis') | null>(null)

  useEffect(() => () => pendingTarget.current?.disconnect(), [])

  useEffect(() => {
    if (!enabled || isReducedMotion || !canUseSmoothWheelScroll()) return
    // Lenis observes both document and viewport dimensions. Keep native
    // scrolling in environments that cannot supply those measurements.
    if (typeof ResizeObserver === 'undefined') return
    let cancelled = false
    void import('./lenis').then((module) => {
      if (cancelled) return
      engine.current = module
      module.initSmoothScroll(options)
    })

    return () => {
      cancelled = true
      engine.current?.destroySmoothScroll()
      engine.current = null
    }
  }, [enabled, isReducedMotion, options])

  const contextValue = useMemo<SmoothScrollContextValue>(
    () => ({
      lenis: null,
      scrollTo: (
        target: number | string | HTMLElement,
        scrollOptions?: Parameters<Lenis['scrollTo']>[1],
      ) => {
        pendingTarget.current?.disconnect()
        const active = engine.current?.getSmoothScroll()
        if (active) {
          active.scrollTo(target, scrollOptions)
        } else if (typeof window !== 'undefined') {
          if (typeof target === 'number') {
            window.scrollTo({ top: target, behavior: isReducedMotion ? 'instant' : 'smooth' })
          } else if (typeof target === 'string') {
            const scrollWhenMounted = () => {
              const el = document.querySelector(target)
              if (!el) return false
              pendingTarget.current?.disconnect()
              el.scrollIntoView({ behavior: isReducedMotion ? 'instant' : 'smooth' })
              return true
            }
            // A tap can beat the lazy section's network request.
            if (!scrollWhenMounted()) {
              pendingTarget.current = new MutationObserver(scrollWhenMounted)
              pendingTarget.current.observe(document.body, { childList: true, subtree: true })
            }
          } else if (target instanceof HTMLElement) {
            target.scrollIntoView({ behavior: isReducedMotion ? 'instant' : 'smooth' })
          }
        }
      },
      isMobile,
      isReducedMotion,
    }),
    [isMobile, isReducedMotion],
  )

  return (
    <SmoothScrollContext.Provider value={contextValue}>{children}</SmoothScrollContext.Provider>
  )
}
