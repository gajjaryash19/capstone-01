import { useMemo, type ReactNode } from 'react'
import { useLocation, useParams, useNavigate } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import { analyticsService } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { GlossaryTerm } from '@/components/ui/GlossaryTerm'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import { useChartTheme } from '@/hooks/useChartTheme'
import {
  formatCompactAxisTick,
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
} from '@/lib/formatters'
import { getChartAnimationProps } from '@/styles/motion'

interface MetricBarDatum {
  metric: string
  amount: number
}

function AccountComparisonTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean
  payload?: Array<{ payload?: MetricBarDatum }>
  currency: string
}) {
  if (!active || !payload || payload.length === 0) return null
  const datum = payload[0]?.payload
  if (!datum) return null
  return (
    <div className="rounded-md border border-border bg-popover p-2.5 text-xs text-popover-foreground shadow-sm">
      <div className="font-medium text-foreground">{datum.metric}</div>
      <div className="mt-1 font-mono font-semibold tabular-nums text-accent">
        {formatCurrency(datum.amount, currency)}
      </div>
    </div>
  )
}

export function LiveCustomerProfileView() {
  const { customerId } = useParams<{ customerId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const fromSearch = (location.state as { fromSearch?: string } | null)?.fromSearch ?? ''
  const backToCustomersHref = `/app/customers${fromSearch}`
  const shouldReduceMotion = useReducedMotion()
  const chartHex = useChartTheme()
  const datasetId = useActiveDatasetId()

  const query = useQuery({
    queryKey: datasetId
      ? ['analytics', 'customer', customerId, datasetId]
      : ['analytics', 'customer', customerId],
    queryFn: () => analyticsService.getCustomer(customerId ?? '', datasetId),
    enabled: Boolean(customerId),
  })

  const summaryQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary('all', datasetId),
  })

  const customer = query.data
  const currency = summaryQuery.data?.currency ?? 'GBP'

  const chartSeries = useMemo<MetricBarDatum[]>(() => {
    if (!customer) return []
    const pts: MetricBarDatum[] = []
    if (customer.historicalRevenue !== null) {
      pts.push({ metric: 'Historical Net', amount: customer.historicalRevenue })
    }
    if (customer.averageOrderValue !== null) {
      pts.push({ metric: 'Avg Order Value', amount: customer.averageOrderValue })
    }
    if (customer.prediction?.predicted90dRevenue !== undefined && customer.prediction !== null) {
      pts.push({ metric: 'Predicted 90d', amount: customer.prediction.predicted90dRevenue })
    }
    return pts
  }, [customer])

  if (!customerId) {
    return <p className="p-6 text-sm text-muted-foreground">No customer ID was provided.</p>
  }

  if (query.isPending) {
    return <LoadingState message="Loading customer record…" />
  }

  if (query.error || !customer) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Customer record unavailable"
          description={`Requested customer ID: ${customerId}`}
          actions={
            <Button variant="outline" size="sm" onClick={() => navigate(backToCustomersHref)}>
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
              Back to Customers
            </Button>
          }
        />
        <ErrorState
          title="Unable to load customer record"
          message={
            query.error instanceof Error
              ? query.error.message
              : 'No customer record was returned by the API.'
          }
          onRetry={() => void query.refetch()}
        />
      </div>
    )
  }

  const profileRows: Array<[string, ReactNode]> = [
    ['Customer ID', customer.id],
    ['Country', customer.country ?? '—'],
    ['Company', customer.company ?? '—'],
    [
      'Email',
      customer.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim()) ? (
        <a
          href={`mailto:${customer.email.trim()}`}
          className="text-accent hover:underline underline-offset-2"
        >
          {customer.email.trim()}
        </a>
      ) : (
        (customer.email ?? '—')
      ),
    ],
    ['Source segment', customer.segment ?? '—'],
    ['Status', customer.status ?? '—'],
    ['First order', formatDate(customer.joinedDate)],
    ['Last order', formatDate(customer.lastPurchaseDate)],
    [
      'Days since last order (recency)',
      customer.rfm ? `${formatNumber(customer.rfm.recencyDays)} days` : '—',
    ],
    ['Snapshot cutoff date', formatDate(customer.rfm?.snapshotDate)],
    ['Risk tier (rule-based)', customer.churnRisk ?? 'Not scored'],
    [
      'Stop-buying risk % (rule-based)',
      customer.churnProbability === null
        ? 'Not scored'
        : formatPercent(customer.churnProbability * 100),
    ],
    [
      'Chance still buying (rule-based)',
      customer.rfm?.pActive === null || customer.rfm?.pActive === undefined
        ? 'Not scored'
        : formatPercent(customer.rfm.pActive * 100),
    ],
  ]

  const chartMotion = getChartAnimationProps(shouldReduceMotion)

  return (
    <div className="space-y-6 min-w-0">
      <div>
        <PageHeader
          title={customer.name ?? `Customer ${customer.id}`}
          description={`Account ${customer.id}. All money totals include returns and are shown in ${currency}.`}
          badge={<Badge variant="neutral">{customer.country ?? 'Live Account'}</Badge>}
          actions={
            <div className="flex items-center gap-3">
              <KnownLimitationsLink />
              <Button variant="outline" size="sm" onClick={() => navigate(backToCustomersHref)}>
                <ArrowLeft className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                All Customers
              </Button>
            </div>
          }
        />
      </div>

      {/* Unified Segmented KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-accent">
            <GlossaryTerm termKey="expected_90d" label="Expected Spend (Next 90 Days)" />
          </div>
          <div className="font-sans text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            <AnimatedMetricValue
              value={customer.prediction?.predicted90dRevenue ?? null}
              formatter={(v) => formatCurrency(v, currency)}
            />
          </div>
          <div className="text-xs text-foreground-muted">
            90-day sales forecast (returns included)
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-foreground-subtle">Historical Net Revenue</div>
          <div className="font-sans text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            <AnimatedMetricValue
              value={customer.historicalRevenue}
              formatter={(v) => formatCurrency(v, currency)}
            />
          </div>
          <div className="text-xs text-foreground-muted">Total past spend minus returns</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-foreground-subtle">Purchase Frequency</div>
          <div className="font-sans text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            <AnimatedMetricValue
              value={customer.rfm?.frequency ?? customer.totalOrders}
              formatter={(v) => formatNumber(v !== null && v !== undefined ? Math.round(v) : null)}
            />
          </div>
          <div className="text-xs text-foreground-muted">
            Avg. order value: {formatCurrency(customer.averageOrderValue, currency)}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="text-xs font-medium text-foreground-subtle">Recency at Cutoff</div>
          <div className="font-sans text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            {customer.rfm?.recencyDays !== undefined && customer.rfm?.recencyDays !== null
              ? `${formatNumber(customer.rfm.recencyDays)}d`
              : '—'}
          </div>
          <div className="text-xs text-foreground-muted">
            Last purchase: {formatDate(customer.lastPurchaseDate)}
          </div>
        </div>
      </div>

      {/* Plain-Language Forecast Drivers & Spend Range */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-w-0">
        <Card className="lg:col-span-7 p-4 sm:p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-foreground">
              Why this forecast looks like this
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {customer.prediction?.insufficientHistory && (
                <Badge variant="warning">Limited history (&lt;2 orders)</Badge>
              )}
              <Badge variant="neutral">
                {customer.prediction?.drivers && customer.prediction.drivers.length > 0
                  ? 'Main reasons behind this estimate'
                  : 'From customer order history'}
              </Badge>
            </div>
          </div>
          <p className="text-xs text-foreground-muted leading-relaxed">
            {(() => {
              const orders = customer.totalOrders ?? 0
              const hist = customer.historicalRevenue
              const aov = customer.averageOrderValue
              const recency = customer.rfm?.recencyDays
              const parts: string[] = [
                `Placed ${formatNumber(orders)} ${orders === 1 ? 'order' : 'orders'}${hist !== null ? ` (${formatCurrency(hist, currency)} net total)` : ''}.`,
              ]
              if (aov !== null) {
                parts.push(`Typical order size is ${formatCurrency(aov, currency)}.`)
              }
              if (recency !== undefined) {
                parts.push(`Last ordered ${formatNumber(recency)} days before the cutoff date.`)
              }
              if (customer.churnRisk === 'high') {
                parts.push(
                  'Risk tier is high because it has been a long time since their last order.',
                )
              } else if (customer.churnRisk === 'low') {
                parts.push('Still active compared with past buying cadence.')
              }
              if (hist !== null && hist < 0) {
                parts.push('Net spend is negative because returns exceeded purchases.')
              }
              if (customer.prediction?.insufficientHistory) {
                parts.push('Not enough order history yet — treat forecast as indicative only.')
              }
              return parts.join(' ')
            })()}
          </p>
          {customer.prediction?.drivers && customer.prediction.drivers.length > 0 && (
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-border/60">
              {customer.prediction.drivers.map((driver) => (
                <li
                  key={driver.feature}
                  className="rounded-md border border-border/70 bg-surface-elevated/35 px-2.5 py-2 text-[11px] space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-medium text-foreground capitalize truncate">
                      {driver.label}
                    </span>
                    <Badge
                      variant={
                        driver.direction === 'up'
                          ? 'success'
                          : driver.direction === 'down'
                            ? 'warning'
                            : 'neutral'
                      }
                    >
                      {driver.direction === 'up'
                        ? 'Higher'
                        : driver.direction === 'down'
                          ? 'Lower'
                          : 'Median'}
                    </Badge>
                  </div>
                  <div className="font-mono text-foreground-muted tabular-nums">
                    {formatNumber(driver.value)} (median {formatNumber(driver.cohortMedian)})
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-5 p-4 sm:p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-foreground">
              Expected Spend Range ({customer.prediction?.horizonDays ?? 90} Days)
            </h2>
            <Badge variant="accent">
              {customer.prediction?.confidenceLow !== null &&
              customer.prediction?.confidenceLow !== undefined &&
              customer.prediction?.confidenceHigh !== null &&
              customer.prediction?.confidenceHigh !== undefined
                ? 'Range interval'
                : 'Point estimate'}
            </Badge>
          </div>
          {customer.prediction ? (
            customer.prediction.confidenceLow !== null &&
            customer.prediction.confidenceHigh !== null ? (
              <p className="text-xs text-foreground-muted leading-relaxed">
                Expected range:{' '}
                <span className="font-mono font-medium text-foreground">
                  {formatCurrency(customer.prediction.confidenceLow, currency)}
                </span>{' '}
                to{' '}
                <span className="font-mono font-medium text-foreground">
                  {formatCurrency(customer.prediction.confidenceHigh, currency)}
                </span>{' '}
                around the point estimate of{' '}
                <span className="font-mono text-accent">
                  {formatCurrency(customer.prediction.predicted90dRevenue, currency)}
                </span>
                .
              </p>
            ) : (
              <p className="text-xs text-foreground-muted leading-relaxed">
                {`Single-point estimate only (${formatCurrency(customer.prediction.predicted90dRevenue, currency)}). Treat individual customer numbers as rough guides — actual future orders vary.`}
              </p>
            )
          ) : (
            <p className="text-xs text-foreground-muted">
              No forward prediction record exists for this customer in the latest snapshot.
            </p>
          )}
        </Card>
      </div>

      {/* Real Measured Comparison Chart & Model Prediction Spec */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-w-0">
        <Card className="lg:col-span-7 p-5 space-y-4 min-w-0">
          <div className="space-y-1 border-b border-border/70 pb-3">
            <h2 className="text-sm font-medium text-foreground">Value Profile Comparison</h2>
            <p className="text-xs text-foreground-muted">
              Measured historical net revenue and average order value versus predicted 90-day
              horizon in {currency}.
            </p>
          </div>

          {chartSeries.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-surface-elevated/40 text-xs">
              <div className="px-3 py-2 space-y-0.5 min-w-0">
                <div className="text-[11px] text-foreground-subtle truncate">90d / Hist. Ratio</div>
                <div className="font-mono font-medium tabular-nums text-accent">
                  {customer.historicalRevenue !== null &&
                  customer.historicalRevenue > 0 &&
                  customer.prediction
                    ? formatPercent(
                        (customer.prediction.predicted90dRevenue / customer.historicalRevenue) *
                          100,
                      )
                    : '—'}
                </div>
              </div>
              <div className="px-3 py-2 space-y-0.5 min-w-0">
                <div className="text-[11px] text-foreground-subtle truncate">AOV Share of Net</div>
                <div className="font-mono font-medium tabular-nums text-foreground">
                  {customer.historicalRevenue !== null &&
                  customer.historicalRevenue > 0 &&
                  customer.averageOrderValue !== null
                    ? formatPercent((customer.averageOrderValue / customer.historicalRevenue) * 100)
                    : '—'}
                </div>
              </div>
              <div className="px-3 py-2 space-y-0.5 min-w-0">
                <div className="text-[11px] text-foreground-subtle truncate">
                  90-Day vs. Past Spend
                </div>
                <div className="font-mono font-medium tabular-nums text-foreground">
                  {customer.historicalRevenue !== null && customer.prediction
                    ? formatCurrency(
                        customer.prediction.predicted90dRevenue - customer.historicalRevenue,
                        currency,
                      )
                    : '—'}
                </div>
              </div>
            </div>
          )}

          {chartSeries.length > 0 ? (
            <div
              className="h-56 w-full min-w-0"
              role="img"
              aria-label="Bar chart comparing customer historical net revenue, average order value, and predicted 90-day revenue"
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={100}>
                <BarChart data={chartSeries} margin={{ top: 10, right: 16, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartHex.grid} vertical={false} />
                  <ReferenceLine y={0} stroke={chartHex.grid} />
                  <XAxis
                    dataKey="metric"
                    stroke={chartHex.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: chartHex.grid }}
                  />
                  <YAxis
                    stroke={chartHex.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatCompactAxisTick}
                  />
                  <Tooltip
                    content={<AccountComparisonTooltip currency={currency} />}
                    cursor={{ fill: chartHex.cursor }}
                  />
                  <Bar
                    dataKey="amount"
                    name={`Amount (${currency})`}
                    fill={chartHex.series2}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={48}
                    {...chartMotion}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-foreground-muted py-8 text-center">
              Insufficient numeric revenue metrics recorded for chart rendering.
            </p>
          )}
        </Card>

        <Card className="lg:col-span-5 p-5 space-y-4">
          <div className="space-y-1 border-b border-border/70 pb-3">
            <h2 className="text-sm font-medium text-foreground">90-Day Forecast Details</h2>
            <p className="text-xs text-foreground-muted">
              Model run and date range used to calculate this estimate.
            </p>
          </div>

          {customer.prediction ? (
            <dl className="grid grid-cols-2 gap-4 text-xs pt-1">
              <div>
                <dt className="text-foreground-subtle">Model Version</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {customer.prediction.modelVersion}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Cutoff Date</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {formatDate(customer.prediction.cutoffDate)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Horizon Window</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {formatNumber(customer.prediction.horizonDays)} days
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Predicted Orders</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {customer.prediction.predictedOrders !== null
                    ? formatNumber(customer.prediction.predictedOrders)
                    : 'Not scored'}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Confidence Low</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {customer.prediction.confidenceLow !== null
                    ? formatCurrency(customer.prediction.confidenceLow, currency)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Confidence High</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {customer.prediction.confidenceHigh !== null
                    ? formatCurrency(customer.prediction.confidenceHigh, currency)
                    : '—'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-foreground-muted py-4">
              No forward prediction record exists for this customer in the latest snapshot.
            </p>
          )}
        </Card>
      </div>

      {/* Structured Ledger Attributes */}
      <Card className="vyora-below-fold p-5 space-y-4">
        <div className="border-b border-border/70 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-foreground">
              <GlossaryTerm termKey="rfm" label="Order History & Risk Summary" />
            </h2>
            <p className="text-xs text-foreground-muted mt-0.5">
              Saved details and rule-based scores for this customer.
            </p>
          </div>
          <Badge variant="neutral">Rule-based risk score</Badge>
        </div>

        {/* Rule-Based Activity & Risk Visual Gauge */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-border bg-surface-elevated/35 p-4 text-xs">
          {[
            {
              label: 'Chance still buying (rule-based)',
              ratio: customer.rfm?.pActive ?? null,
              barClass: 'bg-accent',
            },
            {
              label: 'Churn Risk Score (rule-based)',
              ratio: customer.churnProbability ?? null,
              barClass: customer.churnRisk === 'high' ? 'bg-destructive' : 'bg-warning',
            },
          ].map((signal) => {
            const pct =
              signal.ratio !== null && Number.isFinite(signal.ratio)
                ? Math.min(100, Math.max(0, signal.ratio * 100))
                : null
            return (
              <div key={signal.label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-foreground-muted">{signal.label}</span>
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {pct !== null ? formatPercent(pct) : 'Not scored'}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
                  {pct !== null && (
                    <div
                      className={`h-full rounded-full ${signal.barClass} transition-[width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]`}
                      style={{ width: `${pct}%` }}
                    />
                  )}
                </div>
              </div>
            )
          })}
        </div>

        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {profileRows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-foreground-subtle">{label}</dt>
              <dd className="mt-1 wrap-break-word font-mono text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  )
}
