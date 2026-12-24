import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { VYORA_MARK_PATH } from '@/components/brand/vyora-logo-tokens'
import { LOADER_SESSION_KEY, shouldRenderInitialLoader } from '@/components/brand/loaderState'

export interface VyoraLoaderProps {
  onComplete?: () => void
  onReveal?: () => void
  fieldReady?: boolean
  force?: boolean
}

const waitTwoFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })

/**
 * Minimal initial preloader.
 * Draws the Vyora emblem in sync with a quiet 00–100 counter and a 1px hairline rule,
 * then dissolves smoothly as the Hero aperture frame expands to full viewport.
 */
export function VyoraLoader({
  onComplete,
  onReveal,
  fieldReady = true,
  force = false,
}: VyoraLoaderProps) {
  const [shouldRender, setShouldRender] = useState<boolean>(() => {
    if (prefersReducedMotion()) return false
    return force ? true : shouldRenderInitialLoader()
  })

  const containerRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const markStrokeRef = useRef<SVGPathElement>(null)
  const markFillRef = useRef<SVGPathElement>(null)
  const counterRef = useRef<HTMLDivElement>(null)
  const percentTextRef = useRef<HTMLSpanElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)

  const onRevealRef = useRef(onReveal)
  const onCompleteRef = useRef(onComplete)
  const fieldReadyRef = useRef(fieldReady)
  const fieldWaiterRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    onRevealRef.current = onReveal
    onCompleteRef.current = onComplete
  }, [onReveal, onComplete])

  useEffect(() => {
    fieldReadyRef.current = fieldReady
    if (fieldReady && fieldWaiterRef.current) {
      fieldWaiterRef.current()
      fieldWaiterRef.current = null
    }
  }, [fieldReady])

  useLayoutEffect(() => {
    if (!shouldRender || !containerRef.current) return
    gsap.set(backdropRef.current, { opacity: 1 })
    gsap.set(brandRef.current, { opacity: 0, y: -6 })
    gsap.set(counterRef.current, { opacity: 0, y: 10 })
    gsap.set(markStrokeRef.current, { strokeDashoffset: 1, opacity: 1 })
    gsap.set(markFillRef.current, { opacity: 0, scale: 0.96, transformOrigin: 'center center' })
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = 'scaleX(0)'
    }
    if (percentTextRef.current) {
      percentTextRef.current.textContent = '00'
    }
  }, [shouldRender])

  useEffect(() => {
    if (!shouldRender) {
      if (prefersReducedMotion()) {
        try {
          sessionStorage.setItem(LOADER_SESSION_KEY, '1')
        } catch {
          // Ignore storage restriction
        }
      }
      onRevealRef.current?.()
      onCompleteRef.current?.()
      return
    }

    let cancelled = false
    let hasRevealed = false
    let hasFinished = false
    let ctx: gsap.Context | null = null

    const triggerSafeReveal = () => {
      if (hasRevealed) return
      hasRevealed = true
      onRevealRef.current?.()
    }

    const markCompleteAndUnmount = () => {
      if (hasFinished) return
      hasFinished = true
      try {
        sessionStorage.setItem(LOADER_SESSION_KEY, '1')
      } catch {
        // Ignore storage restriction
      }
      triggerSafeReveal()
      setShouldRender(false)
      onCompleteRef.current?.()
    }

    const hardFailsafeTimer = window.setTimeout(() => {
      if (cancelled) return
      markCompleteAndUnmount()
    }, 3400)

    const progressState = { value: 0 }

    const syncProgressDom = (pct: number) => {
      const clamped = Math.min(100, Math.max(0, pct))
      const ratio = clamped / 100
      if (percentTextRef.current) {
        percentTextRef.current.textContent = String(Math.round(clamped)).padStart(2, '0')
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`
      }
      if (markStrokeRef.current) {
        const strokeRatio = Math.min(1, ratio / 0.88)
        markStrokeRef.current.style.strokeDashoffset = (1 - strokeRatio).toFixed(4)
      }
    }

    const runSequence = async () => {
      ctx = gsap.context(() => {
        gsap.to([brandRef.current, counterRef.current], {
          opacity: 1,
          y: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: 'power3.out',
        })
      }, containerRef)

      const tweenProgressTo = (
        target: number,
        durationSec: number,
        easeCurve: string,
      ): Promise<void> =>
        new Promise((resolve) => {
          if (cancelled || !ctx) {
            resolve()
            return
          }
          ctx.add(() => {
            gsap.to(progressState, {
              value: Math.max(progressState.value, target),
              duration: durationSec,
              ease: easeCurve,
              onUpdate: () => {
                if (cancelled) return
                syncProgressDom(progressState.value)
              },
              onComplete: () => resolve(),
            })
          })
        })

      await tweenProgressTo(24, 0.22, 'power2.out')
      if (cancelled) return

      const fontsGate =
        'fonts' in document
          ? Promise.race([
              document.fonts.ready,
              new Promise<void>((r) => window.setTimeout(r, 600)),
            ])
          : Promise.resolve()
      await Promise.all([fontsGate, tweenProgressTo(58, 0.28, 'power2.out')])
      if (cancelled) return

      const fieldGate = fieldReadyRef.current
        ? Promise.resolve()
        : Promise.race([
            new Promise<void>((resolve) => {
              fieldWaiterRef.current = resolve
            }),
            new Promise<void>((resolve) => window.setTimeout(resolve, 900)),
          ])
      await Promise.all([fieldGate, tweenProgressTo(88, 0.24, 'power2.out')])
      if (cancelled) return

      await waitTwoFrames()
      if (cancelled) return

      await tweenProgressTo(100, 0.22, 'power3.out')
      if (cancelled || !containerRef.current) return

      ctx.add(() => {
        containerRef.current?.classList.add('pointer-events-none')

        const exitTl = gsap.timeline({
          onComplete: () => {
            if (cancelled) return
            window.clearTimeout(hardFailsafeTimer)
            markCompleteAndUnmount()
          },
        })

        exitTl
          .to(
            markFillRef.current,
            {
              opacity: 1,
              scale: 1,
              duration: 0.26,
              ease: 'power3.out',
            },
            0,
          )
          .to(
            [brandRef.current, counterRef.current, progressBarRef.current],
            {
              opacity: 0,
              y: -8,
              duration: 0.24,
              stagger: 0.03,
              ease: 'power2.in',
            },
            0.16,
          )
          .to(
            [markStrokeRef.current, markFillRef.current],
            {
              opacity: 0,
              scale: 0.92,
              duration: 0.24,
              ease: 'power2.in',
            },
            0.16,
          )
          .call(
            () => {
              if (!cancelled) triggerSafeReveal()
            },
            [],
            0.24,
          )
          .to(
            backdropRef.current,
            {
              opacity: 0,
              duration: 0.42,
              ease: 'power2.out',
            },
            0.24,
          )
      })
    }

    void runSequence()

    return () => {
      cancelled = true
      fieldWaiterRef.current = null
      window.clearTimeout(hardFailsafeTimer)
      ctx?.revert()
    }
  }, [shouldRender])

  if (!shouldRender) {
    return null
  }

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-label="Loading Vyora"
      className="fixed inset-0 z-9999 pointer-events-auto overflow-hidden text-foreground select-none"
    >
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="absolute inset-0 bg-background will-change-opacity"
      />

      {/* Quiet top-left wordmark */}
      <div
        ref={brandRef}
        className="pointer-events-none absolute top-8 left-6 sm:top-11 sm:left-12 will-change-transform"
      >
        <span className="font-display text-sm uppercase tracking-[0.22em] text-foreground">
          Vyora
        </span>
      </div>

      {/* Centered unboxed emblem stroke draw */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <svg
          viewBox="200 200 624 624"
          className="h-16 w-16 sm:h-20 sm:w-20 overflow-visible"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            ref={markFillRef}
            fillRule="evenodd"
            clipRule="evenodd"
            d={VYORA_MARK_PATH}
            className="fill-foreground"
            style={{ opacity: 0 }}
          />
          <path
            ref={markStrokeRef}
            fillRule="evenodd"
            clipRule="evenodd"
            d={VYORA_MARK_PATH}
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset="1"
            className="stroke-foreground"
            strokeWidth="12"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Bottom-right monumental bare tabular counter */}
      <div
        ref={counterRef}
        className="pointer-events-none absolute bottom-8 right-6 sm:bottom-11 sm:right-12 will-change-transform contain-[layout_style]"
      >
        <span
          ref={percentTextRef}
          className="block min-w-[2ch] text-right font-display text-[clamp(3.25rem,8vw,6.5rem)] leading-[0.85] tracking-[-0.05em] tabular-nums text-foreground"
        >
          00
        </span>
      </div>

      {/* Minimal 1px hairline bottom rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-foreground will-change-transform"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </div>
  )
}

export default VyoraLoader
