import { memo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatCurrency, formatDate, formatNumber } from '@/lib/formatters'
import { prefetchCustomerProfile } from '@/lib/router/workspacePrefetch'
import type { CustomerListItem } from '../types'

interface CustomerCardListProps {
  customers: CustomerListItem[]
  onSelectCustomer: (customer: CustomerListItem) => void
  onPreviewCustomer?: (customer: CustomerListItem) => void
}

function getMobileRiskBadge(risk: string | null) {
  if (!risk) return null
  switch (risk) {
    case 'low':
      return (
        <Badge variant="success" dot className="text-xs">
          Low Risk
        </Badge>
      )
    case 'moderate':
      return (
        <Badge variant="warning" dot className="text-xs">
          Moderate
        </Badge>
      )
    case 'high':
      return (
        <Badge variant="destructive" dot className="text-xs">
          High Risk
        </Badge>
      )
    default:
      return (
        <Badge variant="neutral" dot className="text-xs capitalize">
          {risk}
        </Badge>
      )
  }
}

function CustomerCardListComponent({
  customers,
  onSelectCustomer,
  onPreviewCustomer,
}: CustomerCardListProps) {
  const queryClient = useQueryClient()

  return (
    <div className="space-y-3 sm:hidden">
      {customers.map((customer) => {
        const displayName = customer.name ?? `Customer ${customer.id}`
        const secondaryMeta = customer.company ?? customer.country

        return (
          <div
            key={customer.id}
            onClick={() => onSelectCustomer(customer)}
            onPointerEnter={() => prefetchCustomerProfile(queryClient, customer.id)}
            onFocus={() => prefetchCustomerProfile(queryClient, customer.id)}
            className="rounded-lg border border-border bg-card p-4 transition-colors duration-150 hover-fine:hover:border-border-strong cursor-pointer active:bg-surface-elevated/50 outline-hidden focus-visible:ring-2 focus-visible:ring-ring select-none"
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
                <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted tabular-nums">
                  <span className="font-mono">{customer.id}</span>
                  {secondaryMeta && (
                    <>
                      <span className="text-border-strong" aria-hidden="true">
                        ·
                      </span>
                      <span className="truncate">{secondaryMeta}</span>
                    </>
                  )}
                </div>
              </div>

              {getMobileRiskBadge(customer.churnRisk)}
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-3 rounded-lg bg-surface-elevated/55 p-3 text-xs border border-border/75">
              <div>
                <span className="text-xs font-medium text-foreground-subtle block">
                  Expected 90d
                </span>
                <div className="text-xs font-semibold text-accent font-mono tabular-nums mt-0.5">
                  {formatCurrency(customer.predictedClv, customer.currency)}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-foreground-subtle block">Hist. Net</span>
                <div className="text-xs font-semibold text-foreground font-mono tabular-nums mt-0.5">
                  {formatCurrency(customer.historicalRevenue, customer.currency)}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-foreground-subtle block">
                  Orders / AOV
                </span>
                <div className="text-xs text-foreground-muted font-mono tabular-nums mt-0.5">
                  {formatNumber(customer.totalOrders)} ·{' '}
                  {formatCurrency(customer.averageOrderValue, customer.currency)}
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-foreground-subtle block">Last Order</span>
                <div className="text-xs text-foreground-muted font-mono tabular-nums mt-0.5">
                  {formatDate(customer.lastPurchaseDate)}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-border/60 text-xs">
              <span className="font-mono text-[11px] text-foreground-muted">
                {customer.segment ?? 'No segment'}
              </span>

              <div className="flex items-center gap-2">
                {onPreviewCustomer && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onPreviewCustomer(customer)
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation()
                      }
                    }}
                    aria-label={`Quick inspect ${displayName}`}
                    className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 text-[11px] font-medium text-foreground-muted transition-colors hover:border-border-strong hover:text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Plus className="h-3 w-3 text-accent" aria-hidden="true" />
                    <span>Quick inspect</span>
                  </button>
                )}

                <div className="flex items-center gap-1 text-[11px] text-foreground font-medium">
                  <span>Inspect Profile</span>
                  <ChevronRight className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
                </div>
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
