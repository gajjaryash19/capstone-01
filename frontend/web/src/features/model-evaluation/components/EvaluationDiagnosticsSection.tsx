import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import type { ModelEvaluationDiagnostics, ModelRunHistoryItem } from '@/services/analytics'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { useChartTheme } from '@/hooks/useChartTheme'
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/formatters'

interface GainsDatum {
  decileLabel: string
  customerPct: number
  capturePct: number
  lift: number | null
}

function GainsTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload?: GainsDatum }>
}) {
  if (!active || !payload || payload.length === 0) return null
  const item = payload[0]?.payload
  if (!item) return null
  return (
    <div className="rounded-md border border-border bg-popover p-2.5 text-xs text-popover-foreground shadow-sm space-y-1">
      <div className="font-medium text-foreground">Top {item.customerPct}% of customers</div>
      <div className="font-mono text-accent tabular-nums">
        Reaches {item.capturePct.toFixed(1)}% of future spend
      </div>
      {item.lift !== null && (
        <div className="font-mono text-xs text-foreground-muted tabular-nums">
          Lift vs random: {item.lift.toFixed(2)}x
        </div>
      )}
    </div>
  )
}

export function EvaluationDiagnosticsSection({
  diagnostics,
  runs,
  currency,
}: {
  diagnostics?: ModelEvaluationDiagnostics | null
  runs: ModelRunHistoryItem[]
  currency: string
}) {
  const chartHex = useChartTheme()
  const gains = diagnostics?.gainsLift ?? []
  const gainsSeries: GainsDatum[] = gains
    .filter((row) => row.cumulativeRevenueCapture !== null)
    .map((row) => ({
      decileLabel: `${Math.round(row.customerShare * 100)}%`,
      customerPct: Math.round(row.customerShare * 100),
      capturePct: Number(((row.cumulativeRevenueCapture ?? 0) * 100).toFixed(1)),
      lift: row.liftVsRandom,
    }))

  const top20 = gains.find((row) => row.decile === 2)
  const bootstrap = diagnostics?.bootstrapComparisons ?? []
  const clf = diagnostics?.classifierVsRules ?? null
  const rolling = diagnostics?.rollingWindows ?? []
  const permImp = diagnostics?.permutationImportance ?? []

  if (
    gainsSeries.length === 0 &&
    bootstrap.length === 0 &&
    !clf &&
    rolling.length === 0 &&
    runs.length === 0 &&
    diagnostics?.spearmanRank === undefined &&
    diagnostics?.intervalCoverage80 === undefined
  ) {
    return null
  }

  return (
    <div className="space-y-6">
      {/* Rank Correlation, Coverage & Gains Headline */}
      {(diagnostics?.spearmanRank !== undefined ||
        diagnostics?.intervalCoverage80 !== undefined ||
        top20?.cumulativeRevenueCapture !== undefined) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4 space-y-1">
            <div className="text-xs text-foreground-subtle">Top 20% Revenue Capture</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-accent">
              {top20?.cumulativeRevenueCapture !== null &&
              top20?.cumulativeRevenueCapture !== undefined
                ? formatPercent(top20.cumulativeRevenueCapture * 100)
                : '—'}
            </div>
            <p className="text-xs text-foreground-muted">
              {top20?.cumulativeRevenueCapture !== null &&
              top20?.cumulativeRevenueCapture !== undefined
                ? `Contacting the top 20% customers reaches ${(top20.cumulativeRevenueCapture * 100).toFixed(1)}% of future sales (${top20.liftVsRandom?.toFixed(2) ?? '—'}x lift).`
                : 'Needs positive holdout sales to compute cumulative capture.'}
            </p>
          </Card>

          <Card className="p-4 space-y-1">
            <div className="text-xs text-foreground-subtle">Spearman Rank Correlation</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-foreground">
              {diagnostics?.spearmanRank !== null && diagnostics?.spearmanRank !== undefined
                ? diagnostics.spearmanRank.toFixed(3)
                : '—'}
            </div>
            <p className="text-xs text-foreground-muted">
              Measures how accurately customers are ranked from lowest to highest spend.
            </p>
          </Card>

          <Card className="p-4 space-y-1">
            <div className="text-xs text-foreground-subtle">80% Spend Range Coverage</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-foreground">
              {diagnostics?.intervalCoverage80 !== null &&
              diagnostics?.intervalCoverage80 !== undefined
                ? formatPercent(diagnostics.intervalCoverage80 * 100)
                : '—'}
            </div>
            <p className="text-xs text-foreground-muted">
              Share of test customers whose real spend landed inside their low-to-high range.
            </p>
          </Card>
        </div>
      )}

      {/* Gains / Lift Curve + Bootstrap Significance */}
      {(gainsSeries.length > 0 || bootstrap.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {gainsSeries.length > 0 && (
            <Card className="lg:col-span-7 p-5 space-y-3 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-medium text-foreground">Cumulative Gains Curve</h2>
                  <p className="text-xs text-foreground-muted">
                    Share of holdout revenue captured by ranking customers from highest forecast
                    down.
                  </p>
                </div>
                <Badge variant="accent">Out-of-time test</Badge>
              </div>
              <div
                className="h-56 w-full min-w-0"
                role="img"
                aria-label="Cumulative gains chart showing future sales capture by customer decile"
              >
                <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={100}>
                  <AreaChart data={gainsSeries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartHex.grid} vertical={false} />
                    <XAxis
                      dataKey="decileLabel"
                      stroke={chartHex.axis}
                      fontSize={11}
                      tickLine={false}
                    />
                    <YAxis
                      stroke={chartHex.axis}
                      fontSize={11}
                      tickLine={false}
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <ReferenceLine y={50} stroke={chartHex.grid} strokeDasharray="3 3" />
                    <Tooltip content={<GainsTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="capturePct"
                      stroke={chartHex.series2}
                      fill={chartHex.series2}
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {bootstrap.length > 0 && (
            <Card
              className={
                gainsSeries.length > 0
                  ? 'lg:col-span-5 p-5 space-y-3'
                  : 'lg:col-span-12 p-5 space-y-3'
              }
            >
              <div className="space-y-1">
                <h2 className="text-sm font-medium text-foreground">
                  Bootstrap Statistical Check (95% CI)
                </h2>
                <p className="text-xs text-foreground-muted">
                  200 paired customer resamples testing whether model MAE wins are real or luck.
                </p>
              </div>
              <div className="space-y-3 pt-1">
                {bootstrap.map((b) => (
                  <div
                    key={b.baselineName}
                    className="rounded-md border border-border bg-surface-elevated/35 p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground">
                        vs {b.baselineName.replace('baseline_', '')}
                      </span>
                      <Badge variant={b.significant ? 'success' : 'warning'}>
                        {b.significant ? 'Statistically significant' : 'Inconclusive'}
                      </Badge>
                    </div>
                    <div className="font-mono text-xs text-foreground tabular-nums">
                      Mean MAE gain: {formatCurrency(b.meanImprovement, currency)} (95% CI:{' '}
                      {formatCurrency(b.ciLow, currency)} to {formatCurrency(b.ciHigh, currency)})
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
                      <div
                        className={
                          b.significant
                            ? 'h-full w-full origin-left rounded-full bg-success transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]'
                            : 'h-full w-full origin-left rounded-full bg-warning transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]'
                        }
                        style={{ transform: `scaleX(${b.pModelBetter})` }}
                      />
                    </div>
                    <p className="text-xs text-foreground-muted">
                      Model beat baseline in {formatPercent(b.pModelBetter * 100)} of bootstrap
                      resamples.
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Purchase Classifier vs Rule-Based Check & Rolling Windows */}
      {(clf || rolling.length > 0 || permImp.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {clf && (
            <Card className="lg:col-span-6 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-medium text-foreground">
                    Trained Buy Classifier vs Rule-Based Risk
                  </h2>
                  <p className="text-xs text-foreground-muted">
                    Evaluated on {formatNumber(clf.sampleCount)} holdout buyers (90d repeat rate:{' '}
                    {formatPercent(clf.positiveRate * 100)}).
                  </p>
                </div>
                <Badge
                  variant={clf.classifierRocAuc >= clf.ruleBasedRocAuc ? 'success' : 'neutral'}
                >
                  {clf.classifierRocAuc >= clf.ruleBasedRocAuc ? 'ML ahead' : 'Rules competitive'}
                </Badge>
              </div>
              <Table aria-label="Classifier vs rule-based comparison">
                <TableHeader>
                  <TableRow>
                    <TableHead>Approach</TableHead>
                    <TableHead className="text-right">ROC-AUC</TableHead>
                    <TableHead className="text-right">Brier</TableHead>
                    <TableHead className="text-right">Accuracy</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-medium text-foreground">
                      {clf.classifierModel}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {clf.classifierRocAuc.toFixed(3)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {clf.classifierBrier.toFixed(3)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatPercent(clf.classifierAccuracy * 100)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-medium text-foreground-muted">
                      Rule-Based P(Active)
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {clf.ruleBasedRocAuc.toFixed(3)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {clf.ruleBasedBrier.toFixed(3)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">
                      {formatPercent(clf.ruleBasedAccuracy * 100)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Card>
          )}

          {rolling.length > 0 && (
            <Card className={clf ? 'lg:col-span-6 p-5 space-y-3' : 'lg:col-span-12 p-5 space-y-3'}>
              <div>
                <h2 className="text-sm font-medium text-foreground">Temporal Holdout Windows</h2>
                <p className="text-xs text-foreground-muted">
                  Rolling rows refit a fixed forest before each start date. End dates are exclusive.
                  Validation selects settings for the final test. Bias is forecast minus actual.
                </p>
              </div>
              <Table aria-label="Temporal validation windows">
                <TableHeader>
                  <TableRow>
                    <TableHead>Window</TableHead>
                    <TableHead className="text-right">Customers</TableHead>
                    <TableHead className="text-right">MAE</TableHead>
                    <TableHead className="text-right">RMSE</TableHead>
                    <TableHead className="text-right">Bias</TableHead>
                    <TableHead className="text-right">Prior 90d MAE</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rolling.map((win) => (
                    <TableRow key={win.window}>
                      <TableCell className="font-mono text-xs text-foreground">
                        {win.window}
                        {win.evaluationEndExclusive && (
                          <div>until {win.evaluationEndExclusive}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatNumber(win.sampleCount)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatCurrency(win.mae, currency)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {formatCurrency(win.rmse, currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        {win.bias == null ? '\u2014' : formatCurrency(win.bias, currency)}
                      </TableCell>
                      <TableCell className="text-right">
                        {win.previous90Mae == null
                          ? '\u2014'
                          : formatCurrency(win.previous90Mae, currency)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      )}

      {/* Saved Model Run History & Provenance */}
      {runs.length > 0 && (
        <Card className="vyora-below-fold overflow-hidden">
          <div className="border-b border-border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium text-foreground">Saved Model Run History</h2>
              <p className="text-xs text-foreground-muted mt-0.5">
                Stored artifacts with random seed and SHA-256 data fingerprint for reproducibility.
              </p>
            </div>
          </div>
          <Table aria-label="Saved model runs">
            <TableHeader className="bg-surface-elevated/40">
              <TableRow>
                <TableHead>Run ID</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Cutoff</TableHead>
                <TableHead className="text-right">Seed</TableHead>
                <TableHead>Data Hash</TableHead>
                <TableHead className="text-right">Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => (
                <TableRow key={run.modelRunId}>
                  <TableCell className="font-mono text-xs text-foreground">
                    {run.modelRunId}
                  </TableCell>
                  <TableCell className="text-xs text-foreground-muted">
                    {run.modelName} ({run.version})
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground-muted">
                    {formatDate(run.cutoffDate)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">{run.seed ?? '—'}</TableCell>
                  <TableCell className="font-mono text-xs text-foreground-muted">
                    {run.dataHash ? `${run.dataHash.slice(0, 12)}…` : '—'}
                  </TableCell>
                  <TableCell className="text-right text-xs text-foreground-muted">
                    {formatDate(run.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
