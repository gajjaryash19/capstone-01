/**
 * Vyora GSAP Animation Hook & Context Utilities
 *
 * Implements React-safe GSAP context lifecycle management.
 * Guarantees 100% clean teardown in React 19 / StrictMode, eliminates memory leaks,
 * and handles prefers-reduced-motion seamlessly.
 */

import { useLayoutEffect, useEffect, useRef, type RefObject } from 'react'
import { gsap } from './gsap'
import { prefersReducedMotion } from './device'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface UseGsapOptions {
  scope?: RefObject<HTMLElement | null>
  dependencies?: unknown[]
  respectReducedMotion?: boolean
}

export type GsapContextCallback = (context: gsap.Context) => void | (() => void)

export function useGsapAnimation(
  callback: GsapContextCallback,
  options: UseGsapOptions = {},
): void {
  const { scope, dependencies = [], respectReducedMotion = true } = options
  const callbackRef = useRef(callback)

  useIsomorphicLayoutEffect(() => {
    callbackRef.current = callback
  })

  useIsomorphicLayoutEffect(() => {
    const isReduced = respectReducedMotion && prefersReducedMotion()

    const element = scope?.current
    let ctx: gsap.Context | undefined
    let observer: IntersectionObserver | undefined
    let disposed = false

    const initialize = () => {
      if (disposed || ctx) return
      observer?.disconnect()
      ctx = gsap.context((self) => {
        if (isReduced) {
          self.data.isReduced = true
        }
        return callbackRef.current(self)
      }, element ?? undefined)
    }

    // Leave content and anchor targets in the DOM, but avoid measuring distant sections.
    if (element && !isReduced && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) initialize()
        },
        { rootMargin: '200px 0px' },
      )
      observer.observe(element)
    } else {
      initialize()
    }

    return () => {
      disposed = true
      observer?.disconnect()
      ctx?.revert()
    }
  }, dependencies)
}
