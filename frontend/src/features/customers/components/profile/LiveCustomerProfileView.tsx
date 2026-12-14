import { useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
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
import { getChartAnimationProps, getItemVariants, getStaggerContainer } from '@/styles/motion'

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
  const shouldReduceMotion = useReducedMotion()
  const chartHex = useChartTheme()

  const query = useQuery({
    queryKey: ['analytics', 'customer', customerId],
    queryFn: () => analyticsService.getCustomer(customerId ?? ''),
    enabled: Boolean(customerId),
  })

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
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
    return <LoadingState message="Loading customer record..." />
  }

  if (query.error || !customer) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Customer record unavailable"
          description={`Requested customer ID: ${customerId}`}
          actions={
            <Button variant="outline" size="sm" onClick={() => navigate('/app/customers')}>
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

  const profileRows: Array<[string, string]> = [
    ['Customer ID', customer.id],
    ['Country', customer.country ?? '—'],
    ['Company', customer.company ?? '—'],
    ['Email', customer.email ?? '—'],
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

  const containerVariants = getStaggerContainer(shouldReduceMotion, 0.04)
  const itemVariants = getItemVariants(shouldReduceMotion)
  const chartMotion = getChartAnimationProps(shouldReduceMotion)

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-6 min-w-0"
    >
      <motion.div variants={itemVariants}>
        <PageHeader
          title={customer.name ?? `Customer ${customer.id}`}
          description={`Ledger record ${customer.id}. Monetary totals represent signed net spend in ${currency}.`}
          badge={
            <Badge variant="neutral" dot>
              {customer.country ?? 'Live Account'}
            </Badge>
          }
          actions={
            <div className="flex items-center gap-3">
              <KnownLimitationsLink />
              <Button variant="outline" size="sm" onClick={() => navigate('/app/customers')}>
                <ArrowLeft className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                All Customers
              </Button>
            </div>
          }
        />
      </motion.div>

      {/* Unified Segmented KPI Strip */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-card overflow-hidden"
      >
        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
            <GlossaryTerm termKey="expected_90d" label="Expected Spend (Next 90 Days)" />
          </div>
          <div className="text-2xl font-medium font-mono tabular-nums text-foreground">
            <AnimatedMetricValue
              value={customer.prediction?.predicted90dRevenue ?? null}
              formatter={(v) => formatCurrency(v, currency)}
            />
          </div>
          <div className="text-xs text-foreground-muted">90-day signed net-revenue forecast</div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Historical Net Revenue
          </div>
          <div className="text-2xl font-medium font-mono tabular-nums text-foreground">
            <AnimatedMetricValue
              value={customer.historicalRevenue}
              formatter={(v) => formatCurrency(v, currency)}
            />
          </div>
          <div className="text-xs text-foreground-muted">
            Cumulative pre-cutoff orders net of returns
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Purchase Frequency
          </div>
          <div className="text-2xl font-medium font-mono tabular-nums text-foreground">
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
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Recency at Cutoff
          </div>
          <div className="text-2xl font-medium font-mono tabular-nums text-foreground">
            {customer.rfm?.recencyDays !== undefined && customer.rfm?.recencyDays !== null
              ? `${formatNumber(customer.rfm.recencyDays)}d`
              : '—'}
          </div>
          <div className="text-xs text-foreground-muted">
            Last purchase: {formatDate(customer.lastPurchaseDate)}
          </div>
        </div>
      </motion.div>

      {/* Real Measured Comparison Chart & Model Prediction Spec */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-w-0"
      >
        <Card className="lg:col-span-7 p-5 space-y-4 min-w-0">
          <div className="space-y-1 border-b border-border/70 pb-3">
            <h2 className="text-sm font-medium text-foreground">Value Profile Comparison</h2>
            <p className="text-xs text-foreground-muted">
              Measured historical net revenue and average order value versus predicted 90-day
              horizon in {currency}.
            </p>
          </div>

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
            <h2 className="text-sm font-medium text-foreground">90-Day Forecast Contract</h2>
            <p className="text-xs text-foreground-muted">
              Inference metadata linking this account to its published model run.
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
      </motion.div>

      {/* Structured Ledger Attributes */}
      <Card className="p-5 space-y-4">
        <div className="border-b border-border/70 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-foreground">
              <GlossaryTerm termKey="rfm" label="Behavioral & Account Record" />
            </h2>
            <p className="text-xs text-foreground-muted mt-0.5">
              Ledger attributes and rule-based RFM scores stored for this customer entity.
            </p>
          </div>
          <Badge variant="neutral">Rule-based risk score</Badge>
        </div>

        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {profileRows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-foreground-subtle">{label}</dt>
              <dd className="mt-1 break-words font-mono text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </motion.div>
  )
}
