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
          {item.lift.toFixed(2)}x better than picking randomly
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
            <div className="text-xs text-foreground-subtle">Sales From Your Top 20%</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-accent">
              {top20?.cumulativeRevenueCapture !== null &&
              top20?.cumulativeRevenueCapture !== undefined
                ? formatPercent(top20.cumulativeRevenueCapture * 100)
                : '—'}
            </div>
            <p className="text-xs text-foreground-muted">
              {top20?.cumulativeRevenueCapture !== null &&
              top20?.cumulativeRevenueCapture !== undefined
                ? `Reaching out to your top 20% covers ${(top20.cumulativeRevenueCapture * 100).toFixed(1)}% of future sales (${top20.liftVsRandom?.toFixed(2) ?? '—'}x better than random).`
                : 'Needs positive test sales to calculate this share.'}
            </p>
          </Card>

          <Card className="p-4 space-y-1">
            <div className="text-xs text-foreground-subtle">Ranking Accuracy</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-foreground">
              {diagnostics?.spearmanRank !== null && diagnostics?.spearmanRank !== undefined
                ? diagnostics.spearmanRank.toFixed(3)
                : '—'}
            </div>
            <p className="text-xs text-foreground-muted">
              How well customers are sorted from lowest to highest spend (1.0 is perfect).
            </p>
          </Card>

          <Card className="p-4 space-y-1">
            <div className="text-xs text-foreground-subtle">Hit Rate Inside Our Range</div>
            <div className="font-mono text-xl font-semibold tabular-nums text-foreground">
              {diagnostics?.intervalCoverage80 !== null &&
              diagnostics?.intervalCoverage80 !== undefined
                ? formatPercent(diagnostics.intervalCoverage80 * 100)
                : '—'}
            </div>
            <p className="text-xs text-foreground-muted">
              How often real sales landed between our low and high estimate (goal: ~80%).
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
                  <h2 className="text-sm font-medium text-foreground">
                    How Much Sales Your Top Customers Drive
                  </h2>
                  <p className="text-xs text-foreground-muted">
                    Share of later sales you reach when contacting top-ranked customers first.
                  </p>
                </div>
                <Badge variant="accent">Unseen orders</Badge>
              </div>
              <div
                className="h-56 w-full min-w-0"
                role="img"
                aria-label="Chart showing share of future sales reached by top customer groups"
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
                  Is the Improvement Real or Just Luck?
                </h2>
                <p className="text-xs text-foreground-muted">
                  Re-tests 200 random mixes of customers to see if beating simple guesses holds up.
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
                        {b.significant ? 'Clear win' : 'Too close to call'}
                      </Badge>
                    </div>
                    <div className="font-mono text-xs text-foreground tabular-nums">
                      Avg. saved error: {formatCurrency(b.meanImprovement, currency)} (likely{' '}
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
                      Beat the simple guess in {formatPercent(b.pModelBetter * 100)} of re-checks.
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
                    Repeat-Buyer Check: Model vs. Simple Rules
                  </h2>
                  <p className="text-xs text-foreground-muted">
                    Checked on {formatNumber(clf.sampleCount)} customers (
                    {formatPercent(clf.positiveRate * 100)} bought again in 90 days).
                  </p>
                </div>
                <Badge
                  variant={clf.classifierRocAuc >= clf.ruleBasedRocAuc ? 'success' : 'neutral'}
                >
                  {clf.classifierRocAuc >= clf.ruleBasedRocAuc ? 'Model ahead' : 'Rules close'}
                </Badge>
              </div>
              <Table aria-label="Repeat-buyer model vs simple rules">
                <TableHeader>
                  <TableRow>
                    <TableHead>Method</TableHead>
                    <TableHead className="text-right">Ranking Score</TableHead>
                    <TableHead className="text-right">Error</TableHead>
                    <TableHead className="text-right">Right %</TableHead>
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
                      Simple Rules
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
                <h2 className="text-sm font-medium text-foreground">
                  Checks on Past 90-Day Periods
                </h2>
                <p className="text-xs text-foreground-muted">
                  Each row tests the forecast on a different past window. Negative bias means
                  forecasts ran slightly low; positive means slightly high.
                </p>
              </div>
              <Table aria-label="Past 90-day checks">
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead className="text-right">Customers</TableHead>
                    <TableHead className="text-right">Avg. Miss</TableHead>
                    <TableHead className="text-right">Big-Miss Score</TableHead>
                    <TableHead className="text-right">High / Low</TableHead>
                    <TableHead className="text-right">Last 90d Miss</TableHead>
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
              <h2 className="text-sm font-medium text-foreground">Past Forecast Runs</h2>
              <p className="text-xs text-foreground-muted mt-0.5">
                Every saved forecast along with the date it used and its file ID.
              </p>
            </div>
          </div>
          <Table aria-label="Past forecast runs">
            <TableHeader className="bg-surface-elevated/40">
              <TableRow>
                <TableHead>Run ID</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Data Ends On</TableHead>
                <TableHead className="text-right">Seed</TableHead>
                <TableHead>File ID</TableHead>
                <TableHead className="text-right">Saved</TableHead>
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
