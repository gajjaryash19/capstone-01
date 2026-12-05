import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertCircle, CheckCircle2, Info, Layers } from 'lucide-react'
import { useModelEvaluation } from '@/hooks/useClvQueries'
import { useChartTheme } from '@/hooks/useChartTheme'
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui'
import { EmptyState, ErrorState } from '@/components/feedback'

export function PredictionsPage() {
  const { data, isLoading, isError, error, refetch } = useModelEvaluation()
  const chart = useChartTheme()

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
        </div>
        <Skeleton className="h-80 rounded-lg" />
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Unable to load model evaluation"
        message={error instanceof Error ? error.message : 'Request failed'}
        onRetry={() => refetch()}
      />
    )
  }

  if (!data) {
    return (
      <EmptyState
        title="No model evaluation found"
        description="Run the offline ML pipeline and import evaluation metrics to view baseline comparisons."
      />
    )
  }

  const splitNames = Object.keys(data.splits)

  return (
    <div className="space-y-6">
      <PageHeader
        title="90-Day Forecast & Model Evaluation"
        description="Honest out-of-time evaluation comparing the batch model against a naive historical baseline."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-[11px]">
              Cutoff: {data.cutoffDate}
            </Badge>
            <Badge variant="accent" className="font-mono text-[11px]">
              {data.version}
            </Badge>
          </div>
        }
      />

      {/* Model Run Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-foreground-muted">Model</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-semibold text-foreground">{data.modelName}</div>
            <p className="text-[11px] font-mono text-foreground-muted mt-1">{data.modelRunId}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-foreground-muted">
              Forecast Horizon
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">{data.horizonDays} days</div>
            <p className="text-[11px] text-foreground-muted mt-1">Fixed-horizon CLV proxy</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-foreground-muted">
              Training Cohort
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums">
              {data.trainingCohortSize.toLocaleString()}
            </div>
            <p className="text-[11px] text-foreground-muted mt-1">{data.dataSourceVersion}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-foreground-muted">Run Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" />
              <span className="text-sm font-semibold capitalize">{data.status}</span>
            </div>
            <p className="text-[11px] text-foreground-muted mt-1">Chronological validation</p>
          </CardContent>
        </Card>
      </div>

      {/* Baseline vs Model Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Holdout Error Comparison (Lower is Better)</CardTitle>
            <CardDescription>
              Test-period MAE and RMSE vs. naive historical baseline
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.comparison.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-foreground-muted">
                No comparison metrics available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.comparison}
                  margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                  <XAxis dataKey="metric" stroke={chart.axis} fontSize={11} tickLine={false} />
                  <YAxis stroke={chart.axis} fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chart.tooltipBg,
                      borderColor: chart.tooltipBorder,
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="baseline"
                    name="Baseline"
                    fill={chart.series4}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar dataKey="model" name="Model" fill={chart.series2} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-accent" />
              Metrics by Chronological Split
            </CardTitle>
            <CardDescription>Train, validation, and untouched final test metrics</CardDescription>
          </CardHeader>
          <CardContent>
            {splitNames.length === 0 ? (
              <p className="text-xs text-foreground-muted">No split metrics recorded.</p>
            ) : (
              <Tabs defaultValue={splitNames[0]}>
                <TabsList>
                  {splitNames.map((name) => (
                    <TabsTrigger key={name} value={name} className="capitalize">
                      {name}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {splitNames.map((name) => (
                  <TabsContent key={name} value={name}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Metric</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead className="text-right">Value</TableHead>
                          <TableHead className="text-right">Samples</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.splits[name].map((m, idx) => (
                          <TableRow key={`${m.metricName}-${idx}`}>
                            <TableCell className="font-mono font-medium">{m.metricName}</TableCell>
                            <TableCell>
                              <Badge variant={m.isBaseline ? 'secondary' : 'accent'}>
                                {m.isBaseline ? 'Baseline' : 'Model'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono tabular-nums">
                              {m.metricValue.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-right font-mono tabular-nums text-foreground-muted">
                              {m.sampleCount}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TabsContent>
                ))}
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Limitations & Scope Guardrails */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5 text-sm">
            <Info className="h-4 w-4 text-foreground-muted" />
            Model Limitations &amp; Interpretation Notes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-xs text-foreground-muted">
            {data.limitations.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <AlertCircle className="h-3.5 w-3.5 text-warning shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}

export default PredictionsPage
