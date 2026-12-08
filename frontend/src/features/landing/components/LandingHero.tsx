import { useRef, useLayoutEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { prefersReducedMotion } from '@/lib/motion/device'
import { prefetchRoute } from '@/lib/router/prefetch'
import { useAuth } from '@/context/AuthContext'
import { HeroSculptureCanvas } from './HeroSculptureCanvas'

export interface LandingHeroProps {
  isRevealed?: boolean
}

export function LandingHero({ isRevealed = true }: LandingHeroProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const contentLayerRef = useRef<HTMLDivElement>(null)
  const headlineRef = useRef<HTMLHeadingElement>(null)
  const cursiveWordRef = useRef<HTMLSpanElement>(null)
  const supportRef = useRef<HTMLParagraphElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const visualLayerRef = useRef<HTMLDivElement>(null)
  const baselineRef = useRef<HTMLDivElement>(null)

  const hasAnimatedRef = useRef(false)
  const startedRevealedRef = useRef(isRevealed)

  const { scrollTo } = useSmoothScroll()
  const { user } = useAuth()

  useLayoutEffect(() => {
    if (!containerRef.current) return

    const headlineEl = headlineRef.current
    const cursiveEl = cursiveWordRef.current
    const supportEl = supportRef.current
    const actionButtons = actionsRef.current ? Array.from(actionsRef.current.children) : []
    const visualEl = visualLayerRef.current
    const contentEl = contentLayerRef.current
    const baselineEl = baselineRef.current
    const allTargets = [
      headlineEl,
      cursiveEl,
      supportEl,
      ...actionButtons,
      visualEl,
      contentEl,
      baselineEl,
    ].filter(Boolean)

    if (prefersReducedMotion()) {
      gsap.set(allTargets, { opacity: 1, y: 0, scale: 1, clearProps: 'all' })
      hasAnimatedRef.current = true
      return
    }

    if (startedRevealedRef.current) {
      gsap.set(allTargets, { opacity: 1, y: 0, scale: 1, clearProps: 'all' })
      hasAnimatedRef.current = true
    } else if (!isRevealed) {
      if (headlineEl) {
        gsap.set(headlineEl, {
          opacity: 0,
          y: 28,
          clipPath: 'inset(0% 0% 100% 0%)',
        })
      }
      if (cursiveEl) gsap.set(cursiveEl, { opacity: 0.6, y: 6 })
      if (supportEl) gsap.set(supportEl, { opacity: 0, y: 14 })
      if (actionButtons.length) gsap.set(actionButtons, { opacity: 0, y: 10 })
      if (visualEl) gsap.set(visualEl, { opacity: 0, scale: 0.96 })
      if (baselineEl) gsap.set(baselineEl, { opacity: 0, y: 8 })
      return
    }

    const ctx = gsap.context(() => {
      if (!hasAnimatedRef.current) {
        hasAnimatedRef.current = true
        const tl = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            gsap.set(allTargets, { clearProps: 'transform,opacity,clipPath' })
          },
        })

        if (visualEl) {
          tl.to(visualEl, { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out' }, 0)
        }
        if (headlineEl) {
          tl.to(
            headlineEl,
            {
              opacity: 1,
              y: 0,
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 0.72,
              ease: 'power4.out',
            },
            0.04,
          )
        }
        if (cursiveEl) {
          tl.to(cursiveEl, { opacity: 1, y: 0, duration: 0.52, ease: 'power3.out' }, 0.14)
        }
        if (supportEl) {
          tl.to(supportEl, { opacity: 1, y: 0, duration: 0.56 }, 0.16)
        }
        if (actionButtons.length) {
          tl.to(actionButtons, { opacity: 1, y: 0, duration: 0.46, stagger: 0.08 }, 0.24)
        }
        if (baselineEl) {
          tl.to(baselineEl, { opacity: 1, y: 0, duration: 0.42 }, 0.36)
        }
      }

      // Desktop-only subtle scroll-driven parallax separating sculpture field from typography
      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        if (visualEl) {
          gsap.to(visualEl, {
            yPercent: 9,
            scale: 1.03,
            ease: 'none',
            scrollTrigger: {
              trigger: containerRef.current,
              start: 'top top',
              end: 'bottom top',
              scrub: true,
            },
          })
        }
        if (contentEl) {
          gsap.to(contentEl, {
            y: -26,
            opacity: 0.85,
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

  const appTarget = user ? '/app' : '/login'

  const prefetchAppEntry = () => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute('overview')
    } else {
      prefetchRoute('login')
    }
  }

  return (
    <section
      id="hero-stage"
      ref={containerRef}
      aria-label="Customer lifetime value overview"
      className="relative min-h-[100svh] flex flex-col justify-between pt-24 sm:pt-28 pb-6 sm:pb-8 bg-background overflow-hidden"
    >
      {/* Full-Viewport Borderless Sculptural Value Canvas */}
      <div
        ref={visualLayerRef}
        className="pointer-events-none absolute inset-0 z-0 will-change-transform"
        aria-hidden="true"
      >
        <HeroSculptureCanvas />

        {/* Asymmetric editorial contrast veil protecting left-side typography cleanly */}
        <div className="absolute inset-0 bg-gradient-to-b from-background/88 via-background/55 to-background/80 lg:bg-gradient-to-r lg:from-background/95 lg:via-background/68 lg:to-transparent lg:w-[62%]" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-background to-transparent" />
      </div>

      {/* Main Editorial Negative-Space Grid */}
      <div ref={contentLayerRef} className="relative z-10 flex-1 flex items-center">
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12 py-8 sm:py-12">
          <div className="max-w-2xl xl:max-w-3xl space-y-6 sm:space-y-8">
            <h1
              ref={headlineRef}
              className="text-[clamp(2.75rem,6vw,5.4rem)] font-medium tracking-[-0.044em] leading-[1.03] text-foreground will-change-transform"
            >
              Know the value of{' '}
              <span
                ref={cursiveWordRef}
                className="font-[family-name:var(--font-cursive)] font-normal tracking-[0.01em] text-[1.18em] leading-[0.86] px-[0.04em] inline-block text-accent will-change-transform"
              >
                every
              </span>{' '}
              customer.
            </h1>

            <p
              ref={supportRef}
              className="max-w-lg text-base sm:text-lg lg:text-[1.125rem] leading-[1.6] text-foreground-muted will-change-transform"
            >
              Understand customer lifetime value, uncover retention risks, and turn customer data
              into better decisions.
            </p>

            <div ref={actionsRef} className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={appTarget}
                onPointerEnter={prefetchAppEntry}
                onFocus={prefetchAppEntry}
                className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-all duration-200 hover:bg-accent hover:text-accent-foreground active:scale-[0.98]"
              >
                <span>Explore Valora</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <button
                type="button"
                onClick={() => scrollTo('#platform', { offset: -64 })}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-border-strong bg-background/70 backdrop-blur-sm px-5 text-sm font-medium text-foreground transition-colors duration-200 hover:border-foreground/50 hover:bg-surface cursor-pointer"
              >
                <span>View the platform</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Architectural Crosshair Baseline */}
      <div
        ref={baselineRef}
        className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12"
      >
        <div className="flex items-center justify-between border-t border-border/50 pt-5 text-foreground-subtle">
          <Plus className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
          <Plus className="h-3.5 w-3.5 shrink-0 opacity-60 hidden sm:block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => scrollTo('#problem', { offset: -64 })}
            className="font-mono text-[10px] uppercase tracking-[0.24em] text-foreground-muted hover:text-foreground transition-colors cursor-pointer py-1 px-2"
          >
            Scroll to explore
          </button>
          <Plus className="h-3.5 w-3.5 shrink-0 opacity-60 hidden sm:block" aria-hidden="true" />
          <Plus className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}

export default LandingHero
