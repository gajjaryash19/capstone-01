import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { ArrowUpRight, X } from 'lucide-react'
import { analyticsService } from '@/services/analytics'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DURATION, EASINGS } from '@/styles/motion'

export interface QuickInspectTarget {
  id: string
  name: string | null
  company?: string | null
  country?: string | null
  segment?: string | null
  predictedClv: number | null
  historicalRevenue: number | null
  totalOrders: number | null
  averageOrderValue: number | null
  lastPurchaseDate: string | null
  churnRisk: string | null
}

export interface CustomerQuickInspectDrawerProps {
  customer: QuickInspectTarget | null
  currency: string
  fromSearch?: string
  onClose: () => void
}

function getRiskVariant(risk: string | null) {
  if (risk === 'low') return 'success' as const
  if (risk === 'moderate') return 'warning' as const
  if (risk === 'high') return 'destructive' as const
  return 'neutral' as const
}

export function CustomerQuickInspectDrawer({
  customer,
  currency,
  fromSearch,
  onClose,
}: CustomerQuickInspectDrawerProps) {
  const reduceMotion = Boolean(useReducedMotion())

  return (
    <AnimatePresence>
      {customer && (
        <QuickInspectPanel
          key={customer.id}
          customer={customer}
          currency={currency}
          fromSearch={fromSearch}
          reduceMotion={reduceMotion}
          onClose={onClose}
        />
      )}
    </AnimatePresence>
  )
}

function QuickInspectPanel({
  customer,
  currency,
  fromSearch,
  reduceMotion,
  onClose,
}: {
  customer: QuickInspectTarget
  currency: string
  fromSearch?: string
  reduceMotion: boolean
  onClose: () => void
}) {
  const closeBtnRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const detailQuery = useQuery({
    queryKey: ['analytics', 'customer', customer.id],
    queryFn: () => analyticsService.getCustomer(customer.id),
    enabled: Boolean(customer.id),
    staleTime: 30_000,
  })

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null
    requestAnimationFrame(() => closeBtnRef.current?.focus())

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        requestAnimationFrame(() => previousFocusRef.current?.focus?.())
        return
      }
      if (e.key === 'Tab' && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        )
        if (!focusables.length) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [customer.id, onClose])

  const detail = detailQuery.data
  const displayName = detail?.name ?? customer.name ?? `Customer ${customer.id}`
  const profileHref = `/app/customers/${encodeURIComponent(customer.id)}`
  const pred90 = detail?.prediction?.predicted90dRevenue ?? customer.predictedClv
  const histNet = detail?.historicalRevenue ?? customer.historicalRevenue
  const orders = detail?.totalOrders ?? customer.totalOrders
  const aov = detail?.averageOrderValue ?? customer.averageOrderValue
  const risk = detail?.churnRisk ?? customer.churnRisk
  const segment = detail?.segment ?? customer.segment

  return (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.01 : DURATION.fast, ease: EASINGS.out }}
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose()
          requestAnimationFrame(() => previousFocusRef.current?.focus?.())
        }
      }}
    >
      <m.div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Quick inspect for ${displayName}`}
        initial={reduceMotion ? false : { x: '100%' }}
        animate={{ x: 0 }}
        exit={reduceMotion ? undefined : { x: '100%' }}
        transition={{
          duration: reduceMotion ? 0.01 : DURATION.drawer,
          ease: EASINGS.drawer,
        }}
        className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto overscroll-contain border-l border-border-strong bg-surface p-6 text-foreground shadow-popover will-change-transform"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-accent">{customer.id}</span>
                {segment && (
                  <span className="rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                    {segment}
                  </span>
                )}
              </div>
              <h2 className="font-sans text-xl font-semibold tracking-tight text-foreground truncate">
                {displayName}
              </h2>
              <p className="text-xs text-foreground-muted">
                {[detail?.company ?? customer.company, detail?.country ?? customer.country]
                  .filter(Boolean)
                  .join(' · ') || 'Customer ledger record'}
              </p>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              onClick={() => {
                onClose()
                requestAnimationFrame(() => previousFocusRef.current?.focus?.())
              }}
              aria-label="Close quick inspect"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-elevated text-foreground-muted transition-[border-color,color,transform] duration-150 hover-fine:hover:border-border-strong hover-fine:hover:text-foreground active:scale-95 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Primary Forecast vs Net Spend */}
          <div className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-surface-elevated">
            <div className="p-4 space-y-1">
              <div className="text-[11px] text-foreground-subtle">Expected 90d Revenue</div>
              <div className="font-mono text-lg font-semibold tabular-nums text-accent">
                {formatCurrency(pred90, currency)}
              </div>
            </div>
            <div className="p-4 space-y-1">
              <div className="text-[11px] text-foreground-subtle">Historical Signed Net</div>
              <div className="font-mono text-lg font-semibold tabular-nums text-foreground">
                {formatCurrency(histNet, currency)}
              </div>
            </div>
          </div>

          {/* Detailed RFM & Risk Signals */}
          <div className="rounded-xl border border-border bg-surface-elevated/65 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border/75 pb-2">
              <span className="font-mono text-[11px] text-foreground-subtle">
                Pre-Cutoff Signals
              </span>
              {risk ? (
                <Badge variant={getRiskVariant(risk)} dot className="capitalize">
                  {risk} risk
                </Badge>
              ) : (
                <span className="font-mono text-[11px] text-foreground-subtle">Risk —</span>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-4 text-xs tabular-nums">
              <div>
                <dt className="text-foreground-subtle">Order Count</dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {formatNumber(orders)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Avg Order Value</dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {formatCurrency(aov, currency)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Recency Days</dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {detail?.rfm?.recencyDays !== undefined ? `${detail.rfm.recencyDays}d` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Last Order</dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {formatDate(detail?.lastPurchaseDate ?? customer.lastPurchaseDate)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Rule P(Active)</dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {detail?.rfm?.pActive !== null && detail?.rfm?.pActive !== undefined
                    ? formatPercent(detail.rfm.pActive * 100)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Cutoff Date</dt>
                <dd className="mt-0.5 font-mono font-medium text-foreground">
                  {formatDate(detail?.prediction?.cutoffDate ?? null)}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="pt-6 border-t border-border flex items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button asChild size="sm">
            <Link
              to={profileHref}
              state={fromSearch ? { fromSearch } : undefined}
              onPointerEnter={() => prefetchRoute('customerProfile')}
            >
              <span>Open Full Profile</span>
              <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </m.div>
    </m.div>
  )
}
