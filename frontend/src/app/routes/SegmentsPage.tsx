import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useDashboardSummary } from '@/hooks/useClvQueries'
import { useChartTheme } from '@/hooks/useChartTheme'
import { formatCurrency } from '@/lib/formatters'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'
import { EmptyState, ErrorState } from '@/components/feedback'

export function SegmentsPage() {
  const { data, isLoading, isError, error, refetch } = useDashboardSummary()
  const chart = useChartTheme()

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-72 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Unable to load customer segments"
        message={error instanceof Error ? error.message : 'Request failed'}
        onRetry={() => refetch()}
      />
    )
  }

  if (!data || data.segmentHealth.length === 0) {
    return (
      <EmptyState
        title="No segment data available"
        description="Import customer metrics to view RFM segment health and revenue share."
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Segments"
        description="Descriptive RFM customer groups based on historical purchasing behavior."
        actions={
          <Badge variant="outline" className="font-mono text-[11px]">
            Cutoff: {data.cutoffDate}
          </Badge>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Average Historical Spend by Segment</CardTitle>
          <CardDescription>Observed mean revenue per customer across RFM groups</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.segmentHealth} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
              <XAxis dataKey="name" stroke={chart.axis} fontSize={11} tickLine={false} />
              <YAxis
                stroke={chart.axis}
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${v}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: chart.tooltipBg,
                  borderColor: chart.tooltipBorder,
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Avg Spend']}
              />
              <Bar dataKey="averageSpend" fill={chart.series1} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Segment Performance Breakdown</CardTitle>
          <CardDescription>Descriptive metrics only — not causal campaign effects</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Segment</TableHead>
                <TableHead className="text-right">Customers</TableHead>
                <TableHead className="text-right">Avg Spend</TableHead>
                <TableHead className="text-right">Retention Rate</TableHead>
                <TableHead>Churn Risk</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.segmentHealth.map((seg) => (
                <TableRow key={seg.id}>
                  <TableCell className="font-medium">{seg.name}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {seg.customerCount}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatCurrency(seg.averageSpend)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {seg.retentionRate.toFixed(1)}%
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        seg.churnRisk === 'high'
                          ? 'destructive'
                          : seg.churnRisk === 'moderate'
                            ? 'warning'
                            : 'success'
                      }
                      dot
                    >
                      {seg.churnRisk}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

export default SegmentsPage
