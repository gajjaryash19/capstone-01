import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'

export function LandingCtaSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const { user } = useAuth()

  useGsapAnimation(
    () => {
      if (!contentRef.current || prefersReducedMotion()) return

      gsap.from(contentRef.current.children, {
        opacity: 0,
        y: 20,
        duration: 0.7,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: contentRef.current,
          start: 'top 84%',
          once: true,
        },
      })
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
      className="relative overflow-hidden bg-background py-28 sm:py-36 lg:py-44 border-t border-border/60"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 mx-auto h-[380px] max-w-2xl rounded-full bg-accent/10 blur-[110px] opacity-55"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div ref={contentRef} className="max-w-3xl mx-auto text-center space-y-7 sm:space-y-9">
          <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.24em] text-foreground-subtle">
            06 — ENTER THE WORKSPACE
          </div>

          <h2 className="text-[clamp(2.25rem,4.6vw,4.35rem)] font-medium tracking-[-0.042em] leading-[1.02] text-foreground">
            Make every customer relationship count.
          </h2>

          <p className="mx-auto max-w-xl text-base sm:text-lg leading-[1.65] text-foreground-muted">
            Continue directly from the narrative into the live workspace to explore lifetime value,
            customer records, holdout evaluation, and 90-day forecasts.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={targetHref}
              onPointerEnter={prefetchTarget}
              onFocus={prefetchTarget}
              className="group inline-flex h-12 items-center gap-3 rounded-full bg-foreground px-7 text-sm font-medium text-background transition-all duration-200 hover:bg-accent hover:text-accent-foreground active:scale-[0.98]"
            >
              <span>Explore the platform</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingCtaSection
