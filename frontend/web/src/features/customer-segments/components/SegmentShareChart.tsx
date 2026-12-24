import { memo, useMemo } from 'react'
import { useReducedMotion } from 'motion/react'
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
import { useChartTheme } from '@/hooks/useChartTheme'
import { formatCurrency, formatNumber, formatPercent } from '@/lib/formatters'
import { getChartAnimationProps } from '@/styles/motion'
import type { DashboardSummaryResponse } from '@/services/analytics'

interface SegmentShareChartProps {
  tierDistribution: DashboardSummaryResponse['tierDistribution']
  currency: string
}

interface SharePoint {
  label: string
  customerShare: number
  revenueShare: number
  customerCount: number
  avgClv: number | null
}

function ShareTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean
  payload?: Array<{ payload?: SharePoint }>
  currency: string
}) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-sm min-w-53.75">
      <div className="border-b border-border/80 pb-1.5 mb-2 flex items-center justify-between gap-2">
        <span className="font-medium text-foreground">{point.label}</span>
        <span className="font-mono text-xs text-foreground-muted tabular-nums">
          {formatNumber(point.customerCount)} buyers
        </span>
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-foreground-muted">Share of Buyers</span>
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {formatPercent(point.customerShare)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-foreground-muted">Share of Sales</span>
          <span className="font-mono font-semibold tabular-nums text-accent">
            {formatPercent(point.revenueShare)}
          </span>
        </div>
        {point.avgClv !== null && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-border/60">
            <span className="text-foreground-muted">Avg. Expected 90d</span>
            <span className="font-mono tabular-nums text-foreground">
              {formatCurrency(point.avgClv, currency)}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

const CHART_MARGIN = { top: 8, right: 16, left: -8, bottom: 0 }

function SegmentShareChartComponent({ tierDistribution, currency }: SegmentShareChartProps) {
  const chartHex = useChartTheme()
  const shouldReduceMotion = useReducedMotion()
  const chartMotion = getChartAnimationProps(shouldReduceMotion)

  const chartData = useMemo<SharePoint[]>(
    () =>
      tierDistribution
        .filter((t) => t.customerShare !== null || t.revenueShare !== null)
        .map((t) => ({
          label: t.label.length > 14 ? `${t.label.slice(0, 13)}…` : t.label,
          customerShare: t.customerShare ?? 0,
          revenueShare: t.revenueShare ?? 0,
          customerCount: t.customerCount,
          avgClv: t.avgClv,
        })),
    [tierDistribution],
  )

  if (chartData.length === 0) return null

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="pb-4 border-b border-border/80">
        <CardTitle>Share of Buyers vs. Share of Sales</CardTitle>
        <CardDescription className="mt-1">
          Compares how many customers are in each group against how much of your past sales (after
          returns) they bring in.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-5 min-w-0">
        <div
          className="h-60 sm:h-64 w-full min-w-0"
          role="img"
          aria-label="Bar chart comparing customer share percentage and sales share percentage by customer group"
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
                tickFormatter={(val) => `${val}%`}
                domain={[0, 'auto']}
              />
              <Tooltip
                content={<ShareTooltip currency={currency} />}
                cursor={{ fill: chartHex.cursor }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              <Bar
                dataKey="customerShare"
                name="Share of Buyers (%)"
                fill={chartHex.series3}
                radius={[3, 3, 0, 0]}
                maxBarSize={36}
                {...chartMotion}
              />
              <Bar
                dataKey="revenueShare"
                name="Share of Sales (%)"
                fill={chartHex.series2}
                radius={[3, 3, 0, 0]}
                maxBarSize={36}
                {...chartMotion}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export const SegmentShareChart = memo(SegmentShareChartComponent)
export default SegmentShareChart
