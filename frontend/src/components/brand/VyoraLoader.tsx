import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useTheme } from '@/hooks/useTheme'
import { VyoraDotMark } from '@/components/brand/VyoraDotMark'
import { LOADER_SESSION_KEY, shouldRenderInitialLoader } from '@/components/brand/loaderState'

export interface VyoraLoaderProps {
  onComplete?: () => void
  onReveal?: () => void
  force?: boolean
  surface?: 'editorial' | 'workspace'
}

const waitTwoFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })

/**
 * Architectural precision preloader.
 * Clears the center canvas and anchors the interactive DotGrid V emblem top-left,
 * pipeline status bottom-left, tabular percentage readout bottom-right, and a
 * silky GPU-driven progress sweep across the lower viewport edge.
 */
export function VyoraLoader({
  onComplete,
  onReveal,
  force = false,
  surface = 'workspace',
}: VyoraLoaderProps) {
  const { resolvedTheme } = useTheme()
  const isLight = surface === 'editorial' || resolvedTheme === 'light'

  const [shouldRender, setShouldRender] = useState<boolean>(() => {
    if (prefersReducedMotion()) return false
    return force ? true : shouldRenderInitialLoader()
  })
  const [displayPercent, setDisplayPercent] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const topBrandRef = useRef<HTMLDivElement>(null)
  const topMetaRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLDivElement>(null)
  const cornerMetaRef = useRef<HTMLDivElement>(null)
  const cornerCounterRef = useRef<HTMLDivElement>(null)

  const onRevealRef = useRef(onReveal)
  const onCompleteRef = useRef(onComplete)

  useLayoutEffect(() => {
    if (!shouldRender || !containerRef.current) return
    gsap.set(containerRef.current, { yPercent: 0, opacity: 1 })
    gsap.set([topBrandRef.current, topMetaRef.current], { opacity: 0, y: -10 })
    gsap.set([cornerMetaRef.current, cornerCounterRef.current], { opacity: 0, y: 12 })
    if (progressBarRef.current) {
      gsap.set(progressBarRef.current, { scaleX: 0 })
    }
  }, [shouldRender])

  useEffect(() => {
    onRevealRef.current = onReveal
    onCompleteRef.current = onComplete
  }, [onReveal, onComplete])

  useLayoutEffect(() => {
    if (!shouldRender || !containerRef.current) return
    gsap.set(containerRef.current, { yPercent: 0, opacity: 1 })
    gsap.set([topBrandRef.current, topMetaRef.current], { opacity: 0, y: -10 })
    gsap.set([cornerMetaRef.current, cornerCounterRef.current], { opacity: 0, y: 12 })
    if (progressBarRef.current) {
      gsap.set(progressBarRef.current, { scaleX: 0 })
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
            duration: 0.62,
            stagger: 0.065,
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
                const pct = Math.min(100, progressState.value)
                setDisplayPercent(Math.round(pct))
                if (progressBarRef.current) {
                  progressBarRef.current.style.transform = `scaleX(${(pct / 100).toFixed(4)})`
                }
              },
              onComplete: () => resolve(),
            })
          })
        })

      const fontsGate =
        'fonts' in document
          ? Promise.race([document.fonts.ready, new Promise<void>((r) => setTimeout(r, 450))])
          : Promise.resolve()

      // Smooth unhurried progression so percentages and progress line glide without jumps
      await Promise.all([tweenProgressTo(82, 1.08, 'power2.out'), fontsGate])
      if (cancelled) return

      await waitTwoFrames()
      if (cancelled) return

      await tweenProgressTo(100, 0.58, 'vyoraEditorial')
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

        // Calm beat at 100%, graceful text dissolve, then velvet upward curtain lift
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
              y: -12,
              duration: 0.42,
              ease: 'vyoraEditorial',
            },
            0.18,
          )
          .call(
            () => {
              if (!cancelled) triggerSafeReveal()
            },
            [],
            0.42,
          )
          .to(
            containerRef.current,
            {
              yPercent: -102,
              duration: 0.92,
              ease: 'vyoraCurtain',
            },
            0.28,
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

  const formattedPercent = String(displayPercent).padStart(2, '0')

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-label={`Loading Vyora ${formattedPercent} percent`}
      className="fixed inset-0 z-[9999] overflow-hidden bg-background text-foreground select-none will-change-transform"
    >
      {/* Top-Left Shifted Emblem Anchor */}
      <div
        ref={topBrandRef}
        className="pointer-events-none absolute top-9 left-8 sm:top-13 sm:left-14 lg:top-14 lg:left-16 flex items-center gap-3.5 will-change-transform"
      >
        <VyoraDotMark
          size={64}
          tone={isLight ? 'light' : 'dark'}
          dotSize={2.1}
          gap={5.5}
          glow={0.7}
          swell={0.9}
          intro={true}
          clickShock={false}
          dotGridProps={{ dpr: 2 }}
        />
        <div className="space-y-0.5">
          <div className="font-display text-sm sm:text-base font-semibold uppercase tracking-[0.26em] text-foreground">
            Vyora
          </div>
          <div className="font-mono text-xs text-foreground-subtle">90D Revenue Engine</div>
        </div>
      </div>

      {/* Top-Right Telemetry Label */}
      <div
        ref={topMetaRef}
        className="pointer-events-none hidden sm:block absolute top-11 right-8 sm:top-14 sm:right-14 lg:top-16 lg:right-16 font-mono text-xs text-foreground-subtle will-change-transform"
      >
        Signed Net Cohort Telemetry
      </div>

      {/* Inset Bottom-Left Status Copy */}
      <div
        ref={cornerMetaRef}
        className="pointer-events-none absolute bottom-10 left-8 sm:bottom-14 sm:left-14 lg:bottom-16 lg:left-16 space-y-1 will-change-transform"
      >
        <div className="font-display text-sm font-medium text-foreground">
          Customer Spend Intelligence
        </div>
        <div className="font-mono text-xs text-foreground-muted">
          {displayPercent >= 100 ? 'Workspace ready' : 'Loading forecast modules'}
        </div>
      </div>

      {/* Inset Bottom-Right Tabular Percentage Readout */}
      <div
        ref={cornerCounterRef}
        className="pointer-events-none absolute bottom-9 right-8 sm:bottom-13 sm:right-14 lg:bottom-14 lg:right-16 flex items-baseline gap-1 will-change-transform"
      >
        <span className="font-display text-[clamp(3.25rem,7vw,5.75rem)] font-medium tracking-[-0.045em] leading-[0.88] tabular-nums">
          {formattedPercent}
        </span>
        <span className="font-mono text-lg sm:text-2xl font-medium text-accent">%</span>
      </div>

      {/* Full-Width Bottom Progress Rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-border"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-accent will-change-transform"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </div>
  )
}

export default VyoraLoader
