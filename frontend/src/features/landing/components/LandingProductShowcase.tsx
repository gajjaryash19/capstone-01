import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { cn } from '@/lib/utils'

interface ShowcasePlate {
  id: 'intelligence' | 'clv' | 'evaluation' | 'predictions'
  title: string
  category: string
  summary: string
  routeHref: string
  prefetchKey: 'customers' | 'overview' | 'evaluation' | 'predictions'
  offsetClass?: string
}

const SHOWCASE_PLATES: ShowcasePlate[] = [
  {
    id: 'intelligence',
    title: 'Customer Intelligence Directory',
    category: 'Accounts & RFM',
    summary:
      'Server-paginated ledger displaying signed net spend, recency days, repeat count, and 90-day model output.',
    routeHref: '/app/customers',
    prefetchKey: 'customers',
  },
  {
    id: 'clv',
    title: 'Portfolio 90-Day Forecast',
    category: 'Spend Analytics',
    summary:
      'Aggregates conditional forward revenue across buyer cohorts net of historical returns and cancellations.',
    routeHref: '/app',
    prefetchKey: 'overview',
    offsetClass: 'md:mt-20',
  },
  {
    id: 'evaluation',
    title: 'Holdout Model Benchmarks',
    category: 'Validation Audit',
    summary:
      'Head-to-head MAE and RMSE comparison measuring trained RandomForest trees against linear and naive baselines.',
    routeHref: '/app/evaluation',
    prefetchKey: 'evaluation',
  },
  {
    id: 'predictions',
    title: 'Forward Customer Profiles',
    category: 'Individual Explanations',
    summary:
      'Traces pre-cutoff transaction features into each buyer forecast without inventing missing risk labels.',
    routeHref: '/app/predictions',
    prefetchKey: 'predictions',
    offsetClass: 'md:mt-20',
  },
]

