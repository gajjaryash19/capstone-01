import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight } from 'lucide-react'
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
  'every customer.',
  'repeat buyers.',
  'future orders.',
  'every cohort.',
] as const

const RISE_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'
const RULE_EASE = 'cubic-bezier(0.77, 0, 0.175, 1)'

/**
 * Clean, symmetrically grounded editorial hero.
 * Aligns flush left with the navbar wordmark and page grid, uses a synchronous
 * baseline mask reveal (never clips the outer frame), and pairs quiet DotGrid
 * parallax with a spring-magnetic primary action.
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

  // Exit depth-recede: hero pulls gently back and dims as #why-vyora glides cleanly over it
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['end end', 'end start'],
  })
  const exitScale = useTransform(scrollYProgress, [0, 1], [1, shouldReduceMotion ? 1 : 0.955])
  const exitY = useTransform(scrollYProgress, [0, 1], ['0%', shouldReduceMotion ? '0%' : '12%'])
  const exitScrim = useTransform(scrollYProgress, [0, 1], [0, shouldReduceMotion ? 0 : 1])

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

  const prefetchAppEntry = () => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute('overview')
    } else {
      prefetchRoute('authLayout')
      prefetchRoute('login')
    }
  }

  const isVisible = entered || skipIntro

  const riseStyle = (delayMs: number) =>
    skipIntro
      ? undefined
      : {
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translate3d(0, 0%, 0)' : 'translate3d(0, 100%, 0)',
          transition: `transform 760ms ${RISE_EASE} ${delayMs}ms, opacity 520ms ${RISE_EASE} ${delayMs}ms`,
        }

  const fadeStyle = (delayMs: number) =>
    skipIntro
      ? undefined
      : {
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translate3d(0, 0px, 0)' : 'translate3d(0, 16px, 0)',
          transition: `opacity 580ms ${RISE_EASE} ${delayMs}ms, transform 580ms ${RISE_EASE} ${delayMs}ms`,
        }

  return (
    <section
      id="hero-stage"
      ref={sectionRef}
      aria-label="Customer lifetime value overview"
      className="relative z-0 min-h-[88svh] sm:min-h-[92svh] flex flex-col bg-background overflow-hidden"
    >
      <m.div
        style={
          shouldReduceMotion
            ? undefined
            : { scale: exitScale, y: exitY, transformOrigin: 'center bottom' }
        }
        className="relative flex flex-1 flex-col pt-24 sm:pt-28 pb-10 sm:pb-12 bg-background will-change-transform"
      >
        {/* Subtle Full-Bleed WebGL DotGrid Field */}
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          <div
            style={
              skipIntro
                ? undefined
                : {
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? 'scale(1)' : 'scale(1.03)',
                    transition: `opacity 900ms ${RISE_EASE}, transform 950ms ${RISE_EASE}`,
                  }
            }
            className="h-full w-full"
          >
            <DotGrid
              baseColor={isDark ? '#4a4a55' : '#b6b5ae'}
              activeColor={isDark ? '#a4b7ff' : '#3350c4'}
              dotSize={3.25}
              gap={28}
              proximity={156}
              strength={0.9}
              bounce={0.58}
              tension={0.4}
              returnDuration={0.8}
              shockRadius={300}
              shockStrength={5}
              swell={0.8}
              stretch={0.42}
              glow={isDark ? 0.42 : 0.32}
              fade={0.28}
              opacity={isDark ? 0.52 : 0.48}
              dpr={1.25}
              intro={!shouldReduceMotion}
              paused={!isRevealed || isHeroCovered}
              onReady={onFieldReady}
            />
          </div>
        </div>

        {/* Flush-Left Swiss Poster Grid — Monumental Scale, Zero Extra Elements */}
        <div className="relative z-10 flex flex-1 flex-col justify-between mx-auto w-full max-w-350 px-6 sm:px-10 lg:px-14">
          <div className="my-auto py-8 sm:py-12">
            <h1 className="font-display text-[clamp(3.35rem,8.4vw,7.8rem)] leading-[0.94] tracking-[-0.048em] text-foreground max-w-6xl">
              <span className="sr-only">
                Know the value of every customer, repeat buyers, future orders, and every cohort.
              </span>
              <span className="block overflow-hidden pb-[0.06em]" aria-hidden="true">
                <span style={riseStyle(80)} className="block will-change-transform">
                  Know the value of
                </span>
              </span>
              <span className="block overflow-hidden pb-[0.08em]" aria-hidden="true">
                <span style={riseStyle(170)} className="block will-change-transform">
                  <RotatingText
                    texts={HERO_ROTATING_TEXTS}
                    effect="slide"
                    direction="up"
                    splitBy="words"
                    staggerFrom="first"
                    staggerDuration={0.045}
                    splitLevelClassName="overflow-hidden py-1 -my-1"
                    mainClassName="w-full justify-start font-display tracking-[-0.048em] text-accent"
                    rotationInterval={2800}
                    pauseOnHover
                    auto={!shouldReduceMotion && !isHeroCovered}
                  />
                </span>
              </span>
            </h1>
          </div>

          {/* Clean Two-End Bottom Rail */}
          <div className="relative pt-7 sm:pt-9">
            <span
              aria-hidden="true"
              style={
                skipIntro
                  ? undefined
                  : {
                      transform: isVisible ? 'scaleX(1)' : 'scaleX(0)',
                      transition: `transform 780ms ${RULE_EASE} 220ms`,
                    }
              }
              className="absolute inset-x-0 top-0 h-px origin-left bg-border-strong/80 will-change-transform"
            />

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 lg:gap-12">
              <p
                style={fadeStyle(300)}
                className="max-w-md text-base sm:text-lg leading-[1.6] text-foreground-muted text-pretty"
              >
                Forecast next 90-day customer revenue with returns included, checked honestly
                against past orders.
              </p>

              <div
                style={fadeStyle(380)}
                className="flex flex-wrap items-center gap-6 sm:gap-8 lg:justify-end"
              >
                <button
                  type="button"
                  data-cursor-label="Scroll"
                  onClick={() => scrollTo('#sandbox', { offset: -24 })}
                  className="group relative inline-flex h-11 items-center gap-2 text-sm text-foreground-muted transition-colors duration-200 hover-fine:hover:text-foreground cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                >
                  <span className="relative">
                    Try Live Sandbox
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-1 inset-x-0 h-px origin-left scale-x-0 bg-accent transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:scale-x-100"
                    />
                  </span>
                  <ArrowDown
                    className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-y-0.5"
                    aria-hidden="true"
                  />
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
