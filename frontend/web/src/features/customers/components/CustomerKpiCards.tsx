import { memo } from 'react'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { formatCurrency, formatNumber } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { CustomerDirectoryKpiSummary } from '../types'

interface CustomerKpiCardsProps {
  kpis: CustomerDirectoryKpiSummary
  filteredCount?: number
  isFiltered?: boolean
  currency?: string
}

const formatCount = (v: number | null | undefined) =>
  formatNumber(v !== null && v !== undefined ? Math.round(v) : null)

function CustomerKpiCardsComponent({
  kpis,
  filteredCount,
  isFiltered = false,
  currency = 'GBP',
}: CustomerKpiCardsProps) {
  const items: Array<{
    id: string
    title: string
    value: number | null | undefined
    formatter: (v: number | null | undefined) => string
    context: string
    accent?: boolean
    warn?: boolean
  }> = [
    {
      id: 'kpi-total-customers',
      title: 'Total Customers',
      value: kpis.totalCustomers,
      formatter: formatCount,
      context: isFiltered
        ? `${formatNumber(filteredCount ?? 0)} match your filters`
        : 'All buyers in this file',
    },
    {
      id: 'kpi-avg-clv',
      title: 'Avg. Next 90 Days',
      value: kpis.averageClv,
      formatter: (v) => formatCurrency(v, currency),
      context: 'Typical expected sales (after returns)',
      accent: true,
    },
  ]

  if (isFiltered && filteredCount !== undefined) {
    items.push({
      id: 'kpi-filtered-count',
      title: 'Showing Now',
      value: filteredCount,
      formatter: formatCount,
      context: 'Customers matching your search',
    })
  }

  if (kpis.highValueCustomers !== null) {
    items.push({
      id: 'kpi-high-value',
      title: 'Top Customers',
      value: kpis.highValueCustomers,
      formatter: formatCount,
      context: 'Your highest-value buyers',
    })
  }

  if (kpis.atRiskCustomers !== null) {
    items.push({
      id: 'kpi-at-risk',
      title: 'At Risk (Simple Rules)',
      value: kpis.atRiskCustomers,
      formatter: formatCount,
      context: 'Flagged by order gap & spend rules',
      warn: kpis.atRiskCustomers > 0,
    })
  }

  const gridColsClass =
    items.length >= 5
      ? 'sm:grid-cols-2 lg:grid-cols-5'
      : items.length === 4
        ? 'sm:grid-cols-2 lg:grid-cols-4'
        : items.length === 3
          ? 'sm:grid-cols-3'
          : 'sm:grid-cols-2'

  return (
    <div
      className={cn(
        'grid grid-cols-1 divide-y sm:divide-y-0 sm:divide-x divide-border/80 rounded-2xl border border-border/85 bg-card shadow-xs overflow-hidden min-w-0',
        gridColsClass,
      )}
    >
      {items.map((item, idx) => (
        <div
          key={item.id}
          className={cn(
            'relative p-5 sm:p-6 flex flex-col justify-between min-w-0',
            items.length >= 4 && idx >= 2 && 'sm:border-t sm:border-border/80 lg:border-t-0',
          )}
        >
          {item.accent && (
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />
          )}
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'text-xs font-medium',
                item.accent ? 'text-accent' : 'text-foreground-subtle',
              )}
            >
              {item.title}
            </span>
            {item.warn && <span className="text-xs font-medium text-warning">Review</span>}
          </div>

          <div className="mt-3 font-sans text-2xl sm:text-[1.9rem] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
            <AnimatedMetricValue value={item.value} formatter={item.formatter} />
          </div>

          <div className="mt-2 text-xs text-foreground-muted">{item.context}</div>
        </div>
      ))}
    </div>
  )
}

export const CustomerKpiCards = memo(CustomerKpiCardsComponent)
export default CustomerKpiCards
