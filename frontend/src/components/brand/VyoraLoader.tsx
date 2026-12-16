import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { VyoraCurtainChrome } from '@/components/brand/VyoraCurtainChrome'
import { LOADER_SESSION_KEY, shouldRenderInitialLoader } from '@/components/brand/loaderState'

export interface VyoraLoaderProps {
  onComplete?: () => void
  onReveal?: () => void
  force?: boolean
}

const waitTwoFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })

/**
 * Initial application entry preloader.
 * Shares the exact 4-corner VyoraCurtainChrome composition used across all route transitions
 * so initial boot and cross-scene redirects behave as one unified studio signature.
 */
export function VyoraLoader({
  onComplete,
  onReveal,
  force = false,
}: VyoraLoaderProps) {
  const [shouldRender, setShouldRender] = useState<boolean>(() => {
    if (prefersReducedMotion()) return false
    return force ? true : shouldRenderInitialLoader()
  })
  const [statusLabel, setStatusLabel] = useState('Loading forecast modules')

  const containerRef = useRef<HTMLDivElement>(null)
  const topBrandRef = useRef<HTMLDivElement>(null)
  const topMetaRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const cornerMetaRef = useRef<HTMLDivElement>(null)
  const cornerCounterRef = useRef<HTMLDivElement>(null)
  const percentTextRef = useRef<HTMLSpanElement>(null)

  const onRevealRef = useRef(onReveal)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onRevealRef.current = onReveal
    onCompleteRef.current = onComplete
  }, [onReveal, onComplete])

  useLayoutEffect(() => {
    if (!shouldRender || !containerRef.current) return
    gsap.set(containerRef.current, { yPercent: 0, opacity: 1 })
    gsap.set([topBrandRef.current, topMetaRef.current], { opacity: 0, y: -8 })
    gsap.set([cornerMetaRef.current, cornerCounterRef.current], { opacity: 0, y: 10 })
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
    }, 5200)

    const progressState = { value: 0 }

    const syncProgressDom = (pct: number) => {
      const clamped = Math.min(100, Math.max(0, pct))
      if (percentTextRef.current) {
        percentTextRef.current.textContent = String(Math.round(clamped)).padStart(2, '0')
      }
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${(clamped / 100).toFixed(4)})`
      }
    }

    const runSequence = async () => {
      ctx = gsap.context(() => {
        gsap.to(
          [
            topBrandRef.current,
            topMetaRef.current,
            cornerMetaRef.current,
            cornerCounterRef.current,
          ],
          {
            opacity: 1,
            y: 0,
            duration: 0.48,
            stagger: 0.05,
            ease: 'vyoraEditorial',
          },
        )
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
              value: target,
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

      const fontsGate =
        'fonts' in document
          ? Promise.race([document.fonts.ready, new Promise<void>((r) => setTimeout(r, 220))])
          : Promise.resolve()

      await Promise.all([tweenProgressTo(82, 0.42, 'power2.out'), fontsGate])
      if (cancelled) return

      await waitTwoFrames()
      if (cancelled) return

      setStatusLabel('Workspace ready')
      await tweenProgressTo(100, 0.22, 'vyoraExpo')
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
            [
              topBrandRef.current,
              topMetaRef.current,
              cornerMetaRef.current,
              cornerCounterRef.current,
            ],
            {
              opacity: 0,
              y: -10,
              duration: 0.26,
              ease: 'vyoraEditorial',
            },
            0.05,
          )
          .call(
            () => {
              if (!cancelled) triggerSafeReveal()
            },
            [],
            0.12,
          )
          .to(
            containerRef.current,
            {
              yPercent: -102,
              duration: 0.66,
              ease: 'vyoraCurtain',
            },
            0.1,
          )
      })
    }

    void runSequence()

    return () => {
      cancelled = true
      window.clearTimeout(hardFailsafeTimer)
      ctx?.revert()
    }
  }, [shouldRender])

  if (!shouldRender) {
    return null
  }

  return (
    <VyoraCurtainChrome
      containerRef={containerRef}
      topBrandRef={topBrandRef}
      topMetaRef={topMetaRef}
      cornerMetaRef={cornerMetaRef}
      cornerCounterRef={cornerCounterRef}
      percentTextRef={percentTextRef}
      progressBarRef={progressBarRef}
      statusText={statusLabel}
      zIndexClass="z-[9999] pointer-events-auto"
      ariaLabel="Loading Vyora"
    />
  )
}

export default VyoraLoader
