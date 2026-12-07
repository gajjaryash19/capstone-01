import { lazy, Suspense, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { RefreshCw, ArrowRight } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { DATA_MODE } from '@/config/constants'
import { analyticsService } from '@/services/analytics'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { getItemVariants, getStaggerContainer } from '@/styles/motion'

const DemoOverviewPage = lazy(() =>
  import('./demo/DemoOverviewPage').then((m) => ({ default: m.DemoOverviewPage })),
)

const LiveEvaluationComparisonChart = lazy(() =>
  import('@/features/clv-overview/components/LiveEvaluationComparisonChart').then((m) => ({
    default: m.LiveEvaluationComparisonChart,
  })),
)

const LiveTopForecastsChart = lazy(() =>
  import('@/features/clv-overview/components/LiveTopForecastsChart').then((m) => ({
    default: m.LiveTopForecastsChart,
  })),
)

function LiveOverviewPage() {
  const shouldReduceMotion = useReducedMotion()

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
  })

  const evaluationQuery = useQuery({
    queryKey: ['analytics', 'model-evaluation'],
    queryFn: () => analyticsService.getModelEvaluation(),
  })

  const topCustomersQuery = useQuery({
    queryKey: ['analytics', 'customers', 'overview-top-forecasts'],
    queryFn: () =>
      analyticsService.getCustomers({
        page: 1,
        pageSize: 8,
        sort: 'predictedClv',
        dir: 'desc',
      }),
  })

  const summary = summaryQuery.data
  const evaluation = evaluationQuery.data
  const topCustomers = topCustomersQuery.data?.items ?? []

  const refetchSummary = summaryQuery.refetch
  const refetchEvaluation = evaluationQuery.refetch
  const refetchTopCustomers = topCustomersQuery.refetch

  const refresh = useCallback(async () => {
    await Promise.all([refetchSummary(), refetchEvaluation(), refetchTopCustomers()])
  }, [refetchSummary, refetchEvaluation, refetchTopCustomers])

  const isInitialLoading = summaryQuery.isPending && !summary
  const isRefreshing =
    summaryQuery.isFetching || evaluationQuery.isFetching || topCustomersQuery.isFetching
  const error = summaryQuery.error ?? evaluationQuery.error ?? topCustomersQuery.error

  const currency = summary?.currency ?? 'GBP'

  const evaluationRows = useMemo(
    () =>
      Object.entries(evaluation?.splits ?? {}).flatMap(([split, metrics]) =>
        metrics.map((metric) => ({ split, ...metric })),
      ),
    [evaluation],
  )

  if (isInitialLoading) {
    return <LoadingState message="Loading live analytics..." />
  }

  if (error && !summary) {
    return (
      <ErrorState
        title="Live analytics unavailable"
        message={error.message}
        onRetry={() => void refresh()}
      />
    )
  }

  const hasEmptyDataset =
    !summary ||
    (summary.totalCustomers === 0 && !summary.modelMetadata && evaluationRows.length === 0)

  if (hasEmptyDataset) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Overview"
          description="Live customer lifetime value portfolio totals and 90-day forward model expectations."
          badge={
            <Badge variant="neutral" dot>
              Live API · {currency}
            </Badge>
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              loading={isRefreshing}
            >
              {!isRefreshing && <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />}
              Refresh
            </Button>
          }
        />
        <EmptyState
          title="No live analytics imported"
          description="No customer snapshot or model predictions are present in the connected database yet."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              loading={isRefreshing}
            >
              Retry check
            </Button>
          }
        />
      </div>
    )
  }

  const comparison = evaluation?.comparison ?? []
  const segmentHealth = summary?.segmentHealth ?? []
  const containerVariants = getStaggerContainer(shouldReduceMotion, 0.04)
  const itemVariants = getItemVariants(shouldReduceMotion)

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-6 min-w-0"
    >
      <motion.div variants={itemVariants}>
        <PageHeader
          title="Overview"
          description="Portfolio customer lifetime value metrics, top 90-day forecasted accounts, and verified model evaluation."
          badge={
            <Badge variant="neutral" dot>
              Live API · {currency}
            </Badge>
          }
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refresh()}
                loading={isRefreshing}
              >
                {!isRefreshing && <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />}
                Refresh
              </Button>
            </div>
          }
        />
      </motion.div>

      {error && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
          role="alert"
        >
          Some live metrics could not be refreshed: {error.message}
        </div>
      )}

      {/* Clear Typographic Two-Tier Portfolio Hierarchy */}
      <motion.div
        variants={itemVariants}
        className="rounded-lg border border-border bg-card overflow-hidden"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
          <div className="p-5 sm:p-6 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
              Predicted 90-Day Revenue
            </div>
            <div className="text-2xl sm:text-3xl font-medium tracking-tight tabular-nums font-mono text-foreground">
              <AnimatedMetricValue
                value={summary?.predictedClvTotal}
                formatter={(v) => formatCurrency(v, currency)}
              />
            </div>
            <p className="text-xs text-foreground-muted">
              Sum of forward 90-day forecasts after cutoff {formatDate(summary?.cutoffDate)}
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
              Historical Net Revenue
            </div>
            <div className="text-2xl sm:text-3xl font-medium tracking-tight tabular-nums font-mono text-foreground">
              <AnimatedMetricValue
                value={summary?.historicalRevenue}
                formatter={(v) => formatCurrency(v, currency)}
              />
            </div>
            <p className="text-xs text-foreground-muted">
              Signed historical ledger total net of returns and credit cancellations
            </p>
          </div>

          <div className="p-5 sm:p-6 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
              Snapshot Accounts
            </div>
            <div className="text-2xl sm:text-3xl font-medium tracking-tight tabular-nums font-mono text-foreground">
              <AnimatedMetricValue
                value={summary?.totalCustomers}
                formatter={(v) =>
                  formatNumber(v !== null && v !== undefined ? Math.round(v) : null)
                }
              />
            </div>
            <p className="text-xs text-foreground-muted">
              Evaluated distinct customer IDs in current run snapshot
            </p>
          </div>
        </div>

        {/* Quiet Secondary Analytical Ratios Rail */}
        <div className="border-t border-border bg-surface-elevated/35 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="px-5 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs text-foreground-muted">Average Predicted 90-Day Revenue</span>
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">
              <AnimatedMetricValue
                value={summary?.averageClv}
                formatter={(v) => formatCurrency(v, currency)}
              />
            </span>
          </div>
          <div className="px-5 py-3.5 flex items-center justify-between gap-4">
            <span className="text-xs text-foreground-muted">Observed Repeat Purchase Rate</span>
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">
              <AnimatedMetricValue
                value={summary?.repeatPurchaseRate}
                formatter={(v) => formatPercent(v)}
              />
            </span>
          </div>
        </div>
      </motion.div>

      {/* Primary Visual Visualizations: Real Top Predicted Accounts + Holdout Evaluation */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 xl:grid-cols-2 gap-6 min-w-0">
        {topCustomers.length > 0 && (
          <Suspense
            fallback={<LoadingState message="Loading forecast chart..." className="h-64" />}
          >
            <LiveTopForecastsChart customers={topCustomers} currency={currency} />
          </Suspense>
        )}

        {(comparison.length > 0 || Boolean(evaluation?.splits?.validation?.length)) && (
          <Suspense
            fallback={<LoadingState message="Loading comparison chart..." className="h-64" />}
          >
            <LiveEvaluationComparisonChart
              comparison={comparison}
              splits={evaluation?.splits}
              modelName={evaluation?.modelName ?? null}
              currency={evaluation?.currency ?? currency}
            />
          </Suspense>
        )}
      </motion.div>

      {/* Concise Model Governance & Evaluation Link Row */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <h2 className="text-sm font-medium text-foreground">Active Model Run</h2>
            <Link
              to="/app/evaluation"
              onPointerEnter={() => prefetchRoute('evaluation')}
              className="group inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-foreground transition-colors"
            >
              <span>Full Model Evaluation</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>

          {summary?.modelMetadata ? (
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <dt className="text-foreground-subtle">Model</dt>
                <dd className="mt-1 font-medium text-foreground break-words">
                  {summary.modelMetadata.name} {summary.modelMetadata.version}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Cutoff Date</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {formatDate(summary.modelMetadata.cutoffDate)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Forecast Horizon</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {formatNumber(summary.modelMetadata.horizonDays)} days
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Training Cohort</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {formatNumber(summary.modelMetadata.trainingCohortSize)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Evaluation Status</dt>
                <dd className="mt-1 text-foreground">{summary.modelMetadata.evaluationStatus}</dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Policy Status</dt>
                <dd className="mt-1 text-foreground">
                  {summary.modelMetadata.policyStatus ?? 'Not available'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-foreground-muted">No model run metadata recorded.</p>
          )}
        </Card>

        <Card className="lg:col-span-5 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h2 className="text-sm font-medium text-foreground">Methodology &amp; Bounds</h2>
            <p className="text-xs text-foreground-muted leading-relaxed">
              Predictions measure conditional expected gross-less-returns revenue over a fixed
              90-day post-cutoff horizon in {currency}. Negative historical net values reflect real
              credit adjustments.
            </p>
          </div>
          <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[11px] text-foreground-subtle">
              Snapshot cutoff: {formatDate(summary?.cutoffDate)}
            </span>
            <Link
              to="/app/customers"
              onPointerEnter={() => prefetchRoute('customers')}
              className="text-foreground font-medium hover:text-accent transition-colors"
            >
              Browse Customers -&gt;
            </Link>
          </div>
        </Card>
      </motion.div>

      {/* Source Segments Table (Rendered Only When Source Populates Segment Data) */}
      {segmentHealth.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-border p-4 sm:p-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-foreground">Source Segment Breakdown</h2>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Observed counts and average historical net spend by imported segment.
              </p>
            </div>
            <Link
              to="/app/segments"
              onPointerEnter={() => prefetchRoute('segments')}
              className="text-xs font-medium text-accent hover:text-foreground transition-colors shrink-0"
            >
              View Segments -&gt;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-elevated/40 text-foreground-muted border-b border-border">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Segment
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Customers
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Avg. Historical Spend
                  </th>
                </tr>
              </thead>
              <tbody>
                {segmentHealth.map((seg) => (
                  <tr key={seg.id} className="border-t border-border/60">
                    <td className="px-4 py-2.5 font-medium text-foreground">{seg.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-foreground">
                      {formatNumber(seg.customerCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-foreground">
                      {formatCurrency(seg.averageSpend, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </motion.div>
  )
}

export function OverviewPage() {
  if (DATA_MODE === 'api') {
    return <LiveOverviewPage />
  }
  return (
    <Suspense fallback={<LoadingState message="Loading demo overview..." />}>
      <DemoOverviewPage />
    </Suspense>
  )
}

export default OverviewPage
