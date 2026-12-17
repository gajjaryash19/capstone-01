import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { VyoraCurtainChrome } from '@/components/brand/VyoraCurtainChrome'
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
 * Initial application entry preloader.
 * Tracks real typography, WebGL DotGrid readiness, and paint-settle milestones before
 * parting horizontally from the center seam to reveal LandingHero and ignite the field pulse.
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
  const [statusLabel, setStatusLabel] = useState('Loading forecast modules')

  const containerRef = useRef<HTMLDivElement>(null)
  const topPanelRef = useRef<HTMLDivElement>(null)
  const bottomPanelRef = useRef<HTMLDivElement>(null)
  const centerSeamRef = useRef<HTMLDivElement>(null)
  const topBrandRef = useRef<HTMLDivElement>(null)
  const topMetaRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const cornerMetaRef = useRef<HTMLDivElement>(null)
  const cornerCounterRef = useRef<HTMLDivElement>(null)
  const percentTextRef = useRef<HTMLSpanElement>(null)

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
    gsap.set([topPanelRef.current, bottomPanelRef.current], { yPercent: 0, opacity: 1 })
    gsap.set(centerSeamRef.current, { opacity: 0.9, scaleX: 0.92 })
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
    }, 3500)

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
            duration: 0.36,
            stagger: 0.04,
            ease: 'vyoraEditorial',
          },
        )
        if (centerSeamRef.current) {
          gsap.to(centerSeamRef.current, {
            scaleX: 1,
            opacity: 1,
            duration: 0.42,
            ease: 'vyoraExpo',
          })
        }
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

      // Milestone 1: Initial chunk & chrome ready (20%)
      await tweenProgressTo(20, 0.14, 'power2.out')
      if (cancelled) return

      // Milestone 2: Typography ready (bounded cleanly so slow font links never stall) (50%)
      const fontsGate =
        'fonts' in document
          ? Promise.race([
              document.fonts.ready,
              new Promise<void>((r) => window.setTimeout(r, 600)),
            ])
          : Promise.resolve()
      await Promise.all([fontsGate, tweenProgressTo(50, 0.18, 'power2.out')])
      if (cancelled) return
      setStatusLabel('Optical field calibrated')

      // Milestone 3: Hero WebGL2 DotGrid initialized & ready frame painted (85%)
      const fieldGate = fieldReadyRef.current
        ? Promise.resolve()
        : Promise.race([
            new Promise<void>((resolve) => {
              fieldWaiterRef.current = resolve
            }),
            new Promise<void>((resolve) => window.setTimeout(resolve, 900)),
          ])
      await Promise.all([fieldGate, tweenProgressTo(85, 0.2, 'power2.out')])
      if (cancelled) return

      // Milestone 4: Two clean layout frames settled (100%)
      await waitTwoFrames()
      if (cancelled) return

      setStatusLabel('Workspace ready')
      await tweenProgressTo(100, 0.16, 'vyoraExpo')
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
              y: -8,
              duration: 0.2,
              stagger: 0.025,
              ease: 'vyoraEditorial',
            },
            0,
          )
          .to(
            centerSeamRef.current,
            {
              scaleX: 1.35,
              opacity: 0,
              duration: 0.22,
              ease: 'vyoraEditorial',
            },
            0,
          )
          .to(
            topPanelRef.current,
            {
              yPercent: -102,
              duration: 0.58,
              ease: 'vyoraCurtain',
            },
            0.08,
          )
          .to(
            bottomPanelRef.current,
            {
              yPercent: 102,
              duration: 0.58,
              ease: 'vyoraCurtain',
            },
            0.08,
          )
          .call(
            () => {
              if (!cancelled) triggerSafeReveal()
            },
            [],
            0.14,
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
    <VyoraCurtainChrome
      splitMode
      containerRef={containerRef}
      topPanelRef={topPanelRef}
      bottomPanelRef={bottomPanelRef}
      centerSeamRef={centerSeamRef}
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
