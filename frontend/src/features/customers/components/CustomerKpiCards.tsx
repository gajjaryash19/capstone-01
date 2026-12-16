import { memo } from 'react'
import { formatCurrency, formatNumber } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { CustomerDirectoryKpiSummary } from '../types'

interface CustomerKpiCardsProps {
  kpis: CustomerDirectoryKpiSummary
  filteredCount?: number
  isFiltered?: boolean
  currency?: string
}

function CustomerKpiCardsComponent({
  kpis,
  filteredCount,
  isFiltered = false,
  currency = 'GBP',
}: CustomerKpiCardsProps) {
  const items: Array<{
    id: string
    title: string
    value: string
    context: string
    accent?: boolean
    warn?: boolean
  }> = [
    {
      id: 'kpi-total-customers',
      title: 'Customers in Snapshot',
      value: formatNumber(kpis.totalCustomers),
      context: isFiltered
        ? `${formatNumber(filteredCount ?? 0)} accounts match active filters`
        : 'Evaluated records in current snapshot',
    },
    {
      id: 'kpi-avg-clv',
      title: 'Avg. Expected 90d Spend',
      value: formatCurrency(kpis.averageClv, currency),
      context: 'Mean 90-day signed net-revenue forecast',
      accent: true,
    },
  ]

  if (isFiltered && filteredCount !== undefined) {
    items.push({
      id: 'kpi-filtered-count',
      title: 'Filtered Selection',
      value: formatNumber(filteredCount),
      context: 'Accounts matching search and active criteria',
    })
  }

  if (kpis.highValueCustomers !== null) {
    items.push({
      id: 'kpi-high-value',
      title: 'High-Value Accounts',
      value: formatNumber(kpis.highValueCustomers),
      context: 'Flagged high-value cohort',
    })
  }

  if (kpis.atRiskCustomers !== null) {
    items.push({
      id: 'kpi-at-risk',
      title: 'At-Risk Accounts (Rule-Based)',
      value: formatNumber(kpis.atRiskCustomers),
      context: 'Rule-based RFM risk tier active',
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
        'grid grid-cols-1 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-xl border border-border bg-card shadow-xs overflow-hidden min-w-0',
        gridColsClass,
      )}
    >
      {items.map((item, idx) => (
        <div
          key={item.id}
          className={cn(
            'p-4 sm:p-5 flex flex-col justify-between min-w-0',
            items.length >= 4 && idx >= 2 && 'sm:border-t sm:border-border lg:border-t-0',
          )}
        >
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

          <div className="mt-2.5 font-display text-2xl sm:text-[1.75rem] font-semibold tracking-[-0.025em] tabular-nums text-foreground">
            {item.value}
          </div>

          <div className="mt-2 text-xs text-foreground-muted">{item.context}</div>
        </div>
      ))}
    </div>
  )
}

export const CustomerKpiCards = memo(CustomerKpiCardsComponent)
export default CustomerKpiCards
