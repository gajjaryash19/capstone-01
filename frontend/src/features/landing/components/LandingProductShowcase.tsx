import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/hooks/useTheme'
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

function PlateVisual({ id, isLight }: { id: ShowcasePlate['id']; isLight: boolean }) {
  const ink = isLight ? 'text-[#111318]' : 'text-[#f4f5f6]'
  const muted = isLight ? 'text-[#565e6b]' : 'text-[#9aa1ac]'
  const accent = isLight ? 'text-[#4460d6]' : 'text-[#a4b7ff]'
  const divider = isLight ? 'border-[#dfe3ec]' : 'border-white/10'
  const dividerDivide = isLight ? 'divide-[#e6e9f0]' : 'divide-white/10'
  const cellInk = isLight ? 'text-[#2b313d]' : 'text-[#d4d8e0]'

  if (id === 'intelligence') {
    const columns = ['Account', 'Last Order', 'Orders', 'Net Spend', '90d Output']
    const rows = [
      ['cust_...', 'YYYY-MM-DD', 'integer', 'signed net', 'Forecast'],
      ['cust_...', 'YYYY-MM-DD', 'integer', 'signed net', 'Forecast'],
      ['cust_...', 'YYYY-MM-DD', 'integer', 'signed net', '—'],
    ]
    return (
      <div className={cn('flex h-full flex-col justify-between p-6 sm:p-8', ink)}>
        <div className={cn('flex items-center justify-between gap-2 pb-4 border-b', divider)}>
          <span className={cn('font-mono text-xs', accent)}>/api/v1/customers</span>
          <span className={cn('font-mono text-xs', muted)}>Explicit Null Handling</span>
        </div>

        <div className={cn('my-6 divide-y', dividerDivide)}>
          <div className={cn('grid grid-cols-5 gap-2 py-2.5 font-mono text-xs', muted)}>
            {columns.map((col) => (
              <span key={col} className="truncate">
                {col}
              </span>
            ))}
          </div>
          {rows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-5 gap-2 py-3 font-mono text-xs">
              {row.map((cell, cIdx) => (
                <span key={cIdx} className={cn('truncate', cIdx === 4 ? accent : cellInk)}>
                  {cell}
                </span>
              ))}
            </div>
          ))}
        </div>

        <div className={cn('text-xs', muted)}>
          Unscored risk columns render as em-dash without fabricated probabilities.
        </div>
      </div>
    )
  }

  if (id === 'clv') {
    const deciles = [14, 18, 24, 31, 40, 52, 65, 79, 91, 100]
    return (
      <div className={cn('flex h-full flex-col justify-between p-6 sm:p-8', ink)}>
        <div className={cn('flex items-center justify-between gap-2 pb-4 border-b', divider)}>
          <span className={cn('font-mono text-xs', accent)}>/api/summary</span>
          <span className={cn('font-mono text-xs', muted)}>Signed Net Structure</span>
        </div>

        <div className="my-6 flex items-end justify-between gap-2 h-32 px-2">
          {deciles.map((pct, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
              <div
                style={{ height: `${pct}%` }}
                className={cn(
                  'w-full rounded-t-sm transition-colors duration-300',
                  i >= 7
                    ? isLight
                      ? 'bg-[#4460d6]'
                      : 'bg-[#a4b7ff]'
                    : isLight
                      ? 'bg-[#c5ccd9]'
                      : 'bg-white/20',
                )}
              />
            </div>
          ))}
        </div>

        <div className={cn('grid grid-cols-3 gap-4 border-t pt-4 text-xs', divider)}>
          <div>
            <div className={cn('font-mono', muted)}>Metric</div>
            <div className={cn('mt-0.5 font-medium', ink)}>totalRevenue</div>
          </div>
          <div>
            <div className={cn('font-mono', muted)}>Scope</div>
            <div className={cn('mt-0.5 font-medium', ink)}>totalCustomers</div>
          </div>
          <div>
            <div className={cn('font-mono', muted)}>Horizon</div>
            <div className={cn('mt-0.5 font-medium', accent)}>90d Predicted</div>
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
      <div className={cn('flex h-full flex-col justify-between p-6 sm:p-8', ink)}>
        <div className={cn('flex items-center justify-between gap-2 pb-4 border-b', divider)}>
          <span className={cn('font-mono text-xs', accent)}>/api/model-evaluation</span>
          <span className={cn('font-mono text-xs', muted)}>MAE &amp; RMSE Holdout</span>
        </div>

        <div className="my-6 space-y-4">
          {benchmarks.map((item) => (
            <div key={item.label} className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className={item.highlight ? cn(accent, 'font-medium') : cellInk}>
                  {item.label}
                </span>
                <span className={cn('font-mono', muted)}>Holdout Split</span>
              </div>
              <div
                className={cn(
                  'h-2 w-full overflow-hidden rounded-full',
                  isLight ? 'bg-[#dfe3ec]' : 'bg-white/10',
                )}
              >
                <div
                  style={{ width: item.width }}
                  className={cn(
                    'h-full rounded-full',
                    item.highlight
                      ? isLight
                        ? 'bg-[#4460d6]'
                        : 'bg-[#a4b7ff]'
                      : isLight
                        ? 'bg-[#9aa2b1]'
                        : 'bg-white/35',
                  )}
                />
              </div>
            </div>
          ))}
        </div>

        <div className={cn('text-xs', muted)}>
          Evaluated chronologically on future holdout months unseen during training.
        </div>
      </div>
    )
  }

  return (
    <div className={cn('flex h-full flex-col justify-between p-6 sm:p-8', ink)}>
      <div className={cn('flex items-center justify-between gap-2 pb-4 border-b', divider)}>
        <span className={cn('font-mono text-xs', accent)}>/api/v1/customers/:id</span>
        <span className={cn('font-mono text-xs', muted)}>Cutoff T0 Boundary</span>
      </div>

      <svg viewBox="0 0 360 130" className="my-5 w-full h-32 overflow-visible" aria-hidden="true">
        <line
          x1="16"
          y1="110"
          x2="344"
          y2="110"
          className={isLight ? 'stroke-[#dfe3ec]' : 'stroke-white/15'}
          strokeWidth="1"
        />
        <line
          x1="196"
          y1="14"
          x2="196"
          y2="114"
          className={isLight ? 'stroke-[#4460d6]/70' : 'stroke-[#a4b7ff]/80'}
          strokeWidth="1.25"
          strokeDasharray="4 4"
        />
        <path
          d="M 16 106 C 68 96, 128 76, 196 56"
          fill="none"
          className={isLight ? 'stroke-[#111318]' : 'stroke-white'}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 196 56 C 248 42, 298 32, 344 26"
          fill="none"
          className={isLight ? 'stroke-[#4460d6]' : 'stroke-[#a4b7ff]'}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray="6 5"
        />
        <circle
          cx="196"
          cy="56"
          r="5"
          className={
            isLight ? 'fill-[#4460d6] stroke-[#f6f7f9]' : 'fill-[#a4b7ff] stroke-[#0d0f12]'
          }
          strokeWidth="2"
        />
      </svg>

      <div className={cn('text-xs', muted)}>
        Optional simulation scenario modules show explicit empty states when unconfigured.
      </div>
    </div>
  )
}

