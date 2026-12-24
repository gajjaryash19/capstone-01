import { lazy, Suspense, useCallback, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { m, useReducedMotion } from 'motion/react'
import { analyticsService } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { ConfidenceQualityBadges } from '@/features/datasets/ConfidenceQualityBadges'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { GlossaryTerm } from '@/components/ui/GlossaryTerm'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/Table'
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/formatters'
import { DURATION, EASINGS } from '@/styles/motion'

function isDimensionlessRatioMetric(metricName: string): boolean {
  const lower = metricName.toLowerCase()
  return lower.includes('share') || lower.includes('rate')
}

function formatEvaluationMetricValue(metricName: string, value: number, currency: string): string {
  if (isDimensionlessRatioMetric(metricName)) {
    return formatPercent(value * 100)
  }
  return formatCurrency(value, currency)
}

const LiveEvaluationComparisonChart = lazy(() =>
  import('@/features/clv-overview/components/LiveEvaluationComparisonChart').then((m) => ({
    default: m.LiveEvaluationComparisonChart,
  })),
)

const EvaluationDiagnosticsSection = lazy(() =>
  import('./EvaluationDiagnosticsSection').then((m) => ({
    default: m.EvaluationDiagnosticsSection,
  })),
)

const METRIC_GLOSSARY = [
  {
    term: 'Average miss (MAE)',
    detail:
      'How far off our 90-day sales guesses were per customer, in your currency. Lower is better.',
  },
  {
    term: 'Big-miss score (RMSE)',
    detail:
      'Like average miss, except very large misses count more heavily. Helps spot surprise big orders or returns. Lower is better.',
  },
  {
    term: 'Simple guesses (baselines)',
    detail:
      'Easy rules of thumb (like repeating each customer’s last 90 days of spend or daily average). We show them side by side so you can tell if the model actually helps.',
  },
] as const

const DEFAULT_SCOPE_LIMITATIONS = [
  'Estimates sales (orders minus returns) for the next 90 days only — not lifetime value or profit.',
  'Customer groups, risk levels, and “likely still active” scores use simple rules, not a separate AI model.',
  'Estimates follow past shopping habits, so rare huge orders or short files (under 135 days) have larger misses.',
] as const

export function LiveEvaluationView() {
  const datasetId = useActiveDatasetId()
  const shouldReduceMotion = useReducedMotion()
  const evaluationQuery = useQuery({
    queryKey: datasetId
      ? ['analytics', 'model-evaluation', datasetId]
      : ['analytics', 'model-evaluation'],
    queryFn: () => analyticsService.getModelEvaluation(datasetId),
  })

  const runsQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'model-runs', datasetId] : ['analytics', 'model-runs'],
    queryFn: () => analyticsService.getModelRuns(datasetId),
  })

  const evaluation = evaluationQuery.data
  const refetchEvaluation = evaluationQuery.refetch
  const refetchRuns = runsQuery.refetch

  const refresh = useCallback(async () => {
    await Promise.all([refetchEvaluation(), refetchRuns()])
  }, [refetchEvaluation, refetchRuns])

  const evaluationRows = useMemo(
    () =>
      Object.entries(evaluation?.splits ?? {}).flatMap(([split, metrics]) =>
        metrics.map((metric) => ({ split, ...metric })),
      ),
    [evaluation],
  )

  if (evaluationQuery.isPending && !evaluation) {
    return <LoadingState message="Loading accuracy checks…" />
  }

  if (evaluationQuery.error && !evaluation) {
    return (
      <ErrorState
        title="Model evaluation unavailable"
        message={evaluationQuery.error.message}
        onRetry={() => void refresh()}
      />
    )
  }

  const hasData = Boolean(
    evaluation && (evaluationRows.length > 0 || evaluation.comparison.length > 0),
  )

  if (!hasData || !evaluation) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Model Evaluation"
          description="How close past forecasts were to real sales, compared with simple guesses."
        />
        <EmptyState
          title="No accuracy check yet"
          description="No past-order accuracy test has been saved yet. Short files use a simple daily average without a test score."
          action={
            <Button variant="outline" size="sm" onClick={() => void refresh()}>
              Retry check
            </Button>
          }
        />

        <Card id="limitations" className="scroll-mt-20 p-5 space-y-3">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-foreground">What This Cannot Tell You</h2>
            <p className="text-xs text-foreground-muted">
              Limits to keep in mind when reading Vyora forecasts.
            </p>
          </div>
          <ul className="space-y-2 border-t border-border/70 pt-3">
            {DEFAULT_SCOPE_LIMITATIONS.map((limitation, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 text-xs text-foreground-muted leading-relaxed"
              >
                <span className="font-mono text-xs text-accent pt-0.5 shrink-0">0{i + 1}</span>
                <span>{limitation}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    )
  }

  const currency = evaluation.currency ?? 'GBP'
  const testBestMae = evaluation.comparison.find((c) => c.metric.toUpperCase() === 'MAE')

  return (
    <m.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : DURATION.normal, ease: EASINGS.out }}
      className="space-y-6 min-w-0"
    >
      <div>
        <PageHeader
          title="Model Evaluation"
          description="How close forecasts were to real later orders, compared with simple guesses."
          badge={
            <Badge variant="neutral" dot>
              {evaluation.status}
            </Badge>
          }
        />
        <ConfidenceQualityBadges
          totalCustomers={evaluation.trainingCohortSize}
          evaluationStatus={evaluation.status}
          className="mt-2"
        />
      </div>

      {/* Top Specification Bento Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border/80 rounded-2xl border border-border/85 bg-card shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-foreground-subtle">Model Used</div>
          <div className="text-sm sm:text-base font-medium text-foreground wrap-break-word">
            {evaluation.modelName ?? 'Unavailable'}{' '}
            {evaluation.version ? `(${evaluation.version})` : ''}
          </div>
          <div className="text-xs text-foreground-muted">
            Predicts next {formatNumber(evaluation.horizonDays)} days of sales
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-foreground-subtle">
            <GlossaryTerm termKey="cutoff_date" label="Data Ends On" />
          </div>
          <div className="text-sm sm:text-base font-mono font-medium text-foreground tabular-nums">
            {formatDate(evaluation.cutoffDate)}
          </div>
          <div className="text-xs text-foreground-muted">
            Learned from {formatNumber(evaluation.trainingCohortSize)} customers
          </div>
        </div>

        <div className="relative p-5 sm:p-6 flex flex-col justify-between gap-2">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />
          <div className="text-xs font-medium text-accent">
            <GlossaryTerm termKey="mae" label={`Average Miss (${currency})`} />
          </div>
          <div className="font-sans text-xl sm:text-2xl font-semibold leading-none tracking-[-0.025em] text-foreground tabular-nums">
            {testBestMae ? (
              <AnimatedMetricValue
                value={testBestMae.model}
                formatter={(v) =>
                  `${v?.toLocaleString(undefined, { maximumFractionDigits: 2 }) ?? '—'} ${currency}`
                }
              />
            ) : (
              '—'
            )}
          </div>
          <div className="text-xs text-foreground-muted">
            {testBestMae?.improvementPct !== null && testBestMae?.improvementPct !== undefined
              ? `${testBestMae.improvementPct.toFixed(1)}% vs ${testBestMae.baselineName.replace('baseline_', '')}`
              : 'Measured on unseen orders'}
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col justify-between gap-2">
          <div className="text-xs font-medium text-foreground-subtle">Source &amp; Run</div>
          <div className="text-sm sm:text-base font-medium text-foreground">
            {evaluation.policyStatus ?? 'Recorded'}
          </div>
          <div className="text-xs text-foreground-muted truncate">
            Run ID: <span className="font-mono">{evaluation.modelRunId}</span>
          </div>
        </div>
      </div>

      {/* Holdout Chart (Validation / Test Toggle) */}
      <div>
        <Suspense fallback={<LoadingState message="Loading comparison chart…" className="h-64" />}>
          <LiveEvaluationComparisonChart
            comparison={evaluation.comparison}
            splits={evaluation.splits}
            modelName={evaluation.modelName}
            currency={currency}
          />
        </Suspense>
      </div>

      {/* Gains / Lift, Rank Correlation, Bootstrap Significance, Classifier Check & Run History */}
      <Suspense
        fallback={<LoadingState message="Loading evaluation diagnostics…" className="h-48" />}
      >
        <EvaluationDiagnosticsSection
          diagnostics={evaluation.diagnostics}
          runs={runsQuery.data?.runs ?? []}
          currency={currency}
        />
      </Suspense>

      {/* Plain-Language Metric Explanations & Observed Limitations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-foreground">What These Numbers Mean</h2>
            <p className="text-xs text-foreground-muted">
              Plain-English guide to every score on this page.
            </p>
          </div>
          <div className="divide-y divide-border/70 border-t border-border/70">
            {METRIC_GLOSSARY.map((item) => (
              <div key={item.term} className="py-3.5 space-y-1">
                <div className="text-xs font-medium text-foreground">{item.term}</div>
                <p className="text-xs text-foreground-muted leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card id="limitations" className="lg:col-span-5 scroll-mt-20 p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-foreground">What This Cannot Tell You</h2>
            <p className="text-xs text-foreground-muted">
              Important limits saved with this forecast.
            </p>
          </div>
          <ul className="space-y-2.5 border-t border-border/70 pt-3.5">
            {(evaluation.limitations.length > 0
              ? evaluation.limitations
              : [...DEFAULT_SCOPE_LIMITATIONS]
            ).map((limitation, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 text-xs text-foreground-muted leading-relaxed"
              >
                <span className="font-mono text-xs text-accent pt-0.5 shrink-0">0{i + 1}</span>
                <span>{limitation}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Complete Verified Split Breakdown Table */}
      <Card className="vyora-below-fold overflow-hidden">
        <div className="border-b border-border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-foreground">Full Test Results Table</h2>
            <p className="text-xs text-foreground-muted mt-0.5">
              Exact numbers from each test period alongside simple guesses.
            </p>
          </div>
          <span className="font-mono text-xs text-foreground-subtle">Currency: {currency}</span>
        </div>

        <Table aria-label="Model evaluation split breakdown">
          <TableHeader className="bg-surface-elevated/40">
            <TableRow className="hover:bg-transparent">
              <TableHead>Period</TableHead>
              <TableHead>Check Name</TableHead>
              <TableHead className="text-right">Score</TableHead>
              <TableHead className="text-right">Customers Tested</TableHead>
              <TableHead>
                <GlossaryTerm termKey="baseline" label="Type" />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {evaluationRows.map((row, index) => (
              <TableRow key={`${row.split}-${row.metricName}-${index}`}>
                <TableCell className="capitalize font-medium text-foreground">
                  {row.split}
                </TableCell>
                <TableCell className="font-mono text-xs text-foreground-muted">
                  <div className="flex items-center gap-2">
                    <span>{row.metricName}</span>
                    {isDimensionlessRatioMetric(row.metricName) && (
                      <Badge variant="neutral" className="text-xs px-1.5 py-0 font-mono">
                        %
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums font-medium text-foreground">
                  {formatEvaluationMetricValue(row.metricName, row.metricValue, currency)}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums text-foreground-muted">
                  {formatNumber(row.sampleCount)}
                </TableCell>
                <TableCell>
                  <Badge variant={row.isBaseline ? 'neutral' : 'accent'} className="text-xs">
                    {row.isBaseline ? 'Simple Guess' : 'Our Model'}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </m.div>
  )
}
