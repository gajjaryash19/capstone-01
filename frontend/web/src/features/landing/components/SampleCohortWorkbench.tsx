import { useMemo, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { ChevronDown } from 'lucide-react'
import {
  buildSampleOrdersCsv,
  SAMPLE_SPAN_DAYS,
  SAMPLE_START_UTC_MS,
} from '@/features/data-upload/sample/sampleOrdersCsv'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'

type SegmentFilter = 'all' | 'fast' | 'steady' | 'returns'
type CutoffDay = 270 | 360 | 420
type SortMetric = 'netPreSpend' | 'post90dActual' | 'recencyDays'

interface ParsedOrder {
  customerId: string
  customerName: string
  country: string
  dayOffset: number
  amount: number
}

interface SampleBuyerSummary {
  customerId: string
  customerName: string
  country: string
  cadenceLabel: '24d repeat' | '34d steady'
  hasReturns: boolean
  preOrders: number
  grossSpend: number
  returnsTotal: number
  netPreSpend: number
  recencyDays: number
  post90dActual: number
}

const START_UTC_MS = SAMPLE_START_UTC_MS

function parseSampleOrders(): ParsedOrder[] {
  const csv = buildSampleOrdersCsv()
  const lines = csv.split('\n').slice(1)
  const parsed: ParsedOrder[] = []

  for (const line of lines) {
    if (!line.trim()) continue
    const [customerId, , orderDate, orderTotal, country, customerName] = line.split(',')
    const ms = Date.parse(`${orderDate}T00:00:00Z`)
    const dayOffset = Math.round((ms - START_UTC_MS) / 86_400_000)
    parsed.push({
      customerId,
      customerName,
      country,
      dayOffset,
      amount: Number(orderTotal),
    })
  }

  return parsed
}

function summarizeAtCutoff(orders: ParsedOrder[], cutoffDay: CutoffDay): SampleBuyerSummary[] {
  const byBuyer = new Map<
    string,
    {
      customerName: string
      country: string
      cadenceLabel: '24d repeat' | '34d steady'
      preOrders: number
      grossSpend: number
      returnsTotal: number
      netPreSpend: number
      lastPreDay: number
      hasReturns: boolean
      post90dActual: number
    }
  >()

  for (const order of orders) {
    let record = byBuyer.get(order.customerId)
    if (!record) {
      const numericId = Number(order.customerId.replace('CUST-', ''))
      record = {
        customerName: order.customerName,
        country: order.country,
        cadenceLabel: numericId % 3 === 0 ? '24d repeat' : '34d steady',
        preOrders: 0,
        grossSpend: 0,
        returnsTotal: 0,
        netPreSpend: 0,
        lastPreDay: -1,
        hasReturns: false,
        post90dActual: 0,
      }
      byBuyer.set(order.customerId, record)
    }

    if (order.amount < 0) {
      record.hasReturns = true
    }

    if (order.dayOffset <= cutoffDay) {
      record.netPreSpend += order.amount
      if (order.amount >= 0) {
        record.preOrders += 1
        record.grossSpend += order.amount
        if (order.dayOffset > record.lastPreDay) {
          record.lastPreDay = order.dayOffset
        }
      } else {
        record.returnsTotal += order.amount
      }
    } else if (order.dayOffset <= cutoffDay + 90) {
      record.post90dActual += order.amount
    }
  }

  return Array.from(byBuyer.entries())
    .map(([customerId, r]) => ({
      customerId,
      customerName: r.customerName,
      country: r.country,
      cadenceLabel: r.cadenceLabel,
      hasReturns: r.hasReturns,
      preOrders: r.preOrders,
      grossSpend: r.grossSpend,
      returnsTotal: r.returnsTotal,
      netPreSpend: r.netPreSpend,
      recencyDays: r.lastPreDay >= 0 ? cutoffDay - r.lastPreDay : cutoffDay,
      post90dActual: r.post90dActual,
    }))
    .sort((a, b) => b.netPreSpend - a.netPreSpend)
}

const CUTOFF_OPTIONS: CutoffDay[] = [270, 360, 420]
const FILTER_OPTIONS: { id: SegmentFilter; label: string }[] = [
  { id: 'all', label: 'All Cohorts' },
  { id: 'fast', label: '24d Repeat' },
  { id: 'steady', label: '34d Steady' },
  { id: 'returns', label: 'With Returns' },
]
const SORT_OPTIONS: { id: SortMetric; label: string }[] = [
  { id: 'netPreSpend', label: 'Past Spend (Net)' },
  { id: 'post90dActual', label: 'Next 90d Actual' },
  { id: 'recencyDays', label: 'Most Recent' },
]

function formatCurrency(val: number | null | undefined): string {
  const safe = typeof val === 'number' && Number.isFinite(val) ? val : 0
  const sign = safe < 0 ? '-' : ''
  return `${sign}£${Math.abs(safe).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatWholeCount(val: number | null | undefined): string {
  const safe = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : 0
  return String(safe)
}

export function SampleCohortWorkbench() {
  const [cutoffDay, setCutoffDay] = useState<CutoffDay>(360)
  const [segment, setSegment] = useState<SegmentFilter>('all')
  const [sortBy, setSortBy] = useState<SortMetric>('netPreSpend')
  const [expandedId, setExpandedId] = useState<string>('CUST-036')
  const shouldReduceMotion = Boolean(useReducedMotion())

  const orders = useMemo(() => parseSampleOrders(), [])
  const buyers = useMemo(() => summarizeAtCutoff(orders, cutoffDay), [orders, cutoffDay])

  const filteredBuyers = useMemo(() => {
    const matching =
      segment === 'fast'
        ? buyers.filter((b) => b.cadenceLabel === '24d repeat')
        : segment === 'steady'
          ? buyers.filter((b) => b.cadenceLabel === '34d steady')
          : segment === 'returns'
            ? buyers.filter((b) => b.hasReturns)
            : buyers

    if (sortBy === 'netPreSpend') return matching
    return [...matching].sort((a, b) =>
      sortBy === 'post90dActual'
        ? b.post90dActual - a.post90dActual
        : a.recencyDays - b.recencyDays,
    )
  }, [buyers, segment, sortBy])

  const visibleBuyers = useMemo(() => filteredBuyers.slice(0, 6), [filteredBuyers])

  const { maxPre, maxPost } = useMemo(() => {
    let mp = 1
    let mpo = 1
    for (const b of visibleBuyers) {
      if (b.netPreSpend > mp) mp = b.netPreSpend
      if (b.post90dActual > mpo) mpo = b.post90dActual
    }
    return { maxPre: mp, maxPost: mpo }
  }, [visibleBuyers])

  const aggregate = useMemo(() => {
    let netPre = 0
    let returnsSum = 0
    let post90 = 0
    for (const b of filteredBuyers) {
      netPre += b.netPreSpend
      returnsSum += b.returnsTotal
      post90 += b.post90dActual
    }
    return {
      count: filteredBuyers.length,
      netPre,
      returnsSum,
      post90,
    }
  }, [filteredBuyers])

  const activeCutoffIndex = Math.max(0, CUTOFF_OPTIONS.indexOf(cutoffDay))

  return (
    <div aria-label="Interactive sample cohort and cutoff preview" className="text-foreground">
      {/* Editorial Workbench Header with Sliding Cutoff Control */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-border py-7">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-display text-lg tracking-[-0.02em] text-foreground">
              vyora_sample_orders.csv
            </span>
            <span className="font-mono text-xs text-foreground-subtle">
              {buyers.length} buyers · {SAMPLE_SPAN_DAYS} days
            </span>
          </div>
          <p className="text-sm text-foreground-muted">
            Shift the cutoff date to watch past net spend and next-90-day outcomes re-balance in
            real time.
          </p>
        </div>

        <div
          role="group"
          aria-label="Cutoff day split"
          className="relative grid grid-cols-3 items-center rounded-full border border-border-strong bg-surface p-1 shrink-0"
        >
          <span aria-hidden="true" className="pointer-events-none absolute inset-1">
            <span
              style={{ transform: `translateX(${activeCutoffIndex * 100}%)` }}
              className="block h-full w-1/3 rounded-full bg-foreground transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
            />
          </span>
          {CUTOFF_OPTIONS.map((day) => {
            const active = cutoffDay === day
            return (
              <button
                key={day}
                type="button"
                onClick={() => setCutoffDay(day)}
                aria-pressed={active}
                className={cn(
                  'relative z-10 rounded-full px-4 py-1.5 text-xs font-medium tabular-nums whitespace-nowrap transition-colors duration-200 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'text-background'
                    : 'text-foreground-muted hover-fine:hover:text-foreground',
                )}
              >
                Day {day}
              </button>
            )
          })}
        </div>
      </div>

      {/* Monumental Count-Up Summary Strip */}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-5 border-b border-border py-7 tabular-nums">
        <div className="space-y-1">
          <dt className="text-xs text-foreground-subtle">Accounts</dt>
          <dd className="font-display text-2xl sm:text-[1.85rem] tracking-[-0.03em] leading-none text-foreground">
            <AnimatedMetricValue
              value={aggregate.count}
              formatter={formatWholeCount}
              duration={0.36}
            />
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-foreground-subtle">Past Net</dt>
          <dd className="font-display text-2xl sm:text-[1.85rem] tracking-[-0.03em] leading-none text-foreground">
            <AnimatedMetricValue
              value={aggregate.netPre}
              formatter={formatCurrency}
              duration={0.38}
            />
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-foreground-subtle">Returns</dt>
          <dd className="font-display text-2xl sm:text-[1.85rem] tracking-[-0.03em] leading-none text-warning">
            <AnimatedMetricValue
              value={aggregate.returnsSum}
              formatter={formatCurrency}
              duration={0.38}
            />
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="text-xs text-foreground-subtle">Next 90d Actual</dt>
          <dd className="font-display text-2xl sm:text-[1.85rem] tracking-[-0.03em] leading-none text-accent">
            <AnimatedMetricValue
              value={aggregate.post90}
              formatter={formatCurrency}
              duration={0.38}
            />
          </dd>
        </div>
      </dl>

      {/* Unified Calm Secondary Control Rail (Filter + Sort) */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-border py-4">
        <div className="flex flex-wrap items-center gap-5" role="group" aria-label="Cohort filter">
          {FILTER_OPTIONS.map((opt) => {
            const active = segment === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSegment(opt.id)}
                aria-pressed={active}
                className={cn(
                  'relative py-1 text-xs font-medium transition-colors duration-200 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs',
                  active
                    ? 'text-foreground'
                    : 'text-foreground-muted hover-fine:hover:text-foreground',
                )}
              >
                {opt.label}
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-0 -bottom-px h-px bg-foreground origin-left transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]',
                    active ? 'scale-x-100' : 'scale-x-0',
                  )}
                />
              </button>
            )
          })}
        </div>

        <div
          className="flex flex-wrap items-center gap-4"
          role="group"
          aria-label="Sort visible sample accounts"
        >
          <span className="text-xs text-foreground-subtle">Sort</span>
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                aria-pressed={active}
                className={cn(
                  'text-xs font-medium transition-colors duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs',
                  active
                    ? 'text-foreground underline underline-offset-4 decoration-border-strong'
                    : 'text-foreground-muted hover-fine:hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Hairline Table with Live Proportional Signal Bars */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border text-xs text-foreground-subtle">
              <th className="py-4 pr-4 font-normal">Buyer</th>
              <th className="py-4 px-3 font-normal hidden sm:table-cell">Cadence</th>
              <th className="py-4 px-3 font-normal text-right hidden md:table-cell">Recency</th>
              <th className="py-4 px-3 font-normal text-right min-w-36">Past Spend (Net)</th>
              <th className="py-4 px-3 font-normal text-right min-w-36">Next 90d Actual</th>
              <th className="py-4 pl-4 font-normal text-right w-14">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {visibleBuyers.map((buyer) => {
              const isExpanded = expandedId === buyer.customerId
              return (
                <FragmentRow
                  key={buyer.customerId}
                  buyer={buyer}
                  isExpanded={isExpanded}
                  cutoffDay={cutoffDay}
                  maxPre={maxPre}
                  maxPost={maxPost}
                  reduced={shouldReduceMotion}
                  onToggle={() => setExpandedId(isExpanded ? '' : buyer.customerId)}
                />
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Quiet Count Footer */}
      <div className="flex items-center justify-between gap-3 border-t border-border py-4">
        <p className="font-mono text-xs text-foreground-subtle tabular-nums">
          Top {visibleBuyers.length} of {filteredBuyers.length} buyers
        </p>
        <p className="text-xs text-foreground-subtle hidden sm:block">
          Select any row to inspect signed ledger breakdown
        </p>
      </div>
    </div>
  )
}

function FragmentRow({
  buyer,
  isExpanded,
  cutoffDay,
  maxPre,
  maxPost,
  reduced,
  onToggle,
}: {
  buyer: SampleBuyerSummary
  isExpanded: boolean
  cutoffDay: CutoffDay
  maxPre: number
  maxPost: number
  reduced: boolean
  onToggle: () => void
}) {
  const preRatio = Math.max(0.03, Math.min(1, Math.max(0, buyer.netPreSpend) / maxPre))
  const postRatio = Math.max(0.03, Math.min(1, Math.max(0, buyer.post90dActual) / maxPost))

  return (
    <>
      <tr
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button')) return
          onToggle()
        }}
        data-cursor-label="Inspect"
        className={cn(
          'cursor-pointer transition-colors duration-150 hover-fine:hover:bg-surface/65',
          isExpanded && 'bg-surface/40',
        )}
      >
        <td className="py-4 pr-4 text-sm">
          <div className="text-foreground">{buyer.customerName}</div>
          <div className="font-mono text-xs text-foreground-subtle">
            {buyer.customerId} · {buyer.country}
          </div>
        </td>
        <td className="py-4 px-3 hidden sm:table-cell text-xs text-foreground-muted">
          {buyer.cadenceLabel}
        </td>
        <td className="py-4 px-3 text-right font-mono text-xs tabular-nums text-foreground-muted hidden md:table-cell">
          {buyer.recencyDays}d
        </td>
        <td className="py-4 px-3 text-right">
          <div className="font-mono text-sm tabular-nums text-foreground-muted">
            {formatCurrency(buyer.netPreSpend)}
          </div>
          <div className="mt-1.5 ml-auto h-0.5 w-24 bg-border overflow-hidden">
            <m.div
              initial={false}
              animate={{ scaleX: preRatio }}
              transition={{ duration: reduced ? 0 : 0.42, ease: EASINGS.out }}
              className="h-full w-full origin-right bg-foreground/55 will-change-transform"
            />
          </div>
        </td>
        <td className="py-4 px-3 text-right">
          <div className="font-mono text-sm tabular-nums text-foreground">
            {formatCurrency(buyer.post90dActual)}
          </div>
          <div className="mt-1.5 ml-auto h-0.5 w-24 bg-border overflow-hidden">
            <m.div
              initial={false}
              animate={{ scaleX: postRatio }}
              transition={{ duration: reduced ? 0 : 0.42, ease: EASINGS.out }}
              className="h-full w-full origin-right bg-accent will-change-transform"
            />
          </div>
        </td>
        <td className="py-4 pl-4 text-right">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isExpanded}
            aria-label={
              isExpanded
                ? `Collapse details for ${buyer.customerName}`
                : `Inspect ${buyer.customerName}`
            }
            className="inline-flex h-9 w-9 items-center justify-center text-foreground-muted transition-colors hover-fine:hover:text-foreground cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            <ChevronDown
              className={cn(
                'h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
                isExpanded && 'rotate-180 text-accent',
              )}
              aria-hidden="true"
            />
          </button>
        </td>
      </tr>
      <AnimatePresence initial={false}>
        {isExpanded && (
          <tr className="bg-surface/45 border-t-0!">
            <td colSpan={6} className="p-0 border-0">
              <m.div
                initial={reduced ? false : { height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={reduced ? undefined : { height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: EASINGS.out }}
                className="overflow-hidden"
              >
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-5 px-4 text-xs tabular-nums border-t border-border/60">
                  <div>
                    <dt className="text-foreground-subtle">Orders (&le;Day {cutoffDay})</dt>
                    <dd className="mt-1 font-mono text-sm text-foreground">{buyer.preOrders}</dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Gross orders</dt>
                    <dd className="mt-1 font-mono text-sm text-foreground">
                      {formatCurrency(buyer.grossSpend)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Signed returns</dt>
                    <dd className="mt-1 font-mono text-sm text-warning">
                      {formatCurrency(buyer.returnsTotal)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Past net spend</dt>
                    <dd className="mt-1 font-mono text-sm text-foreground">
                      {formatCurrency(buyer.netPreSpend)}
                    </dd>
                  </div>
                </dl>
              </m.div>
            </td>
          </tr>
        )}
      </AnimatePresence>
    </>
  )
}
