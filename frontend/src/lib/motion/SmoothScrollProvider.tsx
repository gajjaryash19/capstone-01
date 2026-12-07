/**
 * Valora Lenis Smooth Scroll React Integration Provider
 *
 * Mounts Lenis cleanly in an effect so React 19 StrictMode lifecycles
 * avoid side effects during render, and leaves native scrolling intact
 * on touch viewports or when prefers-reduced-motion is active.
 */

import { useEffect, useMemo, type ReactNode } from 'react'
import type Lenis from 'lenis'
import {
  initSmoothScroll,
  destroySmoothScroll,
  getSmoothScroll,
  isTouchOrMobileDevice,
  prefersReducedMotion,
  type SmoothScrollOptions,
} from './lenis'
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
  const isReducedMotion = useMemo(() => prefersReducedMotion(), [])

  useEffect(() => {
    if (!enabled) {
      destroySmoothScroll()
      return
    }

    initSmoothScroll(options)

    return () => {
      destroySmoothScroll()
    }
  }, [enabled, options])

  const contextValue = useMemo<SmoothScrollContextValue>(
    () => ({
      lenis: null,
      scrollTo: (
        target: number | string | HTMLElement,
        scrollOptions?: Parameters<Lenis['scrollTo']>[1],
      ) => {
        const active = getSmoothScroll()
        if (active) {
          active.scrollTo(target, scrollOptions)
        } else if (typeof window !== 'undefined') {
          if (typeof target === 'number') {
            window.scrollTo({ top: target, behavior: isReducedMotion ? 'instant' : 'smooth' })
          } else if (typeof target === 'string') {
            const el = document.querySelector(target)
            el?.scrollIntoView({ behavior: isReducedMotion ? 'instant' : 'smooth' })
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