export function LandingProductShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const [cursorVisible, setCursorVisible] = useState(false)
  const { user } = useAuth()
  const { resolvedTheme } = useTheme()
  const isLightMode = resolvedTheme === 'light'

  // Same-theme calm canvas alternating softly over Panel 2 (#ffffff in Light Mode, #08090b in Dark Mode)
  const isLightPanel = isLightMode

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
    const cursor = cursorRef.current
    if (!grid || !cursor || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.22, ease: 'power3.out' })
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.22, ease: 'power3.out' })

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
      className={cn(
        'relative z-30 scroll-mt-24 border-t pt-24 pb-28 sm:pt-28 sm:pb-32 lg:pt-32 lg:pb-36',
        isLightPanel
          ? 'border-[#dfe3ec] bg-[#ffffff] text-[#111318]'
          : 'border-[#222634] bg-[#0f1218] text-[#f4f5f6]',
      )}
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

          <p
            className={cn(
              'lg:col-span-5 text-base leading-[1.68] lg:text-right text-pretty',
              isLightPanel ? 'text-[#505866]' : 'text-[#9aa1ac]',
            )}
          >
            Four dedicated modules translate raw retail transaction files into validated predictions
            with strict field-level transparency.
          </p>
        </div>

        {/* Staggered Asymmetric Editorial Gallery + Custom Accent Cursor Pill */}
        <div ref={gridRef} className="relative">
          <div
            ref={cursorRef}
            aria-hidden="true"
            className={cn(
              'pointer-events-none hidden lg:flex absolute top-0 left-0 z-40 h-[68px] w-[68px] items-center justify-center rounded-full text-xs font-medium shadow-lg transition-opacity duration-200 will-change-transform',
              cursorVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-75',
              isLightPanel ? 'bg-[#4460d6] text-white' : 'bg-[#a4b7ff] text-[#08090b]',
            )}
          >
            Open
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 lg:gap-x-14 gap-y-14 sm:gap-y-18 items-start">
            {SHOWCASE_PLATES.map((plate) => {
              const target = user ? plate.routeHref : '/login'

              return (
                <article key={plate.id} className={cn('group', plate.offsetClass)}>
                  <Link
                    to={target}
                    viewTransition
                    onPointerEnter={() => {
                      setCursorVisible(true)
                      handlePrefetch(plate.prefetchKey)
                    }}
                    onPointerLeave={() => setCursorVisible(false)}
                    onFocus={() => handlePrefetch(plate.prefetchKey)}
                    className="block outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 rounded-3xl"
                  >
                    <div
                      className={cn(
                        'overflow-hidden rounded-2xl sm:rounded-3xl min-h-[300px] sm:min-h-[330px] border transition-colors transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] group-hover:-translate-y-0.5',
                        isLightPanel
                          ? 'bg-[#f6f7f9] border-[#dfe3ec] group-hover:border-[#4460d6]/35'
                          : 'bg-[#090a0f] border-[#222634] group-hover:border-[#a4b7ff]/45',
                      )}
                    >
                      <div className="h-full transition-transform duration-500 ease-[cubic-bezier(0.2,0,0,1)] group-hover:scale-[1.015]">
                        <PlateVisual id={plate.id} isLight={isLightPanel} />
                      </div>
                    </div>

                    <div className="mt-5 flex items-start justify-between gap-4 px-1">
                      <div className="space-y-1.5">
                        <div
                          className={cn(
                            'font-mono text-xs',
                            isLightPanel ? 'text-[#4460d6]' : 'text-[#a4b7ff]',
                          )}
                        >
                          {plate.category}
                        </div>
                        <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight">
                          {plate.title}
                        </h3>
                        <p
                          className={cn(
                            'text-xs sm:text-sm leading-relaxed max-w-md text-pretty',
                            isLightPanel ? 'text-[#505866]' : 'text-[#9aa1ac]',
                          )}
                        >
                          {plate.summary}
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
                          isLightPanel
                            ? 'border-[#c5ccd9] text-[#111318] group-hover:bg-[#4460d6] group-hover:text-white group-hover:border-transparent'
                            : 'border-white/15 text-[#f4f5f6] group-hover:bg-[#a4b7ff] group-hover:text-[#08090b] group-hover:border-transparent',
                        )}
                      >
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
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
