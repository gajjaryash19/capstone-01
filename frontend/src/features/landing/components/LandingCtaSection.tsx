import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'

export function LandingCtaSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const actionWrapRef = useRef<HTMLDivElement>(null)
  const { user } = useAuth()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      if (headingRef.current) {
        revealClipHeading(headingRef.current, {
          duration: 0.78,
          scrollTrigger: {
            trigger: headingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      const targets = [metaRef.current, actionWrapRef.current].filter(Boolean)
      if (targets.length) {
        gsap.from(targets, {
          opacity: 0,
          y: 16,
          duration: 0.62,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            once: true,
          },
        })
      }
    },
    { scope: sectionRef },
  )

  const targetHref = user ? '/app' : '/login'

  const prefetchTarget = () => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute('overview')
    } else {
      prefetchRoute('login')
    }
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Enter the Valora platform"
      className="relative overflow-hidden bg-background pt-28 pb-24 sm:pt-36 sm:pb-32 lg:pt-44 lg:pb-36 border-t border-border/60"
    >
      {/* Subtle architectural transition mist from preceding Platform section */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-surface/40 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] top-1/2 -translate-y-1/2 h-[340px] w-[340px] rounded-full bg-accent/10 blur-[120px] opacity-60"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="space-y-10 sm:space-y-12">
          <div ref={metaRef} className="flex items-center justify-between gap-4">
            <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.24em] text-foreground-subtle">
              06 — FINAL CALL
            </span>
            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle">
              Live Analytical Workspace
            </span>
          </div>

          <h2
            ref={headingRef}
            className="max-w-5xl text-[clamp(2.5rem,5.8vw,5.25rem)] font-medium tracking-[-0.046em] leading-[0.96] text-foreground"
          >
            Understand Your Customers.
            <br />
            <span className="text-foreground-muted">Unlock Their Value.</span>
          </h2>

          <div
            ref={actionWrapRef}
            className="pt-2 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end"
          >
            <p className="lg:col-span-6 text-base sm:text-lg leading-[1.68] text-foreground-muted max-w-xl">
              Turn customer data into meaningful insights, smarter decisions, and long-term growth.
            </p>

            <div className="lg:col-span-6 flex lg:justify-end">
              <Link
                to={targetHref}
                onPointerEnter={prefetchTarget}
                onFocus={prefetchTarget}
                className="group relative inline-flex h-12 sm:h-13 items-center gap-3.5 rounded-full bg-foreground px-7 sm:px-8 text-sm font-medium text-background transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:bg-accent hover:text-accent-foreground hover:shadow-[0_14px_34px_-12px_var(--accent)] active:scale-[0.98]"
              >
                <span>Explore Valora</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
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

export default LandingCtaSection
