import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import {
  m,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { isTouchOrMobileDevice } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/hooks/useTheme'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DotGrid } from '@/components/ui/DotGrid'
import { RotatingText } from '@/components/ui/RotatingText'

export interface LandingHeroProps {
  isRevealed?: boolean
  onFieldReady?: () => void
}

const HERO_ROTATING_TEXTS = [
  'next 90-day revenue.',
  'who comes back next.',
  'net spend, not gross.',
  'your strongest buyers.',
] as const

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_RULE = 'cubic-bezier(0.77, 0, 0.175, 1)'

/**
 * Reactive DotGrid Hero — Vyora's spring-coupled WebGL2 dot lattice reacting to
 * cursor proximity and click shockwaves behind bottom-left Vercetti Regular display type.
 */
export function LandingHero({ isRevealed = true, onFieldReady }: LandingHeroProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const ctaRef = useRef<HTMLAnchorElement>(null)
  const [startedRevealed] = useState(isRevealed)
  const [isHeroCovered, setIsHeroCovered] = useState(false)
  const shouldReduceMotion = Boolean(useReducedMotion())
  const skipIntro = startedRevealed || shouldReduceMotion
  const [entered, setEntered] = useState(skipIntro)

  const { scrollTo } = useSmoothScroll()
  const { user } = useAuth()
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  useEffect(() => {
    if (skipIntro || !isRevealed) return
    const rafId = window.requestAnimationFrame(() => setEntered(true))
    return () => window.cancelAnimationFrame(rafId)
  }, [isRevealed, skipIntro])

  // Exit depth-recede + opposing typographic separation on scroll
  const { scrollYProgress: exitProgress } = useScroll({
    target: sectionRef,
    offset: ['end end', 'end start'],
  })
  const { scrollYProgress: heroScroll } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })
  const exitScale = useTransform(exitProgress, [0, 1], [1, shouldReduceMotion ? 1 : 0.955])
  const exitY = useTransform(exitProgress, [0, 1], ['0%', shouldReduceMotion ? '0%' : '12%'])
  const exitScrim = useTransform(exitProgress, [0, 1], [0, shouldReduceMotion ? 0 : 1])
  const lineOneX = useTransform(heroScroll, [0, 1], [0, shouldReduceMotion ? 0 : -32])
  const lineTwoX = useTransform(heroScroll, [0, 1], [0, shouldReduceMotion ? 0 : 32])
  const typeLiftY = useTransform(heroScroll, [0, 1], [0, shouldReduceMotion ? 0 : -28])

  // Subtle 3D optical tilt reacting smoothly to mouse position over the living field
  const rawTiltX = useMotionValue(0)
  const rawTiltY = useMotionValue(0)
  const rawShiftX = useMotionValue(0)
  const rawShiftY = useMotionValue(0)
  const tiltX = useSpring(rawTiltX, { stiffness: 120, damping: 24, mass: 0.6 })
  const tiltY = useSpring(rawTiltY, { stiffness: 120, damping: 24, mass: 0.6 })
  const shiftX = useSpring(rawShiftX, { stiffness: 120, damping: 24, mass: 0.6 })
  const shiftY = useSpring(rawShiftY, { stiffness: 120, damping: 24, mass: 0.6 })

  // Spring-magnetic primary CTA
  const ctaX = useMotionValue(0)
  const ctaY = useMotionValue(0)
  const springCtaX = useSpring(ctaX, { stiffness: 240, damping: 18, mass: 0.32 })
  const springCtaY = useSpring(ctaY, { stiffness: 240, damping: 18, mass: 0.32 })

  useEffect(() => {
    let rafId = 0
    let heroCovered = false

    const updateScrollState = () => {
      rafId = 0
      const covered = window.scrollY > window.innerHeight * 0.98
      if (covered !== heroCovered) {
        heroCovered = covered
        setIsHeroCovered(covered)
      }
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScrollState)
      }
    }

    updateScrollState()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  useEffect(() => {
    const section = sectionRef.current
    if (!section || shouldReduceMotion || isTouchOrMobileDevice()) return

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5
      rawTiltY.set(nx * 5.2)
      rawTiltX.set(-ny * 4.4)
      rawShiftX.set(nx * 12)
      rawShiftY.set(ny * 8)
    }
    const onLeave = () => {
      rawTiltX.set(0)
      rawTiltY.set(0)
      rawShiftX.set(0)
      rawShiftY.set(0)
    }

    section.addEventListener('pointermove', onMove, { passive: true })
    section.addEventListener('pointerleave', onLeave)
    return () => {
      section.removeEventListener('pointermove', onMove)
      section.removeEventListener('pointerleave', onLeave)
    }
  }, [rawTiltX, rawTiltY, rawShiftX, rawShiftY, shouldReduceMotion])

  useEffect(() => {
    const cta = ctaRef.current
    if (!cta || shouldReduceMotion || isTouchOrMobileDevice()) return

    let centerX = 0
    let centerY = 0

    const cacheRect = () => {
      const rect = cta.getBoundingClientRect()
      centerX = rect.left + rect.width / 2
      centerY = rect.top + rect.height / 2
    }
    const onMove = (e: MouseEvent) => {
      if (!centerX && !centerY) cacheRect()
      ctaX.set((e.clientX - centerX) * 0.14)
      ctaY.set((e.clientY - centerY) * 0.18)
    }
    const invalidateRect = () => {
      centerX = 0
      centerY = 0
    }
    const onLeave = () => {
      invalidateRect()
      ctaX.set(0)
      ctaY.set(0)
    }

    cta.addEventListener('mouseenter', cacheRect, { passive: true })
    cta.addEventListener('mousemove', onMove, { passive: true })
    cta.addEventListener('mouseleave', onLeave)
    window.addEventListener('scroll', invalidateRect, { passive: true })
    window.addEventListener('resize', invalidateRect, { passive: true })
    return () => {
      cta.removeEventListener('mouseenter', cacheRect)
      cta.removeEventListener('mousemove', onMove)
      cta.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('scroll', invalidateRect)
      window.removeEventListener('resize', invalidateRect)
    }
  }, [ctaX, ctaY, shouldReduceMotion])

  const appTarget = user ? '/app' : '/login'
  const isVisible = entered || skipIntro

  const prefetchAppEntry = () => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute('overview')
    } else {
      prefetchRoute('authLayout')
      prefetchRoute('login')
    }
  }

  const riseStyle = (delayMs: number) =>
    skipIntro
      ? undefined
      : {
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translate3d(0, 0%, 0)' : 'translate3d(0, 108%, 0)',
          transition: `transform 840ms ${EASE_OUT} ${delayMs}ms, opacity 540ms ${EASE_OUT} ${delayMs}ms`,
        }

  const settleStyle = (delayMs: number) =>
    skipIntro
      ? undefined
      : {
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translate3d(0, 0px, 0)' : 'translate3d(0, 14px, 0)',
          transition: `opacity 640ms ${EASE_OUT} ${delayMs}ms, transform 640ms ${EASE_OUT} ${delayMs}ms`,
        }

  return (
    <section
      id="hero-stage"
      ref={sectionRef}
      aria-label="Vyora 90-day customer revenue forecasting"
      className="relative z-0 min-h-svh flex flex-col bg-background overflow-hidden"
    >
      <m.div
        style={
          shouldReduceMotion
            ? undefined
            : { scale: exitScale, y: exitY, transformOrigin: 'center bottom' }
        }
        className="relative flex flex-1 flex-col bg-background will-change-transform"
      >
        {/* Full-Bleed Reactive DotGrid Field (cursor wakes + click shockwaves, calm at rest) */}
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          <div
            style={
              skipIntro
                ? undefined
                : {
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? 'scale(1)' : 'scale(1.03)',
                    transition: `opacity 980ms ${EASE_OUT}, transform 1100ms ${EASE_OUT}`,
                  }
            }
            className="h-full w-full"
          >
            <DotGrid
              baseColor={isDark ? '#4d4d59' : '#b2b1aa'}
              activeColor={isDark ? '#a4b7ff' : '#3350c4'}
              dotSize={3.6}
              gap={26}
              proximity={200}
              strength={1.25}
              bounce={0.68}
              tension={0.56}
              returnDuration={0.85}
              shockRadius={380}
              shockStrength={6.5}
              swell={1.08}
              stretch={0.62}
              glow={isDark ? 0.6 : 0.44}
              fade={0.28}
              opacity={isDark ? 0.68 : 0.6}
              dpr={1.5}
              intro={!shouldReduceMotion}
              paused={!isRevealed || isHeroCovered}
              onReady={onFieldReady}
            />
          </div>

          {/* Soft bottom-left clarity halo so flush-left typography pops over the calm dot field */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_42%_at_30%_70%,color-mix(in_srgb,var(--background)_82%,transparent)_0%,transparent_100%)]" />
        </div>

        {/* Main Frame */}
        <div className="relative z-10 flex flex-1 flex-col justify-between mx-auto w-full max-w-350 px-6 sm:px-10 lg:px-14 pt-24 sm:pt-28 pb-9 sm:pb-12 pointer-events-none">
          <div className="h-4 sm:h-6" aria-hidden="true" />

          {/* Floating 3D-Responsive Monumental Typography */}
          <m.div
            style={
              shouldReduceMotion
                ? undefined
                : {
                    y: typeLiftY,
                    perspective: 1200,
                  }
            }
            className="mt-auto pt-8 pb-7 sm:pb-9 lg:pb-11 will-change-transform"
          >
            <m.div
              style={
                shouldReduceMotion
                  ? undefined
                  : {
                      rotateX: tiltX,
                      rotateY: tiltY,
                      x: shiftX,
                      y: shiftY,
                      transformStyle: 'preserve-3d',
                    }
              }
              className="will-change-transform"
            >
              <h1 className="font-display text-left text-[clamp(2.85rem,7.2vw,6.9rem)] leading-[0.98] tracking-[-0.048em] text-foreground">
                <span className="sr-only">
                  Forecast next 90-day revenue, who comes back next, net spend not gross, and your
                  strongest buyers.
                </span>
                <m.span
                  style={shouldReduceMotion ? undefined : { x: lineOneX }}
                  className="block overflow-hidden pb-[0.06em] will-change-transform"
                  aria-hidden="true"
                >
                  <span style={riseStyle(120)} className="block will-change-transform">
                    Forecast
                  </span>
                </m.span>
                <m.span
                  style={shouldReduceMotion ? undefined : { x: lineTwoX }}
                  className="block overflow-hidden pt-[0.04em] pb-[0.26em] -mb-[0.18em] will-change-transform"
                  aria-hidden="true"
                >
                  <span style={riseStyle(210)} className="block will-change-transform">
                    <RotatingText
                      texts={HERO_ROTATING_TEXTS}
                      effect="slide"
                      direction="up"
                      splitBy="words"
                      staggerFrom="first"
                      staggerDuration={0.038}
                      splitLevelClassName="overflow-hidden pt-[0.06em] -mt-[0.06em] pb-[0.24em] -mb-[0.24em]"
                      mainClassName="w-full justify-start font-display tracking-[-0.048em] text-accent"
                      rotationInterval={3200}
                      pauseOnHover
                      auto={!shouldReduceMotion && !isHeroCovered}
                    />
                  </span>
                </m.span>
              </h1>
            </m.div>
          </m.div>

          {/* Clean 2-End Floor Rail */}
          <div className="relative pt-6 sm:pt-7 pointer-events-auto">
            <span
              aria-hidden="true"
              style={
                skipIntro
                  ? undefined
                  : {
                      transform: isVisible ? 'scaleX(1)' : 'scaleX(0)',
                      transition: `transform 820ms ${EASE_RULE} 300ms`,
                    }
              }
              className="absolute inset-x-0 top-0 h-px origin-center bg-border-strong/75 will-change-transform"
            />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-12">
              <p
                style={settleStyle(420)}
                className="max-w-md text-sm sm:text-base leading-[1.55] text-foreground-muted text-pretty text-center lg:text-left mx-auto lg:mx-0"
              >
                Next 90-day customer revenue with returns subtracted, checked against past orders.
              </p>

              <div
                style={settleStyle(460)}
                className="flex flex-wrap items-center justify-center lg:justify-end gap-6"
              >
                <button
                  type="button"
                  data-cursor-label="Preview"
                  onClick={() => scrollTo('#sandbox', { offset: -24 })}
                  className="group relative inline-flex h-10 items-center text-sm text-foreground-muted transition-colors duration-200 hover-fine:hover:text-foreground cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                >
                  <span className="relative">
                    Sandbox
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-1 inset-x-0 h-px origin-left scale-x-0 bg-accent transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:scale-x-100"
                    />
                  </span>
                </button>

                <m.div style={{ x: springCtaX, y: springCtaY }} className="will-change-transform">
                  <Link
                    ref={ctaRef}
                    to={appTarget}
                    data-cursor-label="Open"
                    onPointerEnter={prefetchAppEntry}
                    onFocus={prefetchAppEntry}
                    className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-primary px-7 text-sm font-medium text-primary-foreground transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.97] outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <span>{user ? 'Open Workspace' : 'Try Vyora'}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </m.div>
              </div>
            </div>
          </div>
        </div>

        {!shouldReduceMotion && (
          <m.div
            aria-hidden="true"
            style={{ opacity: exitScrim }}
            className="pointer-events-none absolute inset-0 z-20 bg-black/14 dark:bg-black/42 will-change-opacity"
          />
        )}
      </m.div>
    </section>
  )
}

export default LandingHero
