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
import { cn } from '@/lib/utils'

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
  const headlineIntroRef = useRef<HTMLSpanElement>(null)
  const rotatingWrapRef = useRef<HTMLSpanElement>(null)
  const supportRef = useRef<HTMLParagraphElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const scrollCueRef = useRef<HTMLDivElement>(null)
  const primaryCtaRef = useRef<HTMLAnchorElement>(null)
  const visualLayerRef = useRef<HTMLDivElement>(null)

  const hasAnimatedRef = useRef(false)
  const startedRevealedRef = useRef(isRevealed)
  const [isHeroCovered, setIsHeroCovered] = useState(false)
  const [hasScrolledPastTop, setHasScrolledPastTop] = useState(false)

  const { scrollTo } = useSmoothScroll()
  const gsap = useDesktopGsap()
  const { user } = useAuth()
  const { resolvedTheme } = useTheme()
  const reducedMotion = prefersReducedMotion()
  const isDark = resolvedTheme === 'dark'

  useLayoutEffect(() => {
    if (!containerRef.current || !gsap) return

    const introEl = headlineIntroRef.current
    const rotateEl = rotatingWrapRef.current
    const supportEl = supportRef.current
    const actionButtons = actionsRef.current ? Array.from(actionsRef.current.children) : []
    const cueEl = scrollCueRef.current
    const visualEl = visualLayerRef.current
    const contentEl = contentLayerRef.current
    const allTargets = [
      introEl,
      rotateEl,
      supportEl,
      ...actionButtons,
      cueEl,
      visualEl,
      contentEl,
    ].filter(Boolean)

    if (prefersReducedMotion()) {
      gsap.set(allTargets, { opacity: 1, y: 0, scale: 1, clearProps: 'all' })
      hasAnimatedRef.current = true
      return
    }

    // Keep headline text & CTAs paint-ready (opacity: 1) behind the veil for fast LCP;
    // gently settle transforms as the curtain opens.
    if (startedRevealedRef.current) {
      // These elements already have their final styles on direct entry.
      hasAnimatedRef.current = true
    } else if (!isRevealed) {
      if (rotateEl) gsap.set(rotateEl, { y: 12 })
      if (supportEl) gsap.set(supportEl, { y: 10 })
      if (actionButtons.length) gsap.set(actionButtons, { y: 10 })
      if (cueEl) gsap.set(cueEl, { opacity: 0, y: 8 })
      return
    }

    const ctx = gsap.context(() => {
      if (!hasAnimatedRef.current) {
        hasAnimatedRef.current = true
        const tl = gsap.timeline({
          defaults: { ease: 'vyoraExpo' },
          onComplete: () => {
            gsap.set(allTargets, { clearProps: 'transform,opacity' })
          },
        })

        if (introEl && startedRevealedRef.current) {
          gsap.set(introEl, { opacity: 1 })
        }

        if (introEl && !startedRevealedRef.current) {
          tl.fromTo(introEl, { y: 14 }, { y: 0, duration: 0.62 }, 0)
        }

        if (rotateEl) {
          tl.to(rotateEl, { y: 0, duration: 0.56 }, 0.08)
        }
        if (supportEl) {
          tl.to(supportEl, { y: 0, duration: 0.5 }, 0.14)
        }
        if (actionButtons.length) {
          tl.to(actionButtons, { y: 0, duration: 0.44, stagger: 0.06 }, 0.2)
        }
        if (cueEl) {
          tl.to(cueEl, { opacity: 1, y: 0, duration: 0.4 }, 0.28)
        }
      }

      // Synchronized dual-layer scroll depth recess as #why-vyora unfolds over Hero
      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        if (contentEl) {
          gsap.to(contentEl, {
            y: -60,
            scale: 0.94,
            opacity: 0.14,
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
            y: -26,
            scale: 1.07,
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
    let pastTop = false

    const syncTopState = () => {
      rafId = 0
      const nextPastTop = window.scrollY > 48
      if (nextPastTop !== pastTop) {
        pastTop = nextPastTop
        setHasScrolledPastTop(nextPastTop)
      }
      const nextSection = document.getElementById('why-vyora')
      if (nextSection) {
        // Keep the sticky WebGL canvas paused through Acts 1-4 and the footer once covered.
        const nextCovered = nextSection.getBoundingClientRect().top <= 4
        if (nextCovered !== heroCovered) {
          heroCovered = nextCovered
          setIsHeroCovered(nextCovered)
        }
      }
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncTopState)
      }
    }

    syncTopState()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  useEffect(() => {
    const cta = primaryCtaRef.current
    if (!gsap || !cta || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(cta, 'x', { duration: 0.34, ease: 'power3.out' })
    const yTo = gsap.quickTo(cta, 'y', { duration: 0.34, ease: 'power3.out' })
    let centerX = 0
    let centerY = 0

    const cacheRect = () => {
      const rect = cta.getBoundingClientRect()
      centerX = rect.left + rect.width / 2
      centerY = rect.top + rect.height / 2
    }

    const onMove = (e: MouseEvent) => {
      if (!centerX && !centerY) cacheRect()
      xTo((e.clientX - centerX) * 0.16)
      yTo((e.clientY - centerY) * 0.2)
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
      className="relative md:sticky md:top-0 z-0 min-h-svh flex flex-col justify-center bg-background overflow-hidden pt-20 pb-14"
    >
      {/* Full-Viewport Interactive DotGrid Backdrop */}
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
          opacity={isDark ? 0.68 : 0.64}
          dpr={1.5}
          intro={!reducedMotion}
          paused={!isRevealed || isHeroCovered}
          onReady={onFieldReady}
        />
      </div>

      {/* Centered Focal Composition */}
      <div ref={contentLayerRef} className="relative z-10 w-full will-change-transform">
        <div className="mx-auto w-full max-w-5xl px-5 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.16em] text-foreground-subtle">
              Next 90-Day Sales Forecast · Returns Included · Tested on Past Data
            </p>
            <h1 className="font-display text-[clamp(2.85rem,7.4vw,6.35rem)] font-semibold tracking-[-0.045em] leading-[1.01] text-foreground">
              <span className="sr-only">
                Know the value of every customer, repeat buyers, future orders, and every cohort.
              </span>
              <span ref={headlineIntroRef} className="block text-balance" aria-hidden="true">
                Know the value of
              </span>
              <span
                ref={rotatingWrapRef}
                className="mt-1 flex min-h-[1.22em] w-full items-center justify-center overflow-hidden"
                aria-hidden="true"
              >
                <RotatingText
                  texts={HERO_ROTATING_TEXTS}
                  effect="slide"
                  direction="up"
                  splitBy="words"
                  staggerFrom="first"
                  staggerDuration={0.045}
                  splitLevelClassName="overflow-hidden py-1 -my-1"
                  mainClassName="w-full justify-center font-display font-semibold tracking-[-0.04em] text-accent"
                  rotationInterval={2800}
                  pauseOnHover
                  auto={!reducedMotion && !isHeroCovered}
                />
              </span>
            </h1>

            <p
              ref={supportRef}
              className="mt-6 sm:mt-7 max-w-xl text-base sm:text-lg lg:text-[1.15rem] leading-[1.65] text-foreground-muted text-pretty will-change-transform"
            >
              Understand customer spend expectations, uncover retention risks, and turn order
              history into confident priorities.
            </p>

            <div
              ref={actionsRef}
              className="mt-9 sm:mt-11 flex flex-wrap items-center justify-center gap-3.5"
            >
              <Link
                ref={primaryCtaRef}
                to={appTarget}
                onPointerEnter={prefetchAppEntry}
                onFocus={prefetchAppEntry}
                className="group inline-flex h-12 sm:h-13 items-center gap-2.5 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground shadow-sm transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.97] outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>{user ? 'Open Workspace' : 'Try Vyora'}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <button
                type="button"
                onClick={() => scrollTo('#sandbox', { offset: -36 })}
                className="group inline-flex h-12 sm:h-13 items-center gap-2 rounded-full border border-border-strong bg-surface/90 px-6 text-sm font-medium text-foreground transition-[transform,background-color,border-color,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:border-accent/60 hover-fine:hover:bg-surface-hover active:scale-[0.97] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>Try Live Sandbox</span>
                <ArrowDown
                  className="h-3.5 w-3.5 text-foreground-muted transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-y-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quiet Scroll Guidance Anchor */}
      <div
        ref={scrollCueRef}
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-7 z-10 flex justify-center transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
          hasScrolledPastTop ? 'opacity-0 translate-y-2' : 'opacity-100 translate-y-0',
        )}
      >
        <button
          type="button"
          onClick={() => scrollTo('#why-vyora', { offset: -12 })}
          aria-label="Scroll to Why Vyora"
          tabIndex={hasScrolledPastTop ? -1 : undefined}
          className={cn(
            'group inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-foreground-subtle transition-colors hover:text-foreground cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
            hasScrolledPastTop ? 'pointer-events-none' : 'pointer-events-auto',
          )}
        >
          <span>Scroll</span>
          <ArrowDown
            className="h-3 w-3 transition-transform duration-300 group-hover:translate-y-0.5"
            aria-hidden="true"
          />
        </button>
      </div>
    </section>
  )
}

export default LandingHero
