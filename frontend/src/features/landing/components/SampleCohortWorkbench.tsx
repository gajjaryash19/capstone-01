import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { buildSampleOrdersCsv } from '@/features/data-upload/sample/sampleOrdersCsv'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { cn } from '@/lib/utils'

type SegmentFilter = 'all' | 'fast' | 'steady' | 'returns'
type CutoffDay = 180 | 220 | 260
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

const START_UTC_MS = Date.UTC(2025, 0, 1)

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

const CUTOFF_OPTIONS: CutoffDay[] = [180, 220, 260]
const FILTER_OPTIONS: { id: SegmentFilter; label: string }[] = [
  { id: 'all', label: 'All Cohorts' },
  { id: 'fast', label: '24d Repeat' },
  { id: 'steady', label: '34d Steady' },
  { id: 'returns', label: 'With Returns' },
]
const SORT_OPTIONS: { id: SortMetric; label: string }[] = [
  { id: 'netPreSpend', label: 'Pre-T0 Net' },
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
  const [cutoffDay, setCutoffDay] = useState<CutoffDay>(220)
  const [segment, setSegment] = useState<SegmentFilter>('all')
  const [sortBy, setSortBy] = useState<SortMetric>('netPreSpend')
  const [expandedId, setExpandedId] = useState<string>('CUST-036')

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

  return (
    <div
      className="rounded-2xl sm:rounded-3xl border border-border-strong bg-surface overflow-hidden shadow-md"
      aria-label="Interactive sample cohort and cutoff preview"
    >
      {/* Control Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border bg-surface-elevated/80 px-5 py-4 sm:px-7">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 font-mono text-xs font-medium text-foreground">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
              Interactive Sample Sandbox
            </span>
            <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] text-foreground-muted">
              vyora_sample_orders.csv · 40 buyers
            </span>
          </div>
          <p className="text-xs text-foreground-muted">
            Shift Cutoff T0 and filter buyer cohorts to inspect pre-cutoff signed net spend against
            unseen 90-day holdout totals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Cutoff day split"
            className="inline-flex items-center rounded-full border border-border bg-background p-1 gap-0.5"
          >
            {CUTOFF_OPTIONS.map((day) => {
              const active = cutoffDay === day
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setCutoffDay(day)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 font-mono text-[11px] tabular-nums transition-[background-color,border-color,color,box-shadow,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-border-strong bg-surface-hover text-foreground font-medium shadow-xs'
                      : 'border-transparent text-foreground-muted hover-fine:hover:text-foreground',
                  )}
                >
                  T0 Day {day}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Filter Pills + Smooth Settling Cohort Totals */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border bg-background/55 px-5 py-3.5 sm:px-7">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Cohort filter"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = segment === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSegment(opt.id)}
                aria-pressed={active}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-medium transition-[background-color,border-color,color,transform] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'border-accent/55 bg-accent-muted text-accent'
                    : 'border-border bg-surface text-foreground-muted hover-fine:hover:border-border-strong hover-fine:hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 font-mono text-xs tabular-nums">
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Accounts:</dt>
            <dd className="inline font-medium text-foreground">
              <AnimatedMetricValue
                value={aggregate.count}
                formatter={formatWholeCount}
                duration={0.34}
              />
            </dd>
          </div>
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Pre-T0 Net:</dt>
            <dd className="inline font-medium text-foreground">
              <AnimatedMetricValue
                value={aggregate.netPre}
                formatter={formatCurrency}
                duration={0.36}
              />
            </dd>
          </div>
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Returns:</dt>
            <dd className="inline font-medium text-warning">
              <AnimatedMetricValue
                value={aggregate.returnsSum}
                formatter={formatCurrency}
                duration={0.36}
              />
            </dd>
          </div>
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Next 90d Actual:</dt>
            <dd className="inline font-medium text-accent">
              <AnimatedMetricValue
                value={aggregate.post90}
                formatter={formatCurrency}
                duration={0.36}
              />
            </dd>
          </div>
        </dl>
      </div>

      {/* Ledger Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border font-mono text-[11px] text-foreground-subtle">
              <th className="py-2.5 px-5 sm:px-7 font-medium">Buyer</th>
              <th className="py-2.5 px-3 font-medium hidden sm:table-cell">Cadence</th>
              <th className="py-2.5 px-3 font-medium text-right hidden md:table-cell">Recency</th>
              <th className="py-2.5 px-3 font-medium text-right">Pre-T0 Net</th>
              <th className="py-2.5 px-3 font-medium text-right">Next 90d Window</th>
              <th className="py-2.5 px-5 sm:px-7 font-medium text-right w-14">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/75">
            {visibleBuyers.map((buyer) => {
              const isExpanded = expandedId === buyer.customerId
              return (
                <FragmentRow
                  key={buyer.customerId}
                  buyer={buyer}
                  isExpanded={isExpanded}
                  cutoffDay={cutoffDay}
                  onToggle={() => setExpandedId(isExpanded ? '' : buyer.customerId)}
                />
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Ranking Disclosure & Sort Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border bg-background/55 px-5 py-3 sm:px-7">
        <p className="font-mono text-[11px] text-foreground-muted tabular-nums">
          Showing top {visibleBuyers.length} of {filteredBuyers.length} matching buyers
        </p>
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Sort visible sample accounts"
        >
          <span className="font-mono text-[11px] text-foreground-subtle mr-1">Sort by:</span>
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                aria-pressed={active}
                className={cn(
                  'rounded-full border px-2.5 py-1 font-mono text-[11px] transition-[background-color,border-color,color] duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'border-accent/55 bg-accent-muted text-accent font-medium'
                    : 'border-border bg-surface text-foreground-muted hover-fine:hover:border-border-strong hover-fine:hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function FragmentRow({
  buyer,
  isExpanded,
  cutoffDay,
  onToggle,
}: {
  buyer: SampleBuyerSummary
  isExpanded: boolean
  cutoffDay: CutoffDay
  onToggle: () => void
}) {
  return (
    <>
      <tr className="transition-colors duration-150 hover-fine:hover:bg-surface-hover/70">
        <td className="py-3.5 px-5 sm:px-7 text-xs">
          <div className="font-medium text-foreground">{buyer.customerName}</div>
          <div className="font-mono text-[11px] text-foreground-subtle">
            {buyer.customerId} · {buyer.country}
          </div>
        </td>
        <td className="py-3.5 px-3 hidden sm:table-cell">
          <span className="inline-flex items-center rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 font-mono text-[11px] text-foreground-muted">
            {buyer.cadenceLabel}
          </span>
        </td>
        <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-foreground-muted hidden md:table-cell">
          {buyer.recencyDays}d
        </td>
        <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums text-foreground">
          {formatCurrency(buyer.netPreSpend)}
        </td>
        <td className="py-3.5 px-3 text-right font-mono text-xs tabular-nums font-medium text-accent">
          {formatCurrency(buyer.post90dActual)}
        </td>
        <td className="py-3.5 px-5 sm:px-7 text-right">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isExpanded}
            aria-label={
              isExpanded
                ? `Collapse details for ${buyer.customerName}`
                : `Inspect ${buyer.customerName}`
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface-elevated text-foreground-muted transition-[transform,border-color,color] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:border-accent/60 hover-fine:hover:text-foreground active:scale-95 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
                isExpanded && 'rotate-180 text-accent',
              )}
              aria-hidden="true"
            />
          </button>
        </td>
      </tr>
      {isExpanded && (
        <tr className="bg-background/70 border-t-0!">
          <td colSpan={6} className="p-0 border-0">
            <div className="animate-disclosure-enter">
              <div className="min-h-0 overflow-hidden">
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 px-5 py-3.5 sm:px-7 font-mono text-xs tabular-nums border-t border-border/75">
                  <div>
                    <dt className="text-foreground-subtle">Pre-T0 Orders (&le;Day {cutoffDay})</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{buyer.preOrders}</dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Gross Orders</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {formatCurrency(buyer.grossSpend)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Credit Returns</dt>
                    <dd className="mt-0.5 font-medium text-warning">
                      {formatCurrency(buyer.returnsTotal)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Signed Net Pre-T0</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {formatCurrency(buyer.netPreSpend)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
