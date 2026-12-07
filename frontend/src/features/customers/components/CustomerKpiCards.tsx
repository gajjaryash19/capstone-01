import { memo } from 'react'
import { formatCurrency, formatNumber } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { CustomerDirectoryKpiSummary } from '../types'

interface CustomerKpiCardsProps {
  kpis: CustomerDirectoryKpiSummary
  filteredCount?: number
  isFiltered?: boolean
  currency?: string
  isApiMode?: boolean
}

function CustomerKpiCardsComponent({
  kpis,
  filteredCount,
  isFiltered = false,
  currency = 'USD',
  isApiMode = false,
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
        : isApiMode
          ? 'Evaluated records in current snapshot'
          : 'Total active customer accounts',
    },
    {
      id: 'kpi-avg-clv',
      title: isApiMode ? 'Avg. Predicted 90d Revenue' : 'Average Predicted CLV',
      value: formatCurrency(kpis.averageClv, currency),
      context: isApiMode
        ? 'Mean model forecast across scored accounts'
        : 'Mean lifetime value across cohort',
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
      context: isApiMode ? 'Flagged high-value cohort' : 'Predicted CLV >= $10,000',
    })
  }

  if (kpis.atRiskCustomers !== null) {
    items.push({
      id: 'kpi-at-risk',
      title: 'At-Risk Accounts',
      value: formatNumber(kpis.atRiskCustomers),
      context: isApiMode ? 'Pipeline risk score present' : '>65% estimated churn risk',
      warn: kpis.atRiskCustomers > 0,
    })
  }

  const gridColsClass =
    items.length >= 4
      ? 'sm:grid-cols-2 lg:grid-cols-4'
      : items.length === 3
        ? 'sm:grid-cols-3'
        : 'sm:grid-cols-2'

  return (
    <div
      className={cn(
        'grid grid-cols-1 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-card overflow-hidden min-w-0',
        gridColsClass,
      )}
    >
      {items.map((item) => (
        <div key={item.id} className="p-4 sm:p-5 flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'font-mono text-[10px] uppercase tracking-[0.16em]',
                item.accent ? 'text-accent' : 'text-foreground-subtle',
              )}
            >
              {item.title}
            </span>
            {item.warn && (
              <span className="font-mono text-[10px] uppercase tracking-wider text-warning">
                Review
              </span>
            )}
          </div>

          <div className="mt-2.5 text-2xl sm:text-[1.75rem] font-medium tracking-tight tabular-nums font-mono text-foreground">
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
