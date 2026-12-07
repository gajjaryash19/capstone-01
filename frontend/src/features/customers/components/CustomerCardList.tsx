import { memo } from 'react'
import { ChevronRight } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatCurrency, formatDate, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import type { CustomerListItem } from '../types'

interface CustomerCardListProps {
  customers: CustomerListItem[]
  isApiMode?: boolean
  onSelectCustomer: (customer: CustomerListItem) => void
}

function getMobileRiskBadge(risk: string | null) {
  if (!risk) return null
  switch (risk) {
    case 'low':
      return (
        <Badge variant="neutral" dot className="font-mono text-[10px]">
          LOW RISK
        </Badge>
      )
    case 'moderate':
      return (
        <Badge variant="warning" dot className="font-mono text-[10px]">
          MODERATE
        </Badge>
      )
    case 'high':
      return (
        <Badge variant="destructive" dot className="font-mono text-[10px]">
          HIGH RISK
        </Badge>
      )
    default:
      return (
        <Badge variant="neutral" dot className="font-mono text-[10px]">
          {risk.toUpperCase()}
        </Badge>
      )
  }
}

function CustomerCardListComponent({
  customers,
  isApiMode = false,
  onSelectCustomer,
}: CustomerCardListProps) {
  return (
    <div className="space-y-3 sm:hidden">
      {customers.map((customer) => {
        const displayName = customer.name ?? `Customer ${customer.id}`
        const secondaryMeta = customer.company ?? customer.country

        return (
          <div
            key={customer.id}
            onClick={() => onSelectCustomer(customer)}
            onPointerEnter={() => prefetchRoute('customerProfile')}
            className="rounded-lg border border-border bg-card p-4 transition-colors duration-150 hover:border-border-strong cursor-pointer active:bg-surface-elevated/40 select-none"
            tabIndex={0}
            role="button"
            aria-label={`View customer details for ${displayName}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelectCustomer(customer)
              }
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="font-medium text-foreground text-sm truncate">{displayName}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted">
                  <span className="font-mono">{customer.id}</span>
                  {secondaryMeta && (
                    <>
                      <span className="text-border-strong">·</span>
                      <span className="truncate">{secondaryMeta}</span>
                    </>
                  )}
                </div>
              </div>

              {getMobileRiskBadge(customer.churnRisk)}
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-3 rounded-md bg-surface-elevated/40 p-3 text-xs border border-border/60">
              <div>
                <span className="font-mono text-[10px] text-foreground-subtle uppercase tracking-wider block">
                  {isApiMode ? 'Predicted 90d' : 'Predicted CLV'}
                </span>
                <div className="text-xs font-medium text-accent font-mono tabular-nums mt-0.5">
                  {formatCurrency(customer.predictedClv, customer.currency)}
                </div>
              </div>

              <div>
                <span className="font-mono text-[10px] text-foreground-subtle uppercase tracking-wider block">
                  Hist. Net
                </span>
                <div className="text-xs font-medium text-foreground font-mono tabular-nums mt-0.5">
                  {formatCurrency(customer.historicalRevenue, customer.currency)}
                </div>
              </div>

              <div>
                <span className="font-mono text-[10px] text-foreground-subtle uppercase tracking-wider block">
                  Orders / AOV
                </span>
                <div className="text-xs text-foreground-muted font-mono tabular-nums mt-0.5">
                  {formatNumber(customer.totalOrders)} ·{' '}
                  {formatCurrency(customer.averageOrderValue, customer.currency)}
                </div>
              </div>

              <div>
                <span className="font-mono text-[10px] text-foreground-subtle uppercase tracking-wider block">
                  Last Order
                </span>
                <div className="text-xs text-foreground-muted font-mono mt-0.5">
                  {formatDate(customer.lastPurchaseDate)}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-border/60 text-xs">
              <span className="font-mono text-[11px] text-foreground-muted">
                {customer.segment ?? 'No segment'}
              </span>

              <div className="flex items-center gap-1 text-[11px] text-foreground font-medium">
                <span>Inspect Profile</span>
                <ChevronRight className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export const CustomerCardList = memo(CustomerCardListComponent)
export default CustomerCardList
