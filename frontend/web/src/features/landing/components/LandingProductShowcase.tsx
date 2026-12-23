import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { SampleCohortWorkbench } from './SampleCohortWorkbench'

const WORKSPACE_VIEWS: Array<{
  title: string
  summary: string
  to: string
  prefetchKey: 'overview' | 'customers' | 'evaluation' | 'upload'
}> = [
  {
    title: 'Overview',
    summary: 'Total expected 90-day revenue, repeat rate, and cohort share.',
    to: '/app',
    prefetchKey: 'overview',
  },
  {
    title: 'Customers',
    summary: 'Filterable directory with order history and CSV export.',
    to: '/app/customers',
    prefetchKey: 'customers',
  },
  {
    title: 'Evaluation',
    summary: 'Validation and test errors side by side with naive baselines.',
    to: '/app/evaluation',
    prefetchKey: 'evaluation',
  },
  {
    title: 'Upload CSV',
    summary: 'Column mapping, cleaning counts, and background model runs.',
    to: '/app/upload',
    prefetchKey: 'upload',
  },
]

/**
 * Chapter 3 — Real browser preview using `vyora_sample_orders.csv`,
 * followed by a calm 4-column index of the workspace itself.
 */
export function LandingProductShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const linksRef = useRef<HTMLDivElement>(null)
  const { user } = useAuth()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      const targets = [headerRef.current, stageRef.current, linksRef.current].filter(Boolean)
      targets.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          },
        )
      })
    },
    { scope: sectionRef },
  )

  const handlePrefetch = (key: 'overview' | 'customers' | 'evaluation' | 'upload') => {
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
      aria-label="Sample data preview and workspace overview"
      className="relative z-30 scroll-mt-16 border-t border-border bg-surface text-foreground py-24 sm:py-32 lg:py-40"
    >
      <div className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 space-y-16 sm:space-y-20">
        <div ref={headerRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end">
          <h2 className="lg:col-span-7 font-display text-[clamp(2.25rem,4.6vw,4.25rem)] tracking-[-0.04em] leading-[1.03] text-balance">
            Inspect the logic before uploading a{' '}
            <span className="whitespace-nowrap">
              file
              <DisplayPeriod />
            </span>
          </h2>
          <p className="lg:col-span-4 lg:col-start-9 text-base leading-[1.65] text-foreground-muted text-pretty">
            Move the cutoff day across 40 sample retail buyers right here in your browser to see how
            past spend compares with the following 90 days.
          </p>
        </div>

        <div
          ref={stageRef}
          className="rounded-2xl border border-border-strong bg-background px-5 sm:px-8 lg:px-10 py-2"
        >
          <SampleCohortWorkbench />
        </div>

        <div
          ref={linksRef}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border border-t border-b border-border"
        >
          {WORKSPACE_VIEWS.map((view) => (
            <Link
              key={view.to}
              to={user ? view.to : '/login'}
              onPointerEnter={() => handlePrefetch(view.prefetchKey)}
              onFocus={() => handlePrefetch(view.prefetchKey)}
              className="group py-8 sm:px-6 first:sm:pl-0 last:sm:pr-0 flex flex-col justify-between gap-6 transition-colors duration-150 outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl sm:text-2xl tracking-[-0.025em] text-foreground group-hover:text-accent transition-colors">
                    {view.title}
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 text-foreground-subtle transition-[color,transform] duration-200 group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
                <p className="text-sm leading-relaxed text-foreground-muted">{view.summary}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

export default LandingProductShowcase
