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
  const sculptureRef = useRef<HTMLDivElement>(null)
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
    const sculptureEl = sculptureRef.current
    const baselineEl = baselineRef.current
    const allTargets = [headlineEl, supportEl, ...actionButtons, sculptureEl, baselineEl].filter(
      Boolean,
    )

    if (prefersReducedMotion()) {
      gsap.set(allTargets, { opacity: 1, y: 0, scale: 1, clearProps: 'all' })
      hasAnimatedRef.current = true
      return
    }

    if (!isRevealed) {
      // Position Stage 3 elements in silent pre-reveal posture behind expanding loader aperture
      if (headlineEl) {
        gsap.set(headlineEl, {
          opacity: 0,
          y: 26,
          clipPath: 'inset(0% 0% 100% 0%)',
        })
      }
      if (cursiveEl) gsap.set(cursiveEl, { opacity: 0.6, y: 6 })
      if (supportEl) gsap.set(supportEl, { opacity: 0, y: 14 })
      if (actionButtons.length) gsap.set(actionButtons, { opacity: 0, y: 10 })
      if (sculptureEl) gsap.set(sculptureEl, { opacity: 0, y: 24, scale: 0.965 })
      if (baselineEl) gsap.set(baselineEl, { opacity: 0, y: 8 })
      return
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          gsap.set(allTargets, { clearProps: 'transform,opacity,clipPath' })
        },
      })

      // Stage 3 Progressive Hero Sequence synchronized with loader aperture expansion:
      // Headline unclip -> Supporting copy -> Staggered CTAs -> 3D Value Stage -> Scroll baseline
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
          0.02,
        )
      }
      if (supportEl) {
        tl.to(supportEl, { opacity: 1, y: 0, duration: 0.56 }, 0.14)
      }
      if (actionButtons.length) {
        tl.to(actionButtons, { opacity: 1, y: 0, duration: 0.46, stagger: 0.08 }, 0.22)
      }
      if (sculptureEl) {
        tl.to(
          sculptureEl,
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.82,
            ease: 'power3.out',
          },
          0.16,
        )
      }
      if (baselineEl) {
        tl.to(baselineEl, { opacity: 1, y: 0, duration: 0.44 }, 0.38)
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
      className="relative min-h-[100svh] flex flex-col justify-between pt-20 sm:pt-24 pb-6 sm:pb-8 bg-background"
    >
      <div className="mx-auto w-full max-w-[1440px] flex-1 flex flex-col justify-between gap-6 sm:gap-8 px-4 sm:px-8 lg:px-12">
        {/* Asymmetric Swiss Editorial Composition */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pt-3 sm:pt-5">
          <div className="lg:col-span-7">
            <h1
              ref={headlineRef}
              className="text-[clamp(2.35rem,5.1vw,4.7rem)] font-medium tracking-[-0.042em] leading-[0.98] text-foreground will-change-transform"
            >
              Know the value of every customer.
            </h1>
          </div>

          <div className="lg:col-span-5 space-y-5 lg:pb-1">
            <p
              ref={supportRef}
              className="text-sm sm:text-base lg:text-[1.05rem] leading-[1.6] text-foreground-muted max-w-md will-change-transform"
            >
              Understand customer lifetime value, uncover retention risks, and turn customer data
              into better decisions.
            </p>

            <div ref={actionsRef} className="flex flex-wrap items-center gap-3">
              <Link
                to={appTarget}
                onPointerEnter={prefetchAppEntry}
                onFocus={prefetchAppEntry}
                className="group inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-xs sm:text-sm font-medium text-background transition-all duration-200 hover:bg-accent hover:text-accent-foreground active:scale-[0.98]"
              >
                <span>Explore Valora</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <button
                type="button"
                onClick={() => scrollTo('#platform', { offset: -64 })}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-xs sm:text-sm font-medium text-foreground transition-colors duration-200 hover:border-foreground/50 hover:bg-surface-elevated cursor-pointer"
              >
                <span>View the platform</span>
              </button>
            </div>
          </div>
        </div>

        {/* Sculpted Interactive Customer Value Monolith Frame */}
        <div
          ref={sculptureRef}
          className="relative flex-1 min-h-[260px] sm:min-h-[320px] lg:min-h-[360px] max-h-[520px] w-full overflow-hidden rounded-[18px] sm:rounded-[24px] border border-border/80 shadow-xl will-change-transform"
        >
          <HeroSculptureCanvas />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-muted">
              Interactive Value Field
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-muted hidden sm:inline">
              Move pointer to inspect cohort depth
            </span>
          </div>
        </div>
      </div>

        {/* Architectural Crosshair Scroll Baseline */}
        <div
          ref={baselineRef}
          className="flex items-center justify-between text-foreground-subtle pt-1"
        >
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
