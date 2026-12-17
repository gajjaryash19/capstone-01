import { memo, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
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
  ReferenceLine,
} from 'recharts'
import { ArrowRight } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { useChartTheme } from '@/hooks/useChartTheme'
import { formatCurrency, formatCompactAxisTick } from '@/lib/formatters'
import { getChartAnimationProps } from '@/styles/motion'
import type { CustomerSummaryResponse } from '@/services/analytics'

interface LiveTopForecastsChartProps {
  customers: CustomerSummaryResponse[]
  currency: string
}

interface AccountChartPoint {
  id: string
  label: string
  fullName: string
  predicted90d: number
  historicalRevenue: number
  totalOrders: number | null
}

interface TooltipProps {
  active?: boolean
  payload?: Array<{ payload?: AccountChartPoint }>
  currency: string
}

function ForecastAccountTooltip({ active, payload, currency }: TooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload
  if (!point) return null

  return (
    <div className="rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-sm min-w-[210px]">
      <div className="border-b border-border/80 pb-1.5 mb-2 font-medium text-foreground">
        {point.fullName}
      </div>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-foreground-muted">Predicted 90d</span>
          <span className="font-mono font-semibold tabular-nums text-accent">
            {formatCurrency(point.predicted90d, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-foreground-muted">Historical Net</span>
          <span className="font-mono font-semibold tabular-nums text-foreground">
            {formatCurrency(point.historicalRevenue, currency)}
          </span>
        </div>
        {point.totalOrders !== null && (
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-border/60">
            <span className="text-foreground-muted">Orders</span>
            <span className="font-mono tabular-nums text-foreground">{point.totalOrders}</span>
          </div>
        )}
      </div>
    </div>
  )
}

const MARGIN = { top: 12, right: 16, left: -4, bottom: 0 }

function LiveTopForecastsChartComponent({ customers, currency }: LiveTopForecastsChartProps) {
  const navigate = useNavigate()
  const chartHex = useChartTheme()
  const shouldReduceMotion = useReducedMotion()
  const chartMotion = getChartAnimationProps(shouldReduceMotion)

  const chartData = useMemo<AccountChartPoint[]>(
    () =>
      customers
        .filter((c) => c.predictedClv !== null)
        .slice(0, 8)
        .map((c) => {
          const fullName = c.name?.trim() || `ID ${c.id}`
          const label = c.name
            ? c.name.length > 12
              ? `${c.name.slice(0, 11)}…`
              : c.name
            : `ID ${c.id}`
          return {
            id: c.id,
            label,
            fullName,
            predicted90d: c.predictedClv ?? 0,
            historicalRevenue: c.historicalRevenue ?? 0,
            totalOrders: c.totalOrders,
          }
        }),
    [customers],
  )

  if (chartData.length === 0) return null

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border/80">
        <div>
          <CardTitle>Highest Predicted 90-Day Accounts</CardTitle>
          <CardDescription className="mt-1">
            Live backend top accounts ranked by expected 90-day net revenue against historical net
            ledger totals.
          </CardDescription>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/app/predictions')}
          className="shrink-0 gap-1.5 text-xs"
        >
          <span>All Predictions</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </CardHeader>

      <CardContent className="pt-5 min-w-0">
        <div
          className="h-64 sm:h-72 w-full min-w-0"
          role="img"
          aria-label="Bar chart showing top predicted 90-day revenue customers alongside historical net revenue"
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={100}>
            <BarChart data={chartData} margin={MARGIN}>
              <CartesianGrid strokeDasharray="3 3" stroke={chartHex.grid} vertical={false} />
              <ReferenceLine y={0} stroke={chartHex.grid} />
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
                content={<ForecastAccountTooltip currency={currency} />}
                cursor={{ fill: chartHex.cursor }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              <Bar
                dataKey="predicted90d"
                name="Predicted 90d Revenue"
                fill={chartHex.series2}
                radius={[3, 3, 0, 0]}
                maxBarSize={32}
                {...chartMotion}
                onClick={(entry) => {
                  const id = (entry as { id?: string } | undefined)?.id
                  if (id) navigate(`/app/customers/${encodeURIComponent(id)}`)
                }}
                className="cursor-pointer"
              />
              <Bar
                dataKey="historicalRevenue"
                name="Historical Net Revenue"
                fill={chartHex.series1}
                radius={[3, 3, 0, 0]}
                maxBarSize={32}
                {...chartMotion}
                onClick={(entry) => {
                  const id = (entry as { id?: string } | undefined)?.id
                  if (id) navigate(`/app/customers/${encodeURIComponent(id)}`)
                }}
                className="cursor-pointer"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export const LiveTopForecastsChart = memo(LiveTopForecastsChartComponent)
export default LiveTopForecastsChart
