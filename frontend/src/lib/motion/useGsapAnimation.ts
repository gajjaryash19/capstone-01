/**
 * Vyora GSAP Animation Hook & Context Utilities
 *
 * Implements React-safe GSAP context lifecycle management.
 * Guarantees 100% clean teardown in React 19 / StrictMode, eliminates memory leaks,
 * and handles prefers-reduced-motion seamlessly.
 */

import { useLayoutEffect, useEffect, useRef, type RefObject } from 'react'
import { gsap, ScrollTrigger } from './gsap'
import { prefersReducedMotion } from './device'

// In browser use useLayoutEffect to prevent flash of unstyled content; fallback to useEffect on SSR
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface UseGsapOptions {
  /**
   * Scope element ref to restrict selector queries within.
   */
  scope?: RefObject<HTMLElement | null>
  /**
   * Dependencies array to trigger re-creation of animations.
   */
  dependencies?: unknown[]
  /**
   * Whether to bypass animations when user prefers reduced motion.
   * Default: true
   */
  respectReducedMotion?: boolean
}

export type GsapContextCallback = (context: gsap.Context) => void | (() => void)

/**
 * React hook that executes GSAP animations within a managed `gsap.context()`.
 * Automatically reverts all created animations and ScrollTriggers on component unmount
 * or when dependencies change. Fully compatible with React 19 Strict Mode double-invocations.
 */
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

    const ctx = gsap.context((self) => {
      if (isReduced) {
        self.data.isReduced = true
      }
      return callbackRef.current(self)
    }, scope?.current ?? undefined)

    return () => {
      ctx.revert()
    }
  }, dependencies)
}

/**
 * Reveals editorial display headlines using a vertical clip-path mask paired with subtle lift.
 * Bypasses spatial masking cleanly when prefers-reduced-motion is active.
 */
export function revealClipHeading(
  elements: gsap.DOMTarget,
  vars: gsap.TweenVars = {},
): gsap.core.Tween {
  const isReduced = prefersReducedMotion()

  if (isReduced) {
    return gsap.set(elements, {
      opacity: 1,
      y: 0,
      clipPath: 'inset(0% 0% 0% 0%)',
      clearProps: 'all',
    })
  }

  return gsap.fromTo(
    elements,
    {
      opacity: 0,
      y: vars.y ?? 20,
      clipPath: 'inset(0% 0% 100% 0%)',
    },
    {
      opacity: 1,
      y: 0,
      clipPath: 'inset(0% 0% 0% 0%)',
      duration: vars.duration ?? 0.72,
      ease: vars.ease ?? 'power4.out',
      stagger: vars.stagger ?? 0.08,
      clearProps: 'transform,opacity,clipPath',
      ...vars,
    },
  )
}

export { gsap, ScrollTrigger }
