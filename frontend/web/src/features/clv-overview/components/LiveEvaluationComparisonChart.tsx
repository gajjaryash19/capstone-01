import { memo, useMemo, useState } from 'react'
import { m, useReducedMotion } from 'motion/react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { useChartTheme } from '@/hooks/useChartTheme'
import { formatCurrency, formatCompactAxisTick } from '@/lib/formatters'
import { DURATION, EASINGS, getChartAnimationProps } from '@/styles/motion'
import { cn } from '@/lib/utils'
import type { ModelEvaluationResponse } from '@/services/analytics'

interface LiveEvaluationComparisonChartProps {
  comparison: ModelEvaluationResponse['comparison']
  splits?: ModelEvaluationResponse['splits']
  modelName: string | null
  currency: string
}

interface ComparisonPoint {
  label: string
  metric: string
  baselineName: string
  model: number
  baseline: number
  improvementPct: number | null
}

interface ChartTooltipProps {
  active?: boolean
  payload?: Array<{
    payload?: ComparisonPoint
  }>
  currency: string
  splitLabel: string
}

function ComparisonTooltip({ active, payload, currency, splitLabel }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-sm min-w-53.75">
      <div className="border-b border-border/80 pb-1.5 mb-2 flex items-center justify-between gap-2">
        <span className="font-medium text-foreground">
          {point.metric} ({splitLabel})
        </span>
        <span className="font-mono text-xs text-foreground-muted">{point.baselineName}</span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-foreground-muted">Model miss</span>
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {formatCurrency(point.model, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-foreground-muted">Simple guess miss</span>
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {formatCurrency(point.baseline, currency)}
          </span>
        </div>
        {point.improvementPct !== null && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-border/60">
            <span className="text-foreground-muted">Difference</span>
            <span
              className={cn(
                'font-mono font-semibold',
                point.improvementPct >= 0 ? 'text-accent' : 'text-warning',
              )}
            >
              {point.improvementPct >= 0
                ? `${point.improvementPct.toFixed(1)}% lower`
                : `${Math.abs(point.improvementPct).toFixed(1)}% higher`}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

const CHART_MARGIN = { top: 12, right: 16, left: -4, bottom: 0 }

function buildSplitComparison(
  splitRows: ModelEvaluationResponse['splits'][string] | undefined,
): ComparisonPoint[] {
  if (!splitRows || splitRows.length === 0) return []
  const modelMetrics = splitRows.filter((r) => !r.isBaseline)
  const baselineMetrics = splitRows.filter((r) => r.isBaseline)
  const points: ComparisonPoint[] = []

  for (const base of baselineMetrics) {
    // Parse standard naming e.g. "baseline_mean_mae" or "mean_mae" -> find matching metric MAE / RMSE
    const upper = base.metricName.toUpperCase()
    const metricType = upper.includes('RMSE') ? 'RMSE' : upper.includes('MAE') ? 'MAE' : null
    if (!metricType) continue

    const matchingModel = modelMetrics.find(
      (m) => m.metricName.split('.').pop()?.toUpperCase() === metricType,
    )
    if (!matchingModel) continue

    const cleanBaselineName = base.metricName
      .replace(/^baseline[_-]?/i, '')
      .replace(/[._-]?(mae|rmse)$/i, '')
      .replace(/_/g, ' ')
      .trim()

    const improvementPct =
      base.metricValue > 0
        ? ((base.metricValue - matchingModel.metricValue) / base.metricValue) * 100
        : null

    points.push({
      label: `${metricType} vs ${cleanBaselineName || base.metricName}`,
      metric: metricType,
      baselineName: cleanBaselineName || base.metricName,
      model: matchingModel.metricValue,
      baseline: base.metricValue,
      improvementPct,
    })
  }
  return points
}

function LiveEvaluationComparisonChartComponent({
  comparison,
  splits,
  modelName,
  currency,
}: LiveEvaluationComparisonChartProps) {
  const chartHex = useChartTheme()
  const shouldReduceMotion = useReducedMotion()
  const chartMotion = getChartAnimationProps(shouldReduceMotion)
  const hasValidationSplit = Boolean(splits?.validation && splits.validation.length > 0)
  const [selectedSplit, setSelectedSplit] = useState<'test' | 'validation'>('test')

  const testChartData = useMemo<ComparisonPoint[]>(
    () =>
      comparison.map((item) => ({
        label: `${item.metric} vs ${item.baselineName.replace('baseline_', '')}`,
        metric: item.metric,
        baselineName: item.baselineName,
        model: item.model,
        baseline: item.baseline,
        improvementPct: item.improvementPct,
      })),
    [comparison],
  )

  const validationChartData = useMemo<ComparisonPoint[]>(
    () => buildSplitComparison(splits?.validation),
    [splits],
  )

  const activeSplit: 'test' | 'validation' =
    selectedSplit === 'validation' && validationChartData.length > 0 ? 'validation' : 'test'
  const chartData = activeSplit === 'validation' ? validationChartData : testChartData
  const splitLabel = activeSplit === 'validation' ? 'Practice Check' : 'Final Test'

  if (testChartData.length === 0 && validationChartData.length === 0) return null

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border/80">
        <div>
          <CardTitle>How Close Were the Forecasts? (Lower is Better)</CardTitle>
          <CardDescription className="mt-1">
            Comparing {modelName ?? 'our model'} against simple guesses in {currency}.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasValidationSplit && validationChartData.length > 0 ? (
            <div
              className="relative grid grid-cols-2 items-center rounded-full border border-border bg-surface p-0.5 text-xs"
              role="group"
              aria-label="Evaluation split selector"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-foreground shadow-xs transition-transform duration-160 ease-[cubic-bezier(0.23,1,0.32,1)]',
                  activeSplit === 'validation' ? 'translate-x-full' : 'translate-x-0',
                )}
              />
              <button
                type="button"
                onClick={() => setSelectedSplit('test')}
                aria-pressed={activeSplit === 'test'}
                className={cn(
                  'relative z-10 rounded-full px-3 py-1 text-xs transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  activeSplit === 'test'
                    ? 'text-background font-medium'
                    : 'text-foreground-muted hover:text-foreground',
                )}
              >
                Test
              </button>
              <button
                type="button"
                onClick={() => setSelectedSplit('validation')}
                aria-pressed={activeSplit === 'validation'}
                className={cn(
                  'relative z-10 rounded-full px-3 py-1 text-xs transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  activeSplit === 'validation'
                    ? 'text-background font-medium'
                    : 'text-foreground-muted hover:text-foreground',
                )}
              >
                Validation
              </button>
            </div>
          ) : (
            <Badge variant="neutral" className="text-xs">
              Test Split · {currency}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4 min-w-0 space-y-4">
        {chartData.some((d) => d.improvementPct !== null) && (
          <m.div
            key={activeSplit}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : DURATION.fast, ease: EASINGS.out }}
            className="flex flex-wrap items-center gap-2"
          >
            {chartData
              .filter((d) => d.improvementPct !== null)
              .map((d) => {
                const delta = d.improvementPct ?? 0
                const better = delta >= 0
                return (
                  <Badge
                    key={`${d.metric}-${d.baselineName}`}
                    variant={better ? 'accent' : 'warning'}
                    className="font-mono text-xs tabular-nums"
                  >
                    {d.metric}{' '}
                    {better ? `-${delta.toFixed(1)}%` : `+${Math.abs(delta).toFixed(1)}%`} vs{' '}
                    {d.baselineName.replace('baseline_', '')}
                  </Badge>
                )
              })}
          </m.div>
        )}
        <div
          className="h-64 sm:h-72 w-full min-w-0"
          role="img"
          aria-label="Bar chart comparing model prediction error against baseline error"
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={100}>
            <BarChart data={chartData} margin={CHART_MARGIN}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartHex.grid} vertical={false} />
              <XAxis
                dataKey="label"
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
                content={<ComparisonTooltip currency={currency} splitLabel={splitLabel} />}
                cursor={{ fill: chartHex.cursor }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              <Bar
                dataKey="model"
                name={modelName ?? 'Our Model'}
                fill={chartHex.series2}
                radius={[3, 3, 0, 0]}
                maxBarSize={38}
                {...chartMotion}
              />
              <Bar
                dataKey="baseline"
                name="Simple Guess"
                fill={chartHex.series3}
                radius={[3, 3, 0, 0]}
                maxBarSize={38}
                {...chartMotion}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export const LiveEvaluationComparisonChart = memo(LiveEvaluationComparisonChartComponent)
export default LiveEvaluationComparisonChart
