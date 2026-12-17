import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { SampleCohortWorkbench } from './SampleCohortWorkbench'

interface WorkspaceModule {
  id: string
  category: string
  title: string
  summary: string
  routeHref: string
  prefetchKey: 'overview' | 'customers' | 'evaluation'
}

const WORKSPACE_MODULES: WorkspaceModule[] = [
  {
    id: 'overview',
    category: '01 · Portfolio Forecast',
    title: 'Overview Dashboard',
    summary:
      'Inspect total expected 90-day spend across the uploaded buyer cohort net of historical returns.',
    routeHref: '/app',
    prefetchKey: 'overview',
  },
  {
    id: 'customers',
    category: '02 · Account Intelligence',
    title: 'Customer Directory',
    summary:
      'Search and filter every buyer ledger with recency elapsed, confirmed order count, and forward projections.',
    routeHref: '/app/customers',
    prefetchKey: 'customers',
  },
  {
    id: 'evaluation',
    category: '03 · Holdout Verification',
    title: 'Model Benchmarks',
    summary:
      'Compare trained RandomForest MAE and RMSE directly against Linear RFM, Mean, and Median baselines.',
    routeHref: '/app/evaluation',
    prefetchKey: 'evaluation',
  },
]

export function LandingProductShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const workbenchWrapRef = useRef<HTMLDivElement>(null)
  const modulesRef = useRef<HTMLDivElement>(null)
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

      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        if (workbenchWrapRef.current) {
          gsap.fromTo(
            workbenchWrapRef.current,
            {
              opacity: 0.7,
              y: 36,
              scale: 0.96,
              rotateX: 5,
              transformPerspective: 1100,
              transformOrigin: 'center top',
            },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              rotateX: 0,
              ease: 'none',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: workbenchWrapRef.current,
                start: 'top 94%',
                end: 'top 44%',
                scrub: 0.55,
              },
            },
          )
        }
      })

      mm.add('(max-width: 767px)', () => {
        if (workbenchWrapRef.current) {
          gsap.fromTo(
            workbenchWrapRef.current,
            { opacity: 0, y: 20 },
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
              ease: 'vyoraExpo',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: workbenchWrapRef.current,
                start: 'top 86%',
                once: true,
              },
            },
          )
        }
      })

      if (modulesRef.current) {
        gsap.fromTo(
          modulesRef.current.children,
          { opacity: 0, y: 20, clipPath: 'inset(10% 0% 0% 0% round 16px)' },
          {
            opacity: 1,
            y: 0,
            clipPath: 'inset(0% 0% 0% 0% round 16px)',
            duration: 0.64,
            stagger: 0.1,
            ease: 'vyoraExpo',
            clearProps: 'transform,opacity,clipPath',
            scrollTrigger: {
              trigger: modulesRef.current,
              start: 'top 86%',
              once: true,
            },
          },
        )
      }
    },
    { scope: sectionRef },
  )

  const handlePrefetch = (key: WorkspaceModule['prefetchKey']) => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute(key)
    } else {
      prefetchRoute('authLayout')
      prefetchRoute('login')
    }
  }

  return (
    <section
      id="sandbox"
      ref={sectionRef}
      aria-label="Live cohort sandbox and workspace modules"
      className="relative z-30 scroll-mt-24 border-t border-border bg-surface text-foreground pt-24 pb-24 sm:pt-28 sm:pb-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-12 sm:space-y-16">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">
              03 · Live Verification Workbench
            </div>
            <h2
              ref={headingRef}
              className="font-display text-[clamp(2.2rem,4.3vw,3.9rem)] font-semibold tracking-[-0.04em] leading-[1.03] text-balance"
            >
              Verify every cohort split directly on real sample{' '}
              <span className="whitespace-nowrap">
                orders
                <DisplayPeriod />
              </span>
            </h2>
          </div>

          <p className="lg:col-span-5 text-sm sm:text-base leading-[1.68] text-foreground-muted lg:text-right text-pretty">
            Shift Cutoff T0 or switch cohorts below—every account metric calculates straight in the
            browser before you upload your own store CSV.
          </p>
        </div>

        <div ref={workbenchWrapRef}>
          <SampleCohortWorkbench />
        </div>

        {/* Unified Hairline-Divided Workspace Index Strip */}
        <div
          ref={modulesRef}
          className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border rounded-2xl border border-border bg-background overflow-hidden"
        >
          {WORKSPACE_MODULES.map((mod) => {
            const target = user ? mod.routeHref : '/login'
            return (
              <Link
                key={mod.id}
                to={target}
                onPointerEnter={() => handlePrefetch(mod.prefetchKey)}
                onFocus={() => handlePrefetch(mod.prefetchKey)}
                className="group relative flex flex-col justify-between gap-5 p-6 sm:p-7 transition-[background-color,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-surface-elevated active:scale-[0.99] outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-foreground-subtle">{mod.category}</span>
                    <ArrowUpRight
                      className="h-4 w-4 text-foreground-muted transition-[color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-foreground">
                    {mod.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-foreground-muted text-pretty">
                    {mod.summary}
                  </p>
                </div>

                <span className="font-mono text-xs font-medium text-accent">
                  {user ? 'Open module' : 'Sign in to inspect'}
                </span>
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default LandingProductShowcase
