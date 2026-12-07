/**
 * Valora Cinematic Progressive Preloader
 *
 * Three-stage opening sequence (theme-aware for both Dark and Light modes):
 * 1. Full-screen loading canvas with Valora wordmark, honest readiness
 *    stage telemetry, and editorial numeric counter driven by real load events.
 * 2. Progress line contracts into a central geometric dot and expands radially
 *    through the veil using GPU-friendly radial aperture animation.
 * 3. Fires `onReveal` mid-expansion so the Hero emerges continuously through
 *    the opening portal, with safety timeouts preventing any trapped state.
 */

import { useState, useRef, useEffect, type CSSProperties } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'
import { LOADER_SESSION_KEY, shouldRenderInitialLoader } from './loaderState'
import { ValoraLogo, ValoraSymbol } from './ValoraLogo'

export interface ValoraLoaderProps {
  onComplete?: () => void
  onReveal?: () => void
  force?: boolean
}

export function ValoraLoader({ onComplete, onReveal, force = false }: ValoraLoaderProps) {
  const { resolvedTheme } = useTheme()
  const isLight = resolvedTheme === 'light'

  const [shouldRender, setShouldRender] = useState<boolean>(() => shouldRenderInitialLoader(force))
  const [displayPercent, setDisplayPercent] = useState<number>(0)
  const [statusLabel, setStatusLabel] = useState<string>('Initializing interface')

  const containerRef = useRef<HTMLDivElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const topBarRef = useRef<HTMLDivElement>(null)
  const bottomBarRef = useRef<HTMLDivElement>(null)
  const symbolRef = useRef<SVGSVGElement>(null)
  const trackWrapRef = useRef<HTMLDivElement>(null)
  const fillBarRef = useRef<HTMLDivElement>(null)
  const coreCircleRef = useRef<HTMLDivElement>(null)
  const expansionRingRef = useRef<HTMLDivElement>(null)

  const hasRevealedRef = useRef(false)
  const onRevealRef = useRef(onReveal)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onRevealRef.current = onReveal
    onCompleteRef.current = onComplete
  })

  useEffect(() => {
    const triggerSafeReveal = () => {
      if (hasRevealedRef.current) return
      hasRevealedRef.current = true
      onRevealRef.current?.()
    }

    const markCompleteAndUnmount = () => {
      triggerSafeReveal()
      try {
        sessionStorage.setItem(LOADER_SESSION_KEY, 'true')
      } catch {
        // Ignore private browsing storage blocks
      }
      setShouldRender(false)
      onCompleteRef.current?.()
    }

    if (!shouldRender) {
      triggerSafeReveal()
      onCompleteRef.current?.()
      return
    }

    if (prefersReducedMotion() || !containerRef.current || !veilRef.current) {
      markCompleteAndUnmount()
      return
    }

    let cancelled = false
    let ctx: gsap.Context | null = null
    const progressState = { value: 0 }

    const hardFailsafeTimer = window.setTimeout(() => {
      if (!cancelled) {
        markCompleteAndUnmount()
      }
    }, 2200)

    const waitTwoFrames = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve())
        })
      })

    const runSequence = async () => {
      ctx = gsap.context(() => {
        gsap.set(veilRef.current, { '--aperture-r': '0px' })
        gsap.set(fillBarRef.current, { scaleX: 0, transformOrigin: 'left center' })
        gsap.set(coreCircleRef.current, { scale: 0.25, opacity: 0 })
        gsap.set(expansionRingRef.current, { scale: 0.1, opacity: 0 })
        gsap.set([topBarRef.current, bottomBarRef.current], { opacity: 0, y: 8 })

        if (symbolRef.current) {
          const leftWing = symbolRef.current.querySelector('[data-logo-part="left-wing"]')
          const rightWing = symbolRef.current.querySelector('[data-logo-part="right-wing"]')
          const core = symbolRef.current.querySelector('[data-logo-part="core"]')

          if (leftWing) gsap.set(leftWing, { x: -4, opacity: 0.35 })
          if (rightWing) gsap.set(rightWing, { x: 4, opacity: 0.35 })
          if (core) gsap.set(core, { scale: 0.35, opacity: 0, transformOrigin: 'center center' })

          if (leftWing && rightWing) {
            gsap.to([leftWing, rightWing], {
              x: 0,
              opacity: 1,
              duration: 0.48,
              ease: 'power3.out',
            })
          }
          if (core) {
            gsap.to(core, {
              scale: 1,
              opacity: 1,
              duration: 0.44,
              delay: 0.12,
              ease: 'power2.out',
            })
          }
        }

        gsap.to([topBarRef.current, bottomBarRef.current], {
          opacity: 1,
          y: 0,
          duration: 0.28,
          stagger: 0.05,
          ease: 'power3.out',
        })
      }, containerRef)

      const tweenProgressTo = (target: number, durationSec: number) =>
        new Promise<void>((resolve) => {
          if (cancelled || !ctx) {
            resolve()
            return
          }
          ctx.add(() => {
            gsap.to(progressState, {
              value: target,
              duration: durationSec,
              ease: 'power2.out',
              onUpdate: () => {
                if (cancelled) return
                const rounded = Math.min(100, Math.round(progressState.value))
                setDisplayPercent(rounded)
                if (fillBarRef.current) {
                  gsap.set(fillBarRef.current, { scaleX: progressState.value / 100 })
                }
              },
              onComplete: () => resolve(),
            })
          })
        })

      // Stage 1A: Initial DOM + mount readiness
      const initialStep = tweenProgressTo(28, 0.18)

      // Stage 1B: Webfont readiness (bounded by 420ms safety cap so cached load never stalls)
      const fontsGate =
        'fonts' in document
          ? Promise.race([document.fonts.ready, new Promise<void>((r) => setTimeout(r, 420))])
          : Promise.resolve()

      await Promise.all([initialStep, fontsGate])
      if (cancelled) return

      setStatusLabel('Loading typography')
      await tweenProgressTo(68, 0.2)
      if (cancelled) return

      // Stage 1C: Next two animation frames settle layout & Hero canvas initialization
      setStatusLabel('Preparing canvas')
      await waitTwoFrames()
      if (cancelled) return

      setStatusLabel('Ready')
      await tweenProgressTo(100, 0.18)
      if (cancelled || !containerRef.current || !veilRef.current) return

      // Stage 2: Morph bar into circular aperture -> expand radially to reveal homepage
      const maxRadius = Math.hypot(window.innerWidth * 0.5, window.innerHeight * 0.5) + 48
      const apertureState = { radius: 0 }

      ctx.add(() => {
        containerRef.current?.classList.add('pointer-events-none')

        const revealTl = gsap.timeline({
          onComplete: () => {
            if (cancelled) return
            window.clearTimeout(hardFailsafeTimer)
            markCompleteAndUnmount()
          },
        })

        revealTl
          .to(
            [topBarRef.current, bottomBarRef.current],
            {
              opacity: 0,
              y: -10,
              duration: 0.2,
              ease: 'power2.in',
            },
            0,
          )
          .to(
            symbolRef.current,
            {
              scale: 0.25,
              opacity: 0,
              duration: 0.2,
              ease: 'power3.in',
            },
            0,
          )
          .to(
            trackWrapRef.current,
            {
              width: 14,
              borderRadius: 9999,
              backgroundColor: 'rgba(0,0,0,0)',
              duration: 0.22,
              ease: 'power3.inOut',
            },
            0,
          )
          .to(
            fillBarRef.current,
            {
              scaleX: 0,
              transformOrigin: 'center center',
              opacity: 0,
              duration: 0.18,
              ease: 'power3.inOut',
            },
            0,
          )
          .to(
            coreCircleRef.current,
            {
              opacity: 1,
              scale: 1,
              duration: 0.18,
              ease: 'power3.out',
            },
            0.1,
          )
          .to(
            coreCircleRef.current,
            {
              scale: 0.1,
              opacity: 0,
              duration: 0.18,
              ease: 'power2.in',
            },
            0.22,
          )
          .to(
            apertureState,
            {
              radius: maxRadius,
              duration: 0.72,
              ease: 'power4.inOut',
              onUpdate: () => {
                if (veilRef.current) {
                  veilRef.current.style.setProperty(
                    '--aperture-r',
                    `${apertureState.radius.toFixed(1)}px`,
                  )
                }
              },
            },
            0.22,
          )
          .fromTo(
            expansionRingRef.current,
            { scale: 0.08, opacity: 0.72 },
            {
              scale: Math.max(14, (maxRadius * 2) / 96),
              opacity: 0,
              duration: 0.72,
              ease: 'power4.inOut',
            },
            0.22,
          )
          .call(
            () => {
              if (!cancelled) triggerSafeReveal()
            },
            [],
            0.32,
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
  const veilStyle: CSSProperties & Record<'--loader-bg', string> = {
    '--loader-bg': isLight ? '#f6f7f9' : '#040507',
    background:
      'radial-gradient(circle at 50% 50%, transparent var(--aperture-r, 0px), var(--loader-bg) calc(var(--aperture-r, 0px) + 1.5px))',
  }

  return (
    <div
      ref={containerRef}
      role="status"
      aria-live="polite"
      aria-label={`Loading Valora ${formattedPercent} percent`}
      className={cn(
        'fixed inset-0 z-[9999] overflow-hidden select-none',
        isLight ? 'text-[#111318]' : 'text-[#f4f5f7]',
      )}
    >
      {/* Aperture-Masked Theme-Aware Loader Backdrop */}
      <div ref={veilRef} className="absolute inset-0" style={veilStyle} />

      {/* Centered Geometric Expansion Ring Tracing the Aperture Boundary */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          ref={expansionRingRef}
          className={cn(
            'h-24 w-24 rounded-full border will-change-transform',
            isLight ? 'border-[#4460d6]/55' : 'border-[#a4b7ff]/65',
          )}
          aria-hidden="true"
        />
      </div>

      {/* Stage 1 Composition Grid */}
      <div className="relative z-10 h-full mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 py-6 sm:py-8 flex flex-col justify-between">
        {/* Top Row: Unified Brand Logo & Real Readiness Stage Status */}
        <div
          ref={topBarRef}
          className="flex items-center justify-between gap-4 will-change-transform"
        >
          <ValoraLogo variant="primary" size="sm" tone={isLight ? 'light' : 'dark'} />

          <div
            className={cn(
              'flex items-center gap-2 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.2em]',
              isLight ? 'text-[#5c6472]' : 'text-[#9298a2]',
            )}
          >
            <span
              className={cn('h-1.5 w-1.5 rounded-full', isLight ? 'bg-[#4460d6]' : 'bg-[#a4b7ff]')}
              aria-hidden="true"
            />
            <span>{statusLabel}</span>
          </div>
        </div>

        {/* Center Pivot: Animated Brand Emblem + Progress Line -> Morphing Shape Core */}
        <div className="flex flex-col items-center justify-center gap-5">
          <div className="relative flex items-center justify-center h-12">
            <ValoraSymbol
              svgRef={symbolRef}
              size="xl"
              tone={isLight ? 'light' : 'dark'}
              className="will-change-transform"
            />
          </div>

          <div className="relative flex items-center justify-center h-8">
            <div
              ref={trackWrapRef}
              className={cn(
                'relative h-[2px] w-40 sm:w-52 overflow-hidden flex items-center justify-center',
                isLight ? 'bg-[#111318]/15' : 'bg-white/15',
              )}
            >
              <div
                ref={fillBarRef}
                className={cn(
                  'h-full w-full will-change-transform',
                  isLight ? 'bg-[#111318]' : 'bg-[#f4f5f7]',
                )}
              />
            </div>

            <div
              ref={coreCircleRef}
              className={cn(
                'absolute h-3.5 w-3.5 rounded-full ring-4 will-change-transform',
                isLight ? 'bg-[#111318] ring-[#4460d6]/25' : 'bg-[#f4f5f7] ring-[#a4b7ff]/25',
              )}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Bottom Row: Large Editorial Tabular Counter */}
        <div
          ref={bottomBarRef}
          className="flex items-end justify-between gap-4 will-change-transform"
        >
          <div className="flex items-baseline gap-1.5">
            <span
              className={cn(
                'font-sans font-medium tabular-nums tracking-[-0.055em] leading-[0.86] text-[clamp(3.25rem,8.5vw,6.5rem)]',
                isLight ? 'text-[#111318]' : 'text-[#f4f5f7]',
              )}
            >
              {formattedPercent}
            </span>
            <span
              className={cn(
                'font-mono text-xs sm:text-sm uppercase tracking-[0.16em]',
                isLight ? 'text-[#5c6472]' : 'text-[#9298a2]',
              )}
            >
              %
            </span>
          </div>

          <span
            className={cn(
              'hidden sm:inline font-mono text-[10px] uppercase tracking-[0.22em]',
              isLight ? 'text-[#7f8796]' : 'text-[#6d737d]',
            )}
          >
            Customer Value Intelligence
          </span>
        </div>
      </div>
    </div>
  )
}

export default ValoraLoader
