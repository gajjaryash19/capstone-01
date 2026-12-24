import { lazy, Suspense, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { analyticsService } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { ConfidenceQualityBadges } from '@/features/datasets/ConfidenceQualityBadges'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { GlossaryTerm } from '@/components/ui/GlossaryTerm'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/Table'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { FirstTimeGuideCard } from '@/components/feedback/FirstTimeGuideCard'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DURATION, EASINGS } from '@/styles/motion'

const LiveEvaluationComparisonChart = lazy(() =>
  import('./LiveEvaluationComparisonChart').then((m) => ({
    default: m.LiveEvaluationComparisonChart,
  })),
)

const LiveTopForecastsChart = lazy(() =>
  import('./LiveTopForecastsChart').then((m) => ({
    default: m.LiveTopForecastsChart,
  })),
)

export function LiveOverviewView() {
  const datasetId = useActiveDatasetId()
  const shouldReduceMotion = useReducedMotion()
  const summaryQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary('all', datasetId),
  })

  const evaluationQuery = useQuery({
    queryKey: datasetId
      ? ['analytics', 'model-evaluation', datasetId]
      : ['analytics', 'model-evaluation'],
    queryFn: () => analyticsService.getModelEvaluation(datasetId),
  })

  const topCustomersQuery = useQuery({
    queryKey: datasetId
      ? ['analytics', 'customers', 'overview-top-forecasts', datasetId]
      : ['analytics', 'customers', 'overview-top-forecasts'],
    queryFn: () =>
      analyticsService.getCustomers({
        page: 1,
        pageSize: 8,
        sort: 'predictedClv',
        dir: 'desc',
        datasetId,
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
    return <LoadingState message="Loading live analytics…" />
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
          description="Expected sales for the next 90 days (after returns), compared to simple guesses."
        />
        <FirstTimeGuideCard defaultOpen showActions />
        <EmptyState
          title="No store data yet"
          description="Upload your orders file or try the sample dataset to see your 90-day sales forecast."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild size="sm">
                <Link to="/app/upload?sample=1" onPointerEnter={() => prefetchRoute('upload')}>
                  Try Sample CSV
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refresh()}
                loading={isRefreshing}
              >
                Retry check
              </Button>
            </div>
          }
        />
      </div>
    )
  }

  const comparison = evaluation?.comparison ?? []
  const segmentHealth = summary?.segmentHealth ?? []
  const tierDistribution = summary?.tierDistribution ?? []
  const hasTierShares = tierDistribution.some(
    (t) => t.revenueShare !== null || t.customerShare !== null,
  )

  return (
    <m.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : DURATION.normal, ease: EASINGS.out }}
      className="space-y-6 min-w-0"
    >
      <div>
        <PageHeader
          title="Overview"
          description="Expected sales for the next 90 days (after returns), compared to simple guesses."
        />
        <ConfidenceQualityBadges
          totalCustomers={summary?.totalCustomers}
          evaluationStatus={summary?.modelMetadata?.evaluationStatus}
          showRuleBasedNote
          className="mt-2"
        />
      </div>

      {error && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
          role="alert"
        >
          Some numbers could not be refreshed: {error.message}
        </div>
      )}

      <div>
        <FirstTimeGuideCard />
      </div>

      {/* Asymmetric Focal-Hero Portfolio Telemetry */}
      <div className="rounded-2xl border border-border/85 bg-card shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border/80">
          <div className="relative lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-4">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />
            <div className="text-xs font-medium text-accent">
              <GlossaryTerm termKey="expected_90d" label="Expected Spend (Next 90 Days)" />
            </div>
            <div className="font-sans text-3xl sm:text-[2.45rem] font-semibold leading-none tracking-[-0.035em] tabular-nums text-foreground">
              <AnimatedMetricValue
                value={summary?.predictedClvTotal}
                formatter={(v) => formatCurrency(v, currency)}
              />
            </div>
            <p className="text-xs text-foreground-muted">
              Next 90 days after {formatDate(summary?.cutoffDate)} (after returns)
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border/80">
            <div className="p-6 sm:p-7 flex flex-col justify-between gap-4">
              <div className="text-xs font-medium text-foreground-subtle">
                Past Sales (After Returns)
              </div>
              <div className="font-sans text-2xl sm:text-[2rem] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
                <AnimatedMetricValue
                  value={summary?.historicalRevenue}
                  formatter={(v) => formatCurrency(v, currency)}
                />
              </div>
              <p className="text-xs text-foreground-muted">All past orders minus returns</p>
            </div>

            <div className="p-6 sm:p-7 flex flex-col justify-between gap-4">
              <div className="text-xs font-medium text-foreground-subtle">Customers</div>
              <div className="font-sans text-2xl sm:text-[2rem] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
                <AnimatedMetricValue
                  value={summary?.totalCustomers}
                  formatter={(v) =>
                    formatNumber(v !== null && v !== undefined ? Math.round(v) : null)
                  }
                />
              </div>
              <p className="text-xs text-foreground-muted">Total buyers in this file</p>
            </div>
          </div>
        </div>

        {/* Quiet Secondary Analytical Ratios Rail */}
        <div className="border-t border-border/80 bg-surface-elevated/40 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-border/80">
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <span className="text-xs text-foreground-muted">Avg. Expected Sales (90d)</span>
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">
              <AnimatedMetricValue
                value={summary?.averageClv}
                formatter={(v) => formatCurrency(v, currency)}
              />
            </span>
          </div>
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <span className="text-xs text-foreground-muted">Repeat Buyers</span>
            <span className="font-mono text-sm font-medium tabular-nums text-foreground">
              <AnimatedMetricValue
                value={summary?.repeatPurchaseRate}
                formatter={(v) => formatPercent(v)}
              />
            </span>
          </div>
        </div>
      </div>

      {/* Cohort Value Share Strip (Derived directly from real /api/v1/summary tierDistribution) */}
      {hasTierShares && (
        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-foreground">Sales Share by Customer Group</h2>
              <p className="text-xs text-foreground-muted mt-0.5">
                How much of your sales comes from each group compared to its share of buyers.
              </p>
            </div>
            <Link
              to="/app/segments"
              onPointerEnter={() => prefetchRoute('segments')}
              className="group inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-foreground transition-colors"
            >
              <span>See All Groups</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform hover-fine:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tierDistribution.map((tier, idx) => {
              const revShare = Math.min(100, Math.max(0, tier.revenueShare ?? 0))
              const custShare = Math.min(100, Math.max(0, tier.customerShare ?? 0))
              return (
                <Link
                  key={tier.tier}
                  to={`/app/customers?segment=${encodeURIComponent(tier.label)}`}
                  onPointerEnter={() => prefetchRoute('customers')}
                  className="group rounded-xl border border-border/80 bg-surface-elevated/35 p-4 space-y-2.5 transition-[border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:border-accent/50 hover-fine:hover:bg-surface-hover/50 active:scale-[0.985] outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground truncate">{tier.label}</span>
                    <span className="font-mono text-foreground-subtle tabular-nums shrink-0">
                      {formatNumber(tier.customerCount)} buyers
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
                      <m.div
                        initial={shouldReduceMotion ? false : { scaleX: 0 }}
                        animate={{ scaleX: revShare / 100 }}
                        transition={{
                          duration: shouldReduceMotion ? 0 : DURATION.reveal,
                          delay: shouldReduceMotion ? 0 : Math.min(idx * 0.04, 0.24),
                          ease: EASINGS.out,
                        }}
                        className="h-full w-full origin-left rounded-full bg-accent will-change-transform"
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-xs tabular-nums text-foreground-muted">
                      <span>Sales {formatPercent(tier.revenueShare)}</span>
                      <span>Buyers {formatPercent(custShare)}</span>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        </Card>
      )}

      {/* Primary Visual Visualizations: Real Top Predicted Accounts + Holdout Evaluation */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 min-w-0">
        {topCustomers.length > 0 && (
          <Suspense fallback={<LoadingState message="Loading forecast chart…" className="h-64" />}>
            <LiveTopForecastsChart customers={topCustomers} currency={currency} />
          </Suspense>
        )}

        {(comparison.length > 0 || Boolean(evaluation?.splits?.validation?.length)) && (
          <Suspense
            fallback={<LoadingState message="Loading comparison chart…" className="h-64" />}
          >
            <LiveEvaluationComparisonChart
              comparison={comparison}
              splits={evaluation?.splits}
              modelName={evaluation?.modelName ?? null}
              currency={evaluation?.currency ?? currency}
            />
          </Suspense>
        )}
      </div>

      {/* Concise Model Governance & Evaluation Link Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
            <h2 className="text-sm font-medium text-foreground">Current Forecast Setup</h2>
            <Link
              to="/app/evaluation"
              onPointerEnter={() => prefetchRoute('evaluation')}
              className="group inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-foreground transition-colors"
            >
              <span>See Accuracy Check</span>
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
                <dd className="mt-1 font-medium text-foreground wrap-break-word">
                  {summary.modelMetadata.name} {summary.modelMetadata.version}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">
                  <GlossaryTerm termKey="cutoff_date" label="Data Ends On" />
                </dt>
                <dd className="mt-1 font-mono tabular-nums text-foreground">
                  {formatDate(summary.modelMetadata.cutoffDate)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Looking Ahead</dt>
                <dd className="mt-1 font-mono tabular-nums text-foreground">
                  {formatNumber(summary.modelMetadata.horizonDays)} days
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Customers Used</dt>
                <dd className="mt-1 font-mono tabular-nums text-foreground">
                  {formatNumber(summary.modelMetadata.trainingCohortSize)}
                </dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Check Status</dt>
                <dd className="mt-1 text-foreground">{summary.modelMetadata.evaluationStatus}</dd>
              </div>
              <div>
                <dt className="text-foreground-subtle">Source</dt>
                <dd className="mt-1 text-foreground">
                  {summary.modelMetadata.policyStatus ?? 'Not available'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-xs text-foreground-muted">No forecast details saved yet.</p>
          )}
        </Card>

        <Card className="lg:col-span-5 p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <h2 className="text-sm font-medium text-foreground">What These Numbers Mean</h2>
            <p className="text-xs text-foreground-muted leading-relaxed">
              These forecasts estimate sales (orders minus returns) in {currency} for the next 90
              days only — not total lifetime value or profit.
            </p>
          </div>
          <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-3 text-xs">
            <KnownLimitationsLink />
            <Link
              to="/app/customers"
              onPointerEnter={() => prefetchRoute('customers')}
              className="group inline-flex items-center gap-1.5 text-foreground font-medium hover:text-accent transition-colors"
            >
              <span>Browse Customers</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform hover-fine:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </Card>
      </div>

      {/* Source Segments Table (Rendered Only When Source Populates Segment Data) */}
      {segmentHealth.length > 0 && (
        <Card className="vyora-below-fold overflow-hidden">
          <div className="border-b border-border p-4 sm:p-5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-foreground">Customer Groups</h2>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Buyers and average past sales (after returns) for each group.
              </p>
            </div>
            <Link
              to="/app/segments"
              onPointerEnter={() => prefetchRoute('segments')}
              className="group inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-foreground transition-colors shrink-0"
            >
              <span>View Segments</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform hover-fine:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
          <Table aria-label="Source segment breakdown">
            <TableHeader className="bg-surface-elevated/50">
              <TableRow className="hover:bg-transparent">
                <TableHead>Group</TableHead>
                <TableHead className="text-right">Customers</TableHead>
                <TableHead className="text-right">Avg. Past Sales</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {segmentHealth.map((seg) => (
                <TableRow
                  key={seg.id}
                  className="transition-colors hover-fine:hover:bg-surface-hover/65"
                >
                  <TableCell className="font-medium text-foreground">
                    <Link
                      to={`/app/customers?segment=${encodeURIComponent(seg.name)}`}
                      onPointerEnter={() => prefetchRoute('customers')}
                      className="inline-flex items-center gap-1.5 text-foreground hover:text-accent transition-colors underline-offset-4 hover:underline outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                    >
                      <span>{seg.name}</span>
                      <ArrowRight className="h-3 w-3 text-foreground-subtle" aria-hidden="true" />
                    </Link>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-foreground">
                    {formatNumber(seg.customerCount)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-foreground">
                    {formatCurrency(seg.averageSpend, currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </m.div>
  )
}
