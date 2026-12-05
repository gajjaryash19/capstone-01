import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ArrowRight, Calendar, RefreshCw, Sparkles, TrendingUp, Users } from 'lucide-react'
import { useDashboardSummary } from '@/hooks/useClvQueries'
import { useChartTheme } from '@/hooks/useChartTheme'
import { formatCurrency } from '@/lib/formatters'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@/components/ui'
import { ErrorState, EmptyState } from '@/components/feedback'

export function OverviewPage() {
  const [segment, setSegment] = useState('all')
  const { data, isLoading, isError, error, refetch, isFetching } = useDashboardSummary(
    '90d',
    segment,
  )
  const chart = useChartTheme()

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-80 lg:col-span-2 rounded-lg" />
          <Skeleton className="h-80 rounded-lg" />
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Unable to load executive summary"
        message={error instanceof Error ? error.message : 'Backend API request failed.'}
        onRetry={() => refetch()}
      />
    )
  }

  if (!data || data.totalCustomers === 0) {
    return (
      <EmptyState
        title="No customer analytics loaded"
        description="Seed the database or run the offline data pipeline import to populate summary metrics."
        action={
          <Button onClick={() => refetch()} variant="outline" size="sm">
            Retry
          </Button>
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        description="Historical customer performance and 90-day batch revenue forecasts."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="outline" className="font-mono text-[11px] gap-1.5 py-1">
              <Calendar className="h-3 w-3 text-foreground-muted" />
              Cutoff: {data.cutoffDate}
            </Badge>
            <Select value={segment} onValueChange={setSegment}>
              <SelectTrigger className="w-[150px] bg-surface">
                <SelectValue placeholder="All Segments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Segments</SelectItem>
                <SelectItem value="enterprise">Enterprise</SelectItem>
                <SelectItem value="mid-market">Mid-Market</SelectItem>
                <SelectItem value="growth">Growth</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-foreground-muted">
              Identified Customers
            </CardTitle>
            <Users className="h-4 w-4 text-foreground-subtle" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {data.totalCustomers.toLocaleString()}
            </div>
            <p className="text-[11px] text-foreground-muted mt-1">
              {data.highValueCount} high-value • {data.atRiskCount} high churn risk
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-foreground-muted">
              Historical Net Revenue
            </CardTitle>
            <Badge variant="secondary" className="text-[10px]">
              Observed
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {formatCurrency(data.historicalRevenue)}
            </div>
            <p className="text-[11px] text-foreground-muted mt-1">
              Currency: {data.currency} up to {data.cutoffDate}
            </p>
          </CardContent>
        </Card>

        <Card className="border-accent/30 bg-accent-muted/20">
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-foreground-muted">
              90-Day Predicted Revenue
            </CardTitle>
            <Badge variant="accent" className="text-[10px]">
              Forecast
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums text-accent">
              {formatCurrency(data.predictedClvTotal)}
            </div>
            <p className="text-[11px] text-foreground-muted mt-1">
              Mean {formatCurrency(data.averageClv)} / account (90d proxy)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-xs font-medium text-foreground-muted">
              Repeat Purchase Rate
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {data.repeatPurchaseRate.toFixed(1)}%
            </div>
            <p className="text-[11px] text-foreground-muted mt-1">Accounts with frequency &ge; 1</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Observed vs. 90-Day Forecast Trajectory</CardTitle>
                <CardDescription>
                  Historical monthly cohort revenue compared with batch model projections
                </CardDescription>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-foreground-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#0f172a]" />
                  Observed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#2563eb]" />
                  Predicted (90d)
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="h-72">
            {data.trajectory.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-foreground-muted">
                No trajectory points returned for this selection.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.trajectory}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                  <XAxis
                    dataKey="month"
                    stroke={chart.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke={chart.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `$${(Number(v) / 1000).toFixed(0)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chart.tooltipBg,
                      borderColor: chart.tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [formatCurrency(Number(value ?? 0)), '']}
                  />
                  <Area
                    type="monotone"
                    dataKey="observedClv"
                    name="Observed"
                    stroke={chart.series1}
                    fill={chart.series1}
                    fillOpacity={0.08}
                    strokeWidth={2}
                    connectNulls
                  />
                  <Area
                    type="monotone"
                    dataKey="predictedClv"
                    name="Predicted (90d)"
                    stroke={chart.series2}
                    fill={chart.series2}
                    fillOpacity={0.12}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue by Customer Tier</CardTitle>
            <CardDescription>Share of historical revenue across RFM tiers</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.tierDistribution.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-foreground-muted">
                No tier breakdown available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.tierDistribution}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} horizontal={false} />
                  <XAxis
                    type="number"
                    stroke={chart.axis}
                    fontSize={11}
                    tickFormatter={(v) => `${v}%`}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    stroke={chart.axis}
                    fontSize={11}
                    width={84}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chart.tooltipBg,
                      borderColor: chart.tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [`${Number(value ?? 0).toFixed(1)}%`, 'Revenue Share']}
                  />
                  <Bar dataKey="revenueShare" fill={chart.series2} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Segment Health & Actionable Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Segment Health</CardTitle>
              <CardDescription>Observed retention and spend per customer group</CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm" className="gap-1">
              <Link to="/app/customers">
                Directory <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border">
              {data.segmentHealth.map((seg) => (
                <div key={seg.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-foreground">{seg.name}</div>
                    <div className="text-[11px] text-foreground-muted">
                      {seg.customerCount} customers • Avg {formatCurrency(seg.averageSpend)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs tabular-nums">
                      {seg.retentionRate.toFixed(0)}% ret.
                    </span>
                    <Badge
                      variant={
                        seg.churnRisk === 'high'
                          ? 'destructive'
                          : seg.churnRisk === 'moderate'
                            ? 'warning'
                            : 'success'
                      }
                    >
                      {seg.churnRisk}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-accent" />
                Analyst Highlights
              </CardTitle>
              <CardDescription>Descriptive findings from the latest batch run</CardDescription>
            </div>
            {data.modelMetadata && (
              <Badge variant="outline" className="font-mono text-[10px]">
                {data.modelMetadata.version}
              </Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {data.actionableInsights.length === 0 ? (
              <p className="text-xs text-foreground-muted">No highlights generated.</p>
            ) : (
              data.actionableInsights.map((insight) => (
                <div
                  key={insight.id}
                  className="rounded-lg border border-border bg-background/60 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">{insight.title}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {insight.cohortTarget}
                    </Badge>
                  </div>
                  <p className="text-xs text-foreground-muted leading-relaxed">
                    {insight.description}
                  </p>
                  <p className="text-[11px] font-medium text-accent">
                    Next step: {insight.recommendedAction}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default OverviewPage
