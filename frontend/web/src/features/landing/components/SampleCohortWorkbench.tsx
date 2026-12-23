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
      className="border-t border-b border-border-strong"
      aria-label="Interactive sample cohort and cutoff preview"
    >
      {/* Open Control Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-border py-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="text-sm font-medium text-foreground">Sample cohort</span>
            <span className="text-xs text-foreground-subtle">40 buyers</span>
          </div>
          <p className="text-sm text-foreground-muted">
            Change the cutoff day to compare past net spend against the next 90 days of real orders.
          </p>
        </div>

        <div
          role="group"
          aria-label="Cutoff day split"
          className="inline-flex items-center gap-1 rounded-full border border-border p-1"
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
                  'rounded-full px-3.5 py-1.5 text-xs tabular-nums transition-[background-color,color] duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-foreground text-background font-medium'
                    : 'text-foreground-muted hover:text-foreground',
                )}
              >
                Day {day}
              </button>
            )
          })}
        </div>
      </div>

      {/* Filter Row + Live Count-Up Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 border-b border-border py-5">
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
                  'pb-1 border-b text-sm transition-colors duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs',
                  active
                    ? 'border-accent text-foreground'
                    : 'border-transparent text-foreground-muted hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            )
          })}
        </div>

        <dl className="flex flex-wrap items-center gap-x-7 gap-y-2 text-xs tabular-nums">
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Accounts</dt>
            <dd className="inline text-sm text-foreground">
              <AnimatedMetricValue
                value={aggregate.count}
                formatter={formatWholeCount}
                duration={0.34}
              />
            </dd>
          </div>
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Past Net</dt>
            <dd className="inline text-sm text-foreground">
              <AnimatedMetricValue
                value={aggregate.netPre}
                formatter={formatCurrency}
                duration={0.36}
              />
            </dd>
          </div>
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Returns</dt>
            <dd className="inline text-sm text-warning">
              <AnimatedMetricValue
                value={aggregate.returnsSum}
                formatter={formatCurrency}
                duration={0.36}
              />
            </dd>
          </div>
          <div>
            <dt className="inline text-foreground-subtle mr-1.5">Next 90d</dt>
            <dd className="inline text-sm text-accent">
              <AnimatedMetricValue
                value={aggregate.post90}
                formatter={formatCurrency}
                duration={0.36}
              />
            </dd>
          </div>
        </dl>
      </div>

      {/* Open Hairline Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border text-xs text-foreground-subtle">
              <th className="py-3.5 pr-4 font-normal">Buyer</th>
              <th className="py-3.5 px-3 font-normal hidden sm:table-cell">Cadence</th>
              <th className="py-3.5 px-3 font-normal text-right hidden md:table-cell">
                Last Order
              </th>
              <th className="py-3.5 px-3 font-normal text-right">Past Spend (Net)</th>
              <th className="py-3.5 px-3 font-normal text-right">Next 90d Actual</th>
              <th className="py-3.5 pl-4 font-normal text-right w-14">Inspect</th>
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
                  onToggle={() => setExpandedId(isExpanded ? '' : buyer.customerId)}
                />
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Quiet Sort & Range Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border py-4">
        <p className="text-xs text-foreground-muted tabular-nums">
          Top {visibleBuyers.length} of {filteredBuyers.length} buyers
        </p>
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
                  'text-xs transition-colors duration-150 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs',
                  active ? 'text-accent' : 'text-foreground-muted hover:text-foreground',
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
      <tr className="transition-colors duration-150 hover-fine:hover:bg-background/40">
        <td className="py-4 pr-4 text-sm">
          <div className="text-foreground">{buyer.customerName}</div>
          <div className="text-xs text-foreground-subtle">
            {buyer.customerId} · {buyer.country}
          </div>
        </td>
        <td className="py-4 px-3 hidden sm:table-cell text-xs text-foreground-muted">
          {buyer.cadenceLabel}
        </td>
        <td className="py-4 px-3 text-right text-sm tabular-nums text-foreground-muted hidden md:table-cell">
          {buyer.recencyDays}d
        </td>
        <td className="py-4 px-3 text-right text-sm tabular-nums text-foreground">
          {formatCurrency(buyer.netPreSpend)}
        </td>
        <td className="py-4 px-3 text-right text-sm tabular-nums text-accent">
          {formatCurrency(buyer.post90dActual)}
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
            className="inline-flex h-8 w-8 items-center justify-center text-foreground-muted transition-colors hover-fine:hover:text-foreground cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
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
      {isExpanded && (
        <tr className="bg-background/35 border-t-0!">
          <td colSpan={6} className="p-0 border-0">
            <div className="animate-disclosure-enter">
              <div className="min-h-0 overflow-hidden">
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-4 px-4 text-xs tabular-nums border-t border-border/60">
                  <div>
                    <dt className="text-foreground-subtle">Orders (&le;Day {cutoffDay})</dt>
                    <dd className="mt-1 text-sm text-foreground">{buyer.preOrders}</dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Total Orders</dt>
                    <dd className="mt-1 text-sm text-foreground">
                      {formatCurrency(buyer.grossSpend)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Returns</dt>
                    <dd className="mt-1 text-sm text-warning">
                      {formatCurrency(buyer.returnsTotal)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-foreground-subtle">Past Spend (Net)</dt>
                    <dd className="mt-1 text-sm text-foreground">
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
