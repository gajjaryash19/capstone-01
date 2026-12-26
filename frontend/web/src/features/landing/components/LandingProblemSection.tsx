import { useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'
import { DepthBand } from './DepthBand'

type RankingView = 'gross' | 'forecast'

interface BuyerCase {
  id: string
  role: string
  profile: string
  grossValue: number
  grossLabel: string
  returnsLabel: string
  hasReturns: boolean
  recency: string
  forecastValue: number
  forecastLabel: string
  grossRank: number
  forecastRank: number
  note: string
  isSteady: boolean
}

const BUYERS: BuyerCase[] = [
  {
    id: 'spike',
    role: 'Seasonal bulk buyer',
    profile: 'One large invoice · heavy returns',
    grossValue: 3420,
    grossLabel: '£3,420',
    returnsLabel: '−£940',
    hasReturns: true,
    recency: '118d ago',
    forecastValue: 140,
    forecastLabel: '£140',
    grossRank: 1,
    forecastRank: 2,
    note: 'A single peak order pushes this account to the top of raw revenue tables, masking heavy refunds and four months of silence.',
    isSteady: false,
  },
  {
    id: 'steady',
    role: 'Core repeat buyer',
    profile: '24-day cadence · zero returns',
    grossValue: 2180,
    grossLabel: '£2,180',
    returnsLabel: '£0',
    hasReturns: false,
    recency: '8d ago',
    forecastValue: 695,
    forecastLabel: '£695',
    grossRank: 2,
    forecastRank: 1,
    note: 'Looks smaller in historical totals, yet returns every three to four weeks without a single refund — carrying next quarter.',
    isSteady: true,
  },
]

const MAX_GROSS = 3420
const MAX_FORECAST = 760

const TIMELINE_ZONES = [
  {
    label: 'Order history',
    detail: 'All invoices and negative return lines strictly before the cutoff date.',
    span: 'lg:col-span-5',
  },
  {
    label: 'Cutoff boundary',
    detail: 'Sealed split point. Zero future rows touch feature building.',
    span: 'lg:col-span-2',
  },
  {
    label: 'Next 90 days',
    detail: 'Held-out order window used to measure real forecast error.',
    span: 'lg:col-span-5',
  },
] as const

/**
 * Chapter 1 — The Split Ledger.
 * Contrasts gross revenue rankings against 90-day signed forecasts using a live
 * interactive rank switch and scroll-linked cutoff horizon physics via Motion v14.
 */
export function LandingProblemSection() {
  const timelineRef = useRef<HTMLDivElement>(null)
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map())
  const prevTopsRef = useRef<Map<string, number>>(new Map())
  const [view, setView] = useState<RankingView>('forecast')
  const shouldReduceMotion = Boolean(useReducedMotion())

  const { scrollYProgress: timelineProgress } = useScroll({
    target: timelineRef,
    offset: ['start 88%', 'center 52%'],
  })

  const horizonScaleX = useTransform(timelineProgress, [0, 1], [shouldReduceMotion ? 1 : 0.08, 1])
  const markerX = useTransform(timelineProgress, [0, 1], ['0%', '100%'])

  const orderedBuyers =
    view === 'gross'
      ? [...BUYERS].sort((a, b) => a.grossRank - b.grossRank)
      : [...BUYERS].sort((a, b) => a.forecastRank - b.forecastRank)

  const switchView = (next: RankingView) => {
    if (next === view) return
    const nextTops = new Map<string, number>()
    rowRefs.current.forEach((el, id) => {
      nextTops.set(id, el.getBoundingClientRect().top)
    })
    prevTopsRef.current = nextTops
    setView(next)
  }

  // Native compositor FLIP reorder (works cleanly with LazyMotion domAnimation — zero domMax bloat)
  useLayoutEffect(() => {
    const prevTops = prevTopsRef.current
    if (prevTops.size === 0 || shouldReduceMotion) return
    prevTopsRef.current = new Map()

    rowRefs.current.forEach((el, id) => {
      const prevTop = prevTops.get(id)
      if (prevTop === undefined) return
      const deltaY = prevTop - el.getBoundingClientRect().top
      if (Math.abs(deltaY) < 1) return

      if (typeof el.animate === 'function') {
        el.animate(
          [{ transform: `translate3d(0, ${deltaY}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
          {
            duration: 580,
            easing: 'cubic-bezier(0.77, 0, 0.175, 1)',
          },
        )
      }
    })
  }, [shouldReduceMotion, view])

  return (
    <DepthBand
      id="why-vyora"
      ariaLabel="Why past sales totals mislead"
      zClass="z-10"
      surfaceClass="bg-surface"
      mode="folio"
    >
      <div className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 space-y-20 sm:space-y-24">
        {/* Asymmetric Editorial Heading + Rank Lens Control */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
          <div className="lg:col-span-8 space-y-6">
            <h2 className="font-display text-[clamp(2.25rem,4.8vw,4.5rem)] tracking-[-0.042em] leading-[1.01] text-balance">
              Past sales don&apos;t tell you who buys next.
            </h2>
            <p className="max-w-xl text-base sm:text-lg leading-[1.65] text-foreground-muted text-pretty">
              Raw revenue tables reward seasonal spikes and hide returns. Flip the lens below to see
              how ranking by net 90-day expectation reverses the order.
            </p>
          </div>

          <div className="lg:col-span-4 flex lg:justify-end">
            <div
              role="group"
              aria-label="Switch buyer ranking metric"
              className="relative grid grid-cols-2 items-center rounded-full border border-border-strong bg-background p-1"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-foreground transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
                  view === 'forecast' ? 'translate-x-full' : 'translate-x-0',
                )}
              />
              <button
                type="button"
                onClick={() => switchView('gross')}
                aria-pressed={view === 'gross'}
                className={cn(
                  'relative z-10 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  view === 'gross'
                    ? 'text-background'
                    : 'text-foreground-muted hover-fine:hover:text-foreground',
                )}
              >
                Past totals
              </button>
              <button
                type="button"
                onClick={() => switchView('forecast')}
                aria-pressed={view === 'forecast'}
                className={cn(
                  'relative z-10 rounded-full px-4 py-2 text-xs font-medium whitespace-nowrap transition-colors duration-200 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  view === 'forecast'
                    ? 'text-background'
                    : 'text-foreground-muted hover-fine:hover:text-foreground',
                )}
              >
                Next 90 days
              </button>
            </div>
          </div>
        </div>

        {/* Open Horizontal Split Ledger (zero nested boxes) */}
        <div className="border-t border-b border-border divide-y divide-border">
          {orderedBuyers.map((buyer) => {
            const rank = view === 'gross' ? buyer.grossRank : buyer.forecastRank
            const isHighlighted = view === 'forecast' ? buyer.isSteady : !buyer.isSteady
            const grossRatio = buyer.grossValue / MAX_GROSS
            const forecastRatio = buyer.forecastValue / MAX_FORECAST

            return (
              <m.article
                key={buyer.id}
                ref={(el) => {
                  if (el) {
                    rowRefs.current.set(buyer.id, el)
                  } else {
                    rowRefs.current.delete(buyer.id)
                  }
                }}
                data-cursor-label={view === 'forecast' ? '90d view' : 'Gross view'}
                initial={false}
                animate={{ opacity: isHighlighted ? 1 : 0.7 }}
                transition={{
                  opacity: { duration: shouldReduceMotion ? 0 : 0.3, ease: EASINGS.out },
                }}
                className="group relative py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center transition-colors duration-200 will-change-transform"
              >
                {/* Rank & Buyer Identity */}
                <div className="lg:col-span-4 flex items-baseline gap-6 sm:gap-8">
                  <span
                    className={cn(
                      'font-display text-4xl sm:text-5xl tracking-[-0.04em] leading-none tabular-nums transition-colors duration-300',
                      isHighlighted && view === 'forecast'
                        ? 'text-accent'
                        : isHighlighted
                          ? 'text-foreground'
                          : 'text-foreground-subtle',
                    )}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <m.span
                        key={rank}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: EASINGS.out }}
                        className="inline-block"
                      >
                        0{rank}
                      </m.span>
                    </AnimatePresence>
                  </span>
                  <div className="space-y-1.5 min-w-0">
                    <h3 className="font-display text-xl sm:text-2xl tracking--0.025em text-foreground">
                      {buyer.role}
                    </h3>
                    <p className="text-xs text-foreground-subtle">{buyer.profile}</p>
                    <p className="pt-2 text-sm leading-relaxed text-foreground-muted max-w-xs">
                      {buyer.note}
                    </p>
                  </div>
                </div>

                {/* Proportional Dual Signal Bars */}
                <div className="lg:col-span-5 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-4 text-xs">
                      <span className="text-foreground-subtle">Past gross revenue</span>
                      <span className="font-mono tabular-nums text-foreground">
                        {buyer.grossLabel}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-background/80 overflow-hidden">
                      <m.div
                        initial={false}
                        animate={{
                          scaleX: grossRatio,
                          opacity: view === 'gross' ? 1 : 0.35,
                        }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.55,
                          ease: EASINGS.out,
                        }}
                        className="h-full w-full origin-left bg-foreground will-change-transform"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-4 text-xs">
                      <span className="text-foreground-subtle">Expected next 90 days</span>
                      <span
                        className={cn(
                          'font-mono tabular-nums',
                          buyer.isSteady ? 'text-accent' : 'text-foreground-muted',
                        )}
                      >
                        {buyer.forecastLabel}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-background/80 overflow-hidden">
                      <m.div
                        initial={false}
                        animate={{
                          scaleX: forecastRatio,
                          opacity: view === 'forecast' ? 1 : 0.4,
                        }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : 0.55,
                          ease: EASINGS.out,
                        }}
                        className={cn(
                          'h-full w-full origin-left will-change-transform',
                          buyer.isSteady ? 'bg-accent' : 'bg-foreground-muted',
                        )}
                      />
                    </div>
                  </div>

                  <dl className="flex flex-wrap items-center gap-x-8 gap-y-2 pt-1 text-xs tabular-nums">
                    <div>
                      <dt className="inline text-foreground-subtle mr-2">Returns</dt>
                      <dd
                        className={cn(
                          'inline font-mono',
                          buyer.hasReturns ? 'text-warning' : 'text-foreground-muted',
                        )}
                      >
                        {buyer.returnsLabel}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-foreground-subtle mr-2">Last order</dt>
                      <dd className="inline font-mono text-foreground-muted">{buyer.recency}</dd>
                    </div>
                  </dl>
                </div>

                {/* Monumental Active Readout */}
                <div className="lg:col-span-3 lg:text-right space-y-1">
                  <div className="text-xs text-foreground-subtle">
                    {view === 'forecast' ? 'Next 90 days' : 'Historical gross'}
                  </div>
                  <div
                    className={cn(
                      'font-display text-[clamp(2.5rem,4.2vw,3.75rem)] tracking-[-0.045em] leading-none tabular-nums transition-colors duration-300',
                      view === 'forecast' && buyer.isSteady ? 'text-accent' : 'text-foreground',
                    )}
                  >
                    {view === 'forecast' ? buyer.forecastLabel : buyer.grossLabel}
                  </div>
                </div>
              </m.article>
            )
          })}
        </div>

        {/* Scroll-Scrubbed Cutoff Horizon Beam */}
        <div ref={timelineRef} className="space-y-6">
          <div className="flex items-center justify-between gap-4 text-xs text-foreground-subtle">
            <span>How Vyora separates past from future</span>
            <span className="font-mono tabular-nums">t = cutoff</span>
          </div>

          <div className="relative pt-1">
            <div className="relative h-px w-full bg-border-strong">
              <m.div
                style={{ scaleX: horizonScaleX }}
                className="absolute inset-0 origin-left bg-foreground/65 will-change-transform"
              />
              <m.span
                aria-hidden="true"
                style={{ left: markerX }}
                className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rotate-45 bg-accent will-change-transform"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 pt-6">
              {TIMELINE_ZONES.map((zone) => (
                <div key={zone.label} className={cn(zone.span, 'space-y-1.5')}>
                  <div className="text-sm font-medium text-foreground">{zone.label}</div>
                  <p className="text-sm leading-relaxed text-foreground-muted">{zone.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DepthBand>
  )
}

export default LandingProblemSection
