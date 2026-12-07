import { lazy, Suspense, useCallback, useMemo } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { RefreshCw } from 'lucide-react'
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
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/Table'
import { formatDate, formatNumber } from '@/lib/formatters'
import { getItemVariants, getStaggerContainer } from '@/styles/motion'

const LiveEvaluationComparisonChart = lazy(() =>
  import('@/features/clv-overview/components/LiveEvaluationComparisonChart').then((m) => ({
    default: m.LiveEvaluationComparisonChart,
  })),
)

const METRIC_GLOSSARY = [
  {
    term: 'MAE (Mean Absolute Error)',
    detail:
      'Average absolute difference between predicted 90-day revenue and realized holdout spend per customer. Expressed directly in ledger currency (GBP); lower is better.',
  },
  {
    term: 'RMSE (Root Mean Squared Error)',
    detail:
      'Square root of average squared prediction errors. Weights rare, large revenue misses more heavily than small variances; lower is better.',
  },
  {
    term: 'Baseline Comparison',
    detail:
      'Out-of-time validation against Mean, Median, and Parametric Linear RFM heuristics confirms whether the selected regressor adds measurable accuracy over simple rules.',
  },
] as const

export function EvaluationPage() {
  const shouldReduceMotion = useReducedMotion()

  const evaluationQuery = useQuery({
    queryKey: ['analytics', 'model-evaluation'],
    queryFn: () => analyticsService.getModelEvaluation(),
    enabled: DATA_MODE === 'api',
  })

  const evaluation = evaluationQuery.data
  const refetchEvaluation = evaluationQuery.refetch

  const refresh = useCallback(async () => {
    await refetchEvaluation()
  }, [refetchEvaluation])

  const evaluationRows = useMemo(
    () =>
      Object.entries(evaluation?.splits ?? {}).flatMap(([split, metrics]) =>
        metrics.map((metric) => ({ split, ...metric })),
      ),
    [evaluation],
  )

  if (DATA_MODE !== 'api') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Model Evaluation"
          description="Out-of-time validation and test benchmark comparisons."
        />
        <EmptyState
          title="Live API evaluation mode inactive"
          description="Switch to API data mode to inspect live PostgreSQL model run benchmarks."
        />
      </div>
    )
  }

  if (evaluationQuery.isPending && !evaluation) {
    return <LoadingState message="Loading model evaluation benchmarks..." />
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
          description="Temporal holdout error benchmarks comparing model predictions against naive baselines."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              loading={evaluationQuery.isFetching}
            >
              {!evaluationQuery.isFetching && (
                <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
              )}
              Refresh
            </Button>
          }
        />
        <EmptyState
          title="No evaluation metrics imported"
          description="No holdout validation or test evaluation run has been recorded in the connected database."
          action={
            <Button variant="outline" size="sm" onClick={() => void refresh()}>
              Retry check
            </Button>
          }
        />
      </div>
    )
  }

  const currency = evaluation.currency ?? 'GBP'
  const testBestMae = evaluation.comparison.find((c) => c.metric.toUpperCase() === 'MAE')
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
          title="Model Evaluation"
          description="Measured holdout error benchmarks across Validation and Test splits comparing trained forecasts directly against baseline heuristics."
          badge={
            <Badge variant="neutral" dot>
              {evaluation.status}
            </Badge>
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              loading={evaluationQuery.isFetching}
            >
              {!evaluationQuery.isFetching && (
                <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
              )}
              Refresh
            </Button>
          }
        />
      </motion.div>

      {/* Top Specification Bento Bar */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-card overflow-hidden"
      >
        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Active Model
          </div>
          <div className="text-sm sm:text-base font-medium text-foreground break-words">
            {evaluation.modelName ?? 'Unavailable'}{' '}
            {evaluation.version ? `(${evaluation.version})` : ''}
          </div>
          <div className="text-xs text-foreground-muted">
            {formatNumber(evaluation.horizonDays)}d forward revenue target
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Cutoff Boundary
          </div>
          <div className="text-sm sm:text-base font-mono font-medium text-foreground tabular-nums">
            {formatDate(evaluation.cutoffDate)}
          </div>
          <div className="text-xs text-foreground-muted">
            Training cohort: {formatNumber(evaluation.trainingCohortSize)} accounts
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Benchmark MAE ({currency})
          </div>
          <div className="text-sm sm:text-base font-mono font-medium text-foreground tabular-nums">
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
              : 'Measured on test split'}
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Policy &amp; Source
          </div>
          <div className="text-sm sm:text-base font-medium text-foreground">
            {evaluation.policyStatus ?? 'Recorded'}
          </div>
          <div className="text-xs text-foreground-muted truncate">
            Run ID: <span className="font-mono">{evaluation.modelRunId}</span>
          </div>
        </div>
      </motion.div>

      {/* Holdout Chart (Validation / Test Toggle) */}
      <motion.div variants={itemVariants}>
        <Suspense
          fallback={<LoadingState message="Loading comparison chart..." className="h-64" />}
        >
          <LiveEvaluationComparisonChart
            comparison={evaluation.comparison}
            splits={evaluation.splits}
            modelName={evaluation.modelName}
            currency={currency}
          />
        </Suspense>
      </motion.div>

      {/* Plain-Language Metric Explanations & Observed Limitations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-foreground">Reading Evaluation Metrics</h2>
            <p className="text-xs text-foreground-muted">
              What each reported holdout benchmark tells your team in plain language.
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

        <Card className="lg:col-span-5 p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-medium text-foreground">Recorded Scope Limitations</h2>
            <p className="text-xs text-foreground-muted">
              Explicit boundaries reported directly with this model run artifact.
            </p>
          </div>
          {evaluation.limitations.length > 0 ? (
            <ul className="space-y-2.5 border-t border-border/70 pt-3.5">
              {evaluation.limitations.map((limitation, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-xs text-foreground-muted leading-relaxed"
                >
                  <span className="font-mono text-[10px] text-accent pt-0.5 shrink-0">
                    0{i + 1}
                  </span>
                  <span>{limitation}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-foreground-muted border-t border-border/70 pt-3.5">
              Signed net revenue forecasts measure 90-day forward spend rather than lifetime gross
              margin.
            </p>
          )}
        </Card>
      </div>

      {/* Complete Verified Split Breakdown Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-foreground">Verified Split Metrics Ledger</h2>
            <p className="text-xs text-foreground-muted mt-0.5">
              Exact per-split metric values without synthetic rounding or omitted baselines.
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
            Currency: {currency}
          </span>
        </div>

        <Table aria-label="Model evaluation split breakdown">
          <TableHeader className="bg-surface-elevated/40">
            <TableRow className="hover:bg-transparent">
              <TableHead>Split</TableHead>
              <TableHead>Metric Identifier</TableHead>
              <TableHead className="text-right">Value ({currency})</TableHead>
              <TableHead className="text-right">Holdout Samples</TableHead>
              <TableHead>Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {evaluationRows.map((row, index) => (
              <TableRow key={`${row.split}-${row.metricName}-${index}`}>
                <TableCell className="capitalize font-medium text-foreground">
                  {row.split}
                </TableCell>
                <TableCell className="font-mono text-xs text-foreground-muted">
                  {row.metricName}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums font-medium text-foreground">
                  {row.metricValue.toLocaleString()}
                </TableCell>
                <TableCell className="text-right font-mono tabular-nums text-foreground-muted">
                  {formatNumber(row.sampleCount)}
                </TableCell>
                <TableCell>
                  <Badge variant={row.isBaseline ? 'neutral' : 'accent'} className="text-[10px]">
                    {row.isBaseline ? 'Baseline' : 'Trained Model'}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </motion.div>
  )
}

export default EvaluationPage
