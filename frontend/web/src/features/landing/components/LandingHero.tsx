import { useRef, useLayoutEffect, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight } from 'lucide-react'
import { useDesktopGsap } from '../useDesktopGsap'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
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

export function LandingHero({ isRevealed = true, onFieldReady }: LandingHeroProps) {
  const containerRef = useRef<HTMLElement>(null)
  const contentLayerRef = useRef<HTMLDivElement>(null)
  const lineOneRef = useRef<HTMLSpanElement>(null)
  const lineTwoRef = useRef<HTMLSpanElement>(null)
  const railLineRef = useRef<HTMLSpanElement>(null)
  const supportRef = useRef<HTMLParagraphElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const primaryCtaRef = useRef<HTMLAnchorElement>(null)
  const visualLayerRef = useRef<HTMLDivElement>(null)

  const hasAnimatedRef = useRef(false)
  const startedRevealedRef = useRef(isRevealed)
  const [isHeroCovered, setIsHeroCovered] = useState(false)

  const { scrollTo } = useSmoothScroll()
  const gsap = useDesktopGsap()
  const { user } = useAuth()
  const { resolvedTheme } = useTheme()
  const reducedMotion = prefersReducedMotion()
  const isDark = resolvedTheme === 'dark'

  useLayoutEffect(() => {
    if (!containerRef.current || !gsap) return

    const lineOneEl = lineOneRef.current
    const lineTwoEl = lineTwoRef.current
    const railEl = railLineRef.current
    const supportEl = supportRef.current
    const actionItems = actionsRef.current ? Array.from(actionsRef.current.children) : []
    const visualEl = visualLayerRef.current
    const contentEl = contentLayerRef.current
    const allTargets = [
      lineOneEl,
      lineTwoEl,
      railEl,
      supportEl,
      ...actionItems,
      visualEl,
      contentEl,
    ].filter(Boolean)

    if (prefersReducedMotion()) {
      gsap.set(allTargets, {
        opacity: 1,
        y: 0,
        yPercent: 0,
        scaleX: 1,
        scale: 1,
        clearProps: 'all',
      })
      if (containerRef.current) {
        gsap.set(containerRef.current, { clearProps: 'clipPath,transform' })
      }
      hasAnimatedRef.current = true
      return
    }

    if (startedRevealedRef.current) {
      hasAnimatedRef.current = true
    } else if (!isRevealed) {
      // Hold hero clipped to a sleek small centered gallery frame behind the preloader
      gsap.set(containerRef.current, {
        clipPath: 'inset(26% 24% 26% 24% round 20px)',
        scale: 0.94,
        transformOrigin: 'center center',
      })
      if (lineOneEl) gsap.set(lineOneEl, { yPercent: 108 })
      if (lineTwoEl) gsap.set(lineTwoEl, { yPercent: 108 })
      if (railEl) gsap.set(railEl, { scaleX: 0, transformOrigin: 'left center' })
      if (supportEl) gsap.set(supportEl, { opacity: 0, y: 16 })
      if (actionItems.length) gsap.set(actionItems, { opacity: 0, y: 16 })
      return
    }

    const ctx = gsap.context(() => {
      if (!hasAnimatedRef.current) {
        hasAnimatedRef.current = true
        const tl = gsap.timeline({
          onComplete: () => {
            gsap.set(allTargets, { clearProps: 'transform,opacity' })
            if (containerRef.current) {
              gsap.set(containerRef.current, { clearProps: 'clipPath,transform' })
            }
          },
        })

        // 1. Expand small gallery frame smoothly into the full viewport
        if (!startedRevealedRef.current && containerRef.current) {
          tl.to(
            containerRef.current,
            {
              clipPath: 'inset(0% 0% 0% 0% round 0px)',
              scale: 1,
              duration: 0.92,
              ease: 'power4.inOut',
            },
            0,
          )
        }

        // 2. Masked baseline headline rise right as the frame finishes opening
        if (lineOneEl && !startedRevealedRef.current) {
          tl.to(lineOneEl, { yPercent: 0, duration: 0.85, ease: 'power4.out' }, 0.36)
        }
        if (lineTwoEl && !startedRevealedRef.current) {
          tl.to(lineTwoEl, { yPercent: 0, duration: 0.85, ease: 'power4.out' }, 0.45)
        }

        // 3. Draw bottom architectural hairline across viewport
        if (railEl && !startedRevealedRef.current) {
          tl.to(railEl, { scaleX: 1, duration: 0.78, ease: 'power3.inOut' }, 0.52)
        }

        // 4. Gently settle supporting sentence and actions across the bottom rail
        if (supportEl && !startedRevealedRef.current) {
          tl.to(supportEl, { opacity: 1, y: 0, duration: 0.62, ease: 'power3.out' }, 0.6)
        }
        if (actionItems.length && !startedRevealedRef.current) {
          tl.to(
            actionItems,
            { opacity: 1, y: 0, duration: 0.58, stagger: 0.08, ease: 'power3.out' },
            0.66,
          )
        }
      }

      // Subtle, weighted parallax drift without shrinking or ghosting out the hero
      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        if (contentEl) {
          gsap.to(contentEl, {
            y: -44,
            ease: 'none',
            scrollTrigger: {
              trigger: containerRef.current,
              start: 'top top',
              end: 'bottom top',
              scrub: true,
            },
          })
        }
        if (visualEl) {
          gsap.to(visualEl, {
            y: -18,
            ease: 'none',
            scrollTrigger: {
              trigger: containerRef.current,
              start: 'top top',
              end: 'bottom top',
              scrub: true,
            },
          })
        }
      })
    }, containerRef)

    return () => {
      ctx.revert()
    }
  }, [gsap, isRevealed])

  useEffect(() => {
    let rafId = 0
    let heroCovered = false

    const updateScrollState = () => {
      rafId = 0
      const covered = window.scrollY > window.innerHeight * 0.95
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
    const cta = primaryCtaRef.current
    if (!cta || !gsap || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(cta, 'x', { duration: 0.35, ease: 'power3.out' })
    const yTo = gsap.quickTo(cta, 'y', { duration: 0.35, ease: 'power3.out' })
    let centerX = 0
    let centerY = 0

    const cacheRect = () => {
      const rect = cta.getBoundingClientRect()
      centerX = rect.left + rect.width / 2
      centerY = rect.top + rect.height / 2
    }

    const onMove = (e: MouseEvent) => {
      if (!centerX && !centerY) cacheRect()
      xTo((e.clientX - centerX) * 0.14)
      yTo((e.clientY - centerY) * 0.18)
    }
    const invalidateRect = () => {
      centerX = 0
      centerY = 0
    }
    const onLeave = () => {
      invalidateRect()
      xTo(0)
      yTo(0)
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
  }, [gsap])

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

  return (
    <section
      id="hero-stage"
      ref={containerRef}
      aria-label="Customer lifetime value overview"
      className="relative md:sticky md:top-0 z-0 min-h-svh flex flex-col bg-background overflow-hidden pt-28 sm:pt-36 pb-10 sm:pb-14"
    >
      {/* Subtle Full-Viewport Interactive DotGrid Backdrop */}
      <div
        ref={visualLayerRef}
        className="pointer-events-none absolute inset-0 z-0 will-change-transform"
        aria-hidden="true"
      >
        <DotGrid
          baseColor={isDark ? '#4a4a55' : '#b6b5ae'}
          activeColor={isDark ? '#a4b7ff' : '#3350c4'}
          dotSize={3.5}
          gap={24}
          proximity={160}
          strength={0.95}
          bounce={0.6}
          tension={0.4}
          returnDuration={0.8}
          shockRadius={320}
          shockStrength={5.5}
          swell={0.85}
          stretch={0.45}
          glow={isDark ? 0.45 : 0.35}
          fade={0.25}
          opacity={isDark ? 0.56 : 0.52}
          dpr={1.5}
          intro={!reducedMotion}
          paused={!isRevealed || isHeroCovered}
          onReady={onFieldReady}
        />
      </div>

      {/* Editorial Asymmetric Spread — Strict 3-size type scale: Display / Lead / Control */}
      <div
        ref={contentLayerRef}
        className="relative z-10 flex flex-1 flex-col justify-between mx-auto w-full max-w-350 px-6 sm:px-10 lg:px-14 will-change-transform"
      >
        {/* Top-Left Expansive Headline with Baseline Clip Reveal */}
        <div className="my-auto py-10 sm:py-16">
          <h1 className="font-display text-[clamp(2.9rem,7.1vw,6.5rem)] leading-[0.98] tracking-[-0.045em] text-foreground max-w-5xl">
            <span className="sr-only">
              Know the value of every customer, repeat buyers, future orders, and every cohort.
            </span>
            <span className="block overflow-hidden pb-[0.06em]" aria-hidden="true">
              <span ref={lineOneRef} className="block will-change-transform">
                Know the value of
              </span>
            </span>
            <span className="block overflow-hidden pb-[0.08em]" aria-hidden="true">
              <span ref={lineTwoRef} className="block will-change-transform">
                <RotatingText
                  texts={HERO_ROTATING_TEXTS}
                  effect="slide"
                  direction="up"
                  splitBy="words"
                  staggerFrom="first"
                  staggerDuration={0.045}
                  splitLevelClassName="overflow-hidden py-1 -my-1"
                  mainClassName="w-full justify-start font-display tracking-[-0.045em] text-accent"
                  rotationInterval={2800}
                  pauseOnHover
                  auto={!reducedMotion && !isHeroCovered}
                />
              </span>
            </span>
          </h1>
        </div>

        {/* Bottom Architectural Rail: Copy Left / Actions Opposite Right */}
        <div className="relative pt-7 sm:pt-9">
          <span
            ref={railLineRef}
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-px origin-left bg-border-strong/75 will-change-transform"
          />

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-7 lg:gap-12">
            <p
              ref={supportRef}
              className="max-w-md text-base sm:text-lg leading-[1.6] text-foreground-muted text-pretty will-change-transform"
            >
              Forecast next 90-day customer revenue with returns included, checked honestly against
              past orders.
            </p>

            <div
              ref={actionsRef}
              className="flex flex-wrap items-center gap-6 lg:justify-end will-change-transform"
            >
              <button
                type="button"
                onClick={() => scrollTo('#sandbox', { offset: -36 })}
                className="group inline-flex h-11 items-center gap-2 text-sm text-foreground-muted transition-colors duration-200 hover-fine:hover:text-foreground cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
              >
                <span>Try Live Sandbox</span>
                <ArrowDown
                  className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-y-0.5"
                  aria-hidden="true"
                />
              </button>

              <Link
                ref={primaryCtaRef}
                to={appTarget}
                onPointerEnter={prefetchAppEntry}
                onFocus={prefetchAppEntry}
                className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.97] outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>{user ? 'Open Workspace' : 'Try Vyora'}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingHero
