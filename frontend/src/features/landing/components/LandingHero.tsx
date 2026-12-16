import { useRef, useLayoutEffect, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { prefetchRoute } from '@/lib/router/prefetch'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/hooks/useTheme'
import { DotGrid } from '@/components/ui/DotGrid'
import { RotatingText } from '@/components/ui/RotatingText'

export interface LandingHeroProps {
  isRevealed?: boolean
}

const HERO_ROTATING_TEXTS = [
  'every customer.',
  'repeat buyers.',
  'future orders.',
  'every cohort.',
] as const

export function LandingHero({ isRevealed = true }: LandingHeroProps) {
  const containerRef = useRef<HTMLElement>(null)
  const contentLayerRef = useRef<HTMLDivElement>(null)
  const headlineRef = useRef<HTMLHeadingElement>(null)
  const supportRef = useRef<HTMLParagraphElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const primaryCtaRef = useRef<HTMLAnchorElement>(null)
  const visualLayerRef = useRef<HTMLDivElement>(null)

  const hasAnimatedRef = useRef(false)
  const startedRevealedRef = useRef(isRevealed)
  const [isHeroCovered, setIsHeroCovered] = useState(false)

  const { scrollTo } = useSmoothScroll()
  const { user } = useAuth()
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'
  const reducedMotion = prefersReducedMotion()

  useLayoutEffect(() => {
    if (!containerRef.current) return

    const headlineEl = headlineRef.current
    const supportEl = supportRef.current
    const actionButtons = actionsRef.current ? Array.from(actionsRef.current.children) : []
    const visualEl = visualLayerRef.current
    const contentEl = contentLayerRef.current
    const allTargets = [headlineEl, supportEl, ...actionButtons, visualEl, contentEl].filter(
      Boolean,
    )

    if (prefersReducedMotion()) {
      gsap.set(allTargets, { opacity: 1, y: 0, scale: 1, clearProps: 'all' })
      hasAnimatedRef.current = true
      return
    }

    if (startedRevealedRef.current) {
      gsap.set(allTargets, { opacity: 1, y: 0, scale: 1, clearProps: 'all' })
      hasAnimatedRef.current = true
    } else if (!isRevealed) {
      if (headlineEl) gsap.set(headlineEl, { opacity: 0, y: 24 })
      if (supportEl) gsap.set(supportEl, { opacity: 0, y: 14 })
      if (actionButtons.length) gsap.set(actionButtons, { opacity: 0, y: 10 })
      if (visualEl) gsap.set(visualEl, { opacity: 0 })
      return
    }

    const ctx = gsap.context(() => {
      if (!hasAnimatedRef.current) {
        hasAnimatedRef.current = true
        const tl = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            gsap.set(allTargets, { clearProps: 'transform,opacity' })
          },
        })

        if (visualEl) {
          tl.to(visualEl, { opacity: 1, duration: 0.72, ease: 'power2.out' }, 0)
        }
        if (headlineEl) {
          tl.to(
            headlineEl,
            {
              opacity: 1,
              y: 0,
              duration: 0.74,
              ease: 'power4.out',
            },
            0.04,
          )
        }
        if (supportEl) {
          tl.to(supportEl, { opacity: 1, y: 0, duration: 0.56 }, 0.14)
        }
        if (actionButtons.length) {
          tl.to(actionButtons, { opacity: 1, y: 0, duration: 0.48, stagger: 0.08 }, 0.22)
        }
      }

      // Gentle sticky recess as the contrasting rounded panel rises over hero on desktop
      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        if (contentEl) {
          gsap.to(contentEl, {
            y: -36,
            scale: 0.97,
            opacity: 0.45,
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

    return () => ctx.revert()
  }, [isRevealed])

  // Pause WebGL2 DotGrid once #problem covers the sticky hero stage
  useEffect(() => {
    const checkCoverage = () => {
      const problemSection = document.getElementById('problem')
      if (!problemSection) return
      const rect = problemSection.getBoundingClientRect()
      setIsHeroCovered(rect.top <= 4)
    }

    let rafId = 0
    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0
          checkCoverage()
        })
      }
    }

    checkCoverage()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // Tactile magnetic cursor pull on primary CTA (desktop non-reduced-motion only)
  useEffect(() => {
    const cta = primaryCtaRef.current
    if (!cta || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(cta, 'x', { duration: 0.35, ease: 'power3.out' })
    const yTo = gsap.quickTo(cta, 'y', { duration: 0.35, ease: 'power3.out' })

    const onMove = (e: MouseEvent) => {
      const rect = cta.getBoundingClientRect()
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22
      xTo(dx)
      yTo(dy)
    }
    const onLeave = () => {
      xTo(0)
      yTo(0)
    }

    cta.addEventListener('mousemove', onMove)
    cta.addEventListener('mouseleave', onLeave)
    return () => {
      cta.removeEventListener('mousemove', onMove)
      cta.removeEventListener('mouseleave', onLeave)
    }
  }, [])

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
      className="relative md:sticky md:top-0 z-0 min-h-[100svh] flex flex-col justify-center bg-background overflow-hidden pt-20 pb-14"
    >
      {/* Full-Viewport Interactive DotGrid Backdrop */}
      <div
        ref={visualLayerRef}
        className="pointer-events-none absolute inset-0 z-0"
        aria-hidden="true"
      >
        <DotGrid
          baseColor={isDark ? '#2b3140' : '#cbd3e1'}
          activeColor={isDark ? '#a4b7ff' : '#4460d6'}
          dotSize={4}
          gap={22}
          proximity={160}
          strength={1}
          bounce={0.6}
          tension={0.4}
          returnDuration={0.8}
          shockRadius={340}
          shockStrength={6}
          swell={0.9}
          stretch={0.5}
          glow={0.6}
          fade={0.28}
          opacity={isDark ? 0.72 : 0.68}
          intro={!reducedMotion}
          paused={!isRevealed || isHeroCovered}
        />

        {/* Quiet central reading contrast wash preserving DotGrid visibility around edges */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 56% 44% at 50% 48%, color-mix(in srgb, var(--background) 88%, transparent) 0%, color-mix(in srgb, var(--background) 45%, transparent) 50%, transparent 100%)',
          }}
        />
      </div>

      {/* Centered Editorial Focal Composition */}
      <div ref={contentLayerRef} className="relative z-10 w-full">
        <div className="mx-auto w-full max-w-5xl px-5 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
            <h1
              ref={headlineRef}
              className="font-display text-[clamp(2.85rem,7.4vw,6.35rem)] font-semibold tracking-[-0.045em] leading-[1.01] text-foreground will-change-transform"
            >
              <span className="sr-only">
                Know the value of every customer, repeat buyers, future orders, and every cohort.
              </span>
              <span className="block text-balance" aria-hidden="true">
                Know the value of
              </span>
              <span
                className="mt-1 flex min-h-[1.22em] items-center justify-center"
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
                  mainClassName="justify-center font-display font-semibold tracking-[-0.04em] text-accent"
                  rotationInterval={2800}
                  pauseOnHover
                  auto={!reducedMotion}
                />
              </span>
            </h1>

            <p
              ref={supportRef}
              className="mt-6 sm:mt-7 max-w-xl text-base sm:text-lg lg:text-[1.15rem] leading-[1.65] text-foreground-muted text-pretty will-change-transform"
            >
              Understand 90-day customer spend expectations, uncover retention risks, and turn order
              history into confident priorities.
            </p>

            <div
              ref={actionsRef}
              className="mt-9 sm:mt-11 flex flex-wrap items-center justify-center gap-3.5"
            >
              <Link
                ref={primaryCtaRef}
                to={appTarget}
                viewTransition
                onPointerEnter={prefetchAppEntry}
                onFocus={prefetchAppEntry}
                className="group inline-flex h-12 sm:h-13 items-center gap-3 rounded-full bg-foreground pl-6 pr-2.5 text-sm font-medium text-background shadow-sm transition-colors duration-200 hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>Explore Vyora</span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform duration-200 hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:bg-background hover-fine:group-hover:text-foreground"
                >
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>

              <button
                type="button"
                onClick={() => scrollTo('#problem', { offset: -64 })}
                className="inline-flex h-12 sm:h-13 items-center gap-2 rounded-full border border-border-strong bg-surface px-6 text-sm font-medium text-foreground transition-colors duration-200 hover-fine:hover:border-foreground/40 hover-fine:hover:bg-surface-hover active:scale-[0.98] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span>See how it works</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingHero
