/**
 * Vyora GSAP Animation Hook & Context Utilities
 *
 * Implements React-safe GSAP context lifecycle management.
 * Guarantees 100% clean teardown in React 19 / StrictMode, eliminates memory leaks,
 * and handles prefers-reduced-motion seamlessly.
 */

import { useLayoutEffect, useEffect, useRef, type RefObject } from 'react'
import { gsap, SplitText } from './gsap'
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
 * Masked editorial display headline reveal using GSAP SplitText line masking.
 * Returns a cleanup hook (call inside gsap.context cleanup or automatically reverted by ctx.revert()).
 */
export function revealClipHeading(
  elements: gsap.DOMTarget,
  vars: gsap.TweenVars = {},
): gsap.core.Tween | SplitText {
  const isReduced = prefersReducedMotion()

  if (isReduced) {
    return gsap.set(elements, {
      opacity: 1,
      y: 0,
      clipPath: 'inset(0% 0% 0% 0%)',
      clearProps: 'all',
    })
  }

  try {
    const split = SplitText.create(elements as gsap.DOMTarget, {
      type: 'lines,words',
      mask: 'lines',
    })

    if (split.words && split.words.length > 0) {
      gsap.from(split.words, {
        yPercent: 112,
        opacity: 0,
        duration: (vars.duration as number) ?? 0.78,
        ease: (vars.ease as string) ?? 'vyoraExpo',
        stagger: (vars.stagger as number) ?? 0.032,
        clearProps: 'transform,opacity',
        scrollTrigger: vars.scrollTrigger,
        onComplete: () => {
          split.revert()
          if (typeof vars.onComplete === 'function') vars.onComplete()
        },
      })
      return split
    }
    split.revert()
  } catch {
    // Fallback cleanly to clip-path reveal when DOM spans/test environment disallow SplitText measurement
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
      ease: vars.ease ?? 'vyoraExpo',
      stagger: vars.stagger ?? 0.08,
      clearProps: 'transform,opacity,clipPath',
      ...vars,
    },
  )
}