function PlateVisual({ id }: { id: ShowcasePlate['id'] }) {
  if (id === 'intelligence') {
    const rows = [
      { id: '18102', orders: '60', net: '£259,657', forecast: '£51,420' },
      { id: '14646', orders: '77', net: '£279,489', forecast: '£44,910' },
      { id: '17450', orders: '55', net: '£187,482', forecast: '—' },
    ]
    return (
      <div className="flex h-full flex-col justify-between p-5 sm:p-8 text-foreground">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
          <span className="font-mono text-xs text-accent truncate">/api/v1/customers</span>
          <span className="font-mono text-xs text-foreground-muted shrink-0">
            Explicit Null Handling
          </span>
        </div>

        <div className="my-6 divide-y divide-border/75">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 py-2.5 font-mono text-[11px] sm:text-xs text-foreground-muted">
            <span>Account</span>
            <span className="hidden sm:inline text-right">Orders</span>
            <span className="text-right">Net Spend</span>
            <span className="text-right">90d Forecast</span>
          </div>
          {rows.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-3 sm:grid-cols-4 gap-2 py-3 font-mono text-xs tabular-nums"
            >
              <span className="text-foreground">#{row.id}</span>
              <span className="hidden sm:inline text-right text-foreground-muted">
                {row.orders}
              </span>
              <span className="text-right text-foreground-muted">{row.net}</span>
              <span className="text-right text-accent font-medium">{row.forecast}</span>
            </div>
          ))}
        </div>

        <div className="text-xs text-foreground-muted">
          Unscored risk columns render as em-dash without fabricated probabilities.
        </div>
      </div>
    )
  }

  if (id === 'clv') {
    const deciles = [14, 18, 24, 31, 40, 52, 65, 79, 91, 100]
    return (
      <div className="flex h-full flex-col justify-between p-5 sm:p-8 text-foreground">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
          <span className="font-mono text-xs text-accent truncate">/api/v1/summary</span>
          <span className="font-mono text-xs text-foreground-muted shrink-0">
            Signed Net Structure
          </span>
        </div>

        <div className="my-6 flex items-end justify-between gap-2 h-32 px-2">
          {deciles.map((pct, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
              <div
                style={{ height: `${pct}%` }}
                className={cn(
                  'w-full rounded-t-sm transition-colors duration-300',
                  i >= 7 ? 'bg-accent' : 'bg-foreground-subtle/30',
                )}
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-border pt-4 text-xs">
          <div>
            <div className="font-mono text-foreground-muted">Metric</div>
            <div className="mt-0.5 font-medium text-foreground">Signed Net</div>
          </div>
          <div>
            <div className="font-mono text-foreground-muted">Cohort</div>
            <div className="mt-0.5 font-mono tabular-nums font-medium text-foreground">5,852</div>
          </div>
          <div>
            <div className="font-mono text-foreground-muted">Horizon</div>
            <div className="mt-0.5 font-medium text-accent">90d Forward</div>
          </div>
        </div>
      </div>
    )
  }

  if (id === 'evaluation') {
    const benchmarks = [
      { label: 'RandomForestRegressor', width: '58%', highlight: true },
      { label: 'Linear RFM Baseline', width: '74%', highlight: false },
      { label: 'Mean Baseline', width: '88%', highlight: false },
      { label: 'Median Baseline', width: '96%', highlight: false },
    ]
    return (
      <div className="flex h-full flex-col justify-between p-5 sm:p-8 text-foreground">
        <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
          <span className="font-mono text-xs text-accent truncate">
            /api/v1/model/evaluation
          </span>
          <span className="font-mono text-xs text-foreground-muted shrink-0">
            MAE &amp; RMSE Holdout
          </span>
        </div>

        <div className="my-6 space-y-4">
          {benchmarks.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex justify-between text-xs gap-2">
                <span
                  className={cn(
                    'truncate',
                    item.highlight ? 'text-accent font-medium' : 'text-foreground-muted',
                  )}
                >
                  {item.label}
                </span>
                <span className="font-mono text-foreground-subtle shrink-0">Holdout Split</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                <div
                  style={{ width: item.width }}
                  className={cn(
                    'h-full rounded-full',
                    item.highlight ? 'bg-accent' : 'bg-foreground-subtle/45',
                  )}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="text-xs text-foreground-muted">
          Evaluated chronologically on future holdout months unseen during training.
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col justify-between p-5 sm:p-8 text-foreground">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
        <span className="font-mono text-xs text-accent truncate">/api/v1/customers/:id</span>
        <span className="font-mono text-xs text-foreground-muted shrink-0">
          Cutoff T0 Boundary
        </span>
      </div>

      <svg viewBox="0 0 360 130" className="my-5 w-full h-32 overflow-visible" aria-hidden="true">
        <line
          x1="16"
          y1="110"
          x2="344"
          y2="110"
          className="stroke-border-strong"
          strokeWidth="1"
        />
        <line
          x1="196"
          y1="14"
          x2="196"
          y2="114"
          className="stroke-accent/75"
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />
        <path
          d="M 16 106 C 68 96, 128 76, 196 56"
          fill="none"
          className="stroke-foreground"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 196 56 C 248 42, 298 32, 344 26"
          fill="none"
          className="stroke-accent"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray="6 5"
        />
        <circle
          cx="196"
          cy="56"
          r="5"
          className="fill-accent stroke-background"
          strokeWidth="2"
        />
      </svg>

      <div className="text-xs text-foreground-muted">
        Optional simulation scenario modules show explicit empty states when unconfigured.
      </div>
    </div>
  )
}

export function LandingProductShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const cursorWrapRef = useRef<HTMLDivElement>(null)
  const [cursorVisible, setCursorVisible] = useState(false)
  const { user } = useAuth()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      if (headingRef.current) {
        revealClipHeading(headingRef.current, {
          duration: 0.72,
          scrollTrigger: {
            trigger: headingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }
    },
    { scope: sectionRef },
  )

  useEffect(() => {
    const grid = gridRef.current
    const cursorWrap = cursorWrapRef.current
    if (!grid || !cursorWrap || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(cursorWrap, 'x', { duration: 0.22, ease: 'power3.out' })
    const yTo = gsap.quickTo(cursorWrap, 'y', { duration: 0.22, ease: 'power3.out' })

    const onMove = (e: MouseEvent) => {
      const rect = grid.getBoundingClientRect()
      xTo(e.clientX - rect.left - 34)
      yTo(e.clientY - rect.top - 34)
    }

    const onLeave = () => setCursorVisible(false)

    grid.addEventListener('mousemove', onMove)
    grid.addEventListener('mouseleave', onLeave)
    return () => {
      grid.removeEventListener('mousemove', onMove)
      grid.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  const handlePrefetch = (key: ShowcasePlate['prefetchKey']) => {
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
      id="platform"
      ref={sectionRef}
      className="relative z-30 scroll-mt-24 border-t border-border bg-surface text-foreground pt-24 pb-28 sm:pt-28 sm:pb-32 lg:pt-32 lg:pb-36"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-16 sm:space-y-24">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2
              ref={headingRef}
              className="font-display text-[clamp(2.35rem,4.6vw,4.35rem)] font-semibold tracking-[-0.04em] leading-[1.01] text-balance"
            >
              Built to verify every number on screen.
            </h2>
          </div>

          <p className="lg:col-span-5 text-base leading-[1.68] text-foreground-muted lg:text-right text-pretty">
            Four dedicated modules translate raw retail transaction files into validated predictions
            with strict field-level transparency.
          </p>
        </div>

        {/* Staggered Asymmetric Editorial Gallery + Unobstructed Accent "Open" Cursor Pill */}
        <div ref={gridRef} className="relative">
          <div
            ref={cursorWrapRef}
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute top-0 left-0 z-40 h-[68px] w-[68px] will-change-transform"
          >
            <div
              className={cn(
                'flex h-full w-full items-center justify-center rounded-full bg-accent text-accent-foreground text-xs font-medium shadow-lg transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
                cursorVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90',
              )}
            >
              Open
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-14 gap-y-14 sm:gap-y-18 items-start">
            {SHOWCASE_PLATES.map((plate) => {
              const target = user ? plate.routeHref : '/login'

              return (
                <article
                  key={plate.id}
                  data-cursor={cursorVisible ? 'hidden' : undefined}
                  onPointerEnter={() => {
                    setCursorVisible(true)
                    handlePrefetch(plate.prefetchKey)
                  }}
                  onPointerLeave={() => setCursorVisible(false)}
                  className={cn(
                    'group relative rounded-3xl focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-4 focus-within:ring-offset-surface',
                    plate.offsetClass,
                  )}
                >
                  <div className="overflow-hidden rounded-2xl sm:rounded-3xl min-h-[300px] sm:min-h-[330px] border border-border bg-background transition-[border-color,transform] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:-translate-y-0.5 hover-fine:group-hover:border-accent/40">
                    <div className="h-full">
                      <PlateVisual id={plate.id} />
                    </div>
                  </div>

                  <div className="mt-5 flex items-start justify-between gap-4 px-1">
                    <div className="space-y-1.5 min-w-0">
                      <div className="font-mono text-xs text-accent">{plate.category}</div>
                      <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                        {plate.title}
                      </h3>
                      <p className="text-xs sm:text-sm leading-relaxed text-foreground-muted max-w-md text-pretty">
                        {plate.summary}
                      </p>
                    </div>

                    <Link
                      to={target}
                      viewTransition
                      aria-label={`Inspect ${plate.category}`}
                      onFocus={() => handlePrefetch(plate.prefetchKey)}
                      className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border-strong text-foreground transition-colors duration-200 outline-hidden after:absolute after:inset-0 hover-fine:group-hover:bg-accent hover-fine:group-hover:text-accent-foreground hover-fine:group-hover:border-transparent"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingProductShowcase
