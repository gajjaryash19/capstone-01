import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Calendar, Globe, Mail, ShieldAlert, TrendingUp } from 'lucide-react'
import { useCustomerDetail } from '@/hooks/useClvQueries'
import { formatCurrency } from '@/lib/formatters'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Separator,
  Skeleton,
} from '@/components/ui'
import { EmptyState, ErrorState } from '@/components/feedback'

export function CustomerProfilePage() {
  const { customerId } = useParams<{ customerId: string }>()
  const { data, isLoading, isError, error, refetch } = useCustomerDetail(customerId)

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-32 w-full rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link to="/app/customers">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Customers
          </Link>
        </Button>
        <ErrorState
          title="Customer could not be loaded"
          message={error instanceof Error ? error.message : 'Customer record not found.'}
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  if (!data) {
    return (
      <EmptyState
        title="Customer not found"
        description="No customer record matches this identifier."
      />
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <Link to="/app/customers">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Customers
          </Link>
        </Button>
      </div>

      {/* Customer Header */}
      <Card>
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{data.name}</h1>
              <Badge variant="outline" className="font-mono text-[11px]">
                {data.id}
              </Badge>
              <Badge variant="secondary">{data.segment}</Badge>
              <Badge
                variant={
                  data.churnRisk === 'high'
                    ? 'destructive'
                    : data.churnRisk === 'moderate'
                      ? 'warning'
                      : 'success'
                }
                dot
              >
                {data.churnRisk} risk ({(data.churnProbability * 100).toFixed(0)}%)
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-foreground-muted">
              {data.country && (
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5" /> {data.country}
                </span>
              )}
              {data.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" /> {data.email}
                </span>
              )}
              {data.lastPurchaseDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Last purchase: {data.lastPurchaseDate}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-6 shrink-0">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-foreground-muted">
                Historical (Observed)
              </div>
              <div className="text-xl font-semibold tabular-nums">
                {formatCurrency(data.historicalRevenue)}
              </div>
            </div>
            <Separator orientation="vertical" className="h-10" />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-accent font-medium">
                90d Forecast (Est.)
              </div>
              <div className="text-xl font-semibold tabular-nums text-accent">
                {data.predictedClv !== null ? formatCurrency(data.predictedClv) : 'N/A'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Observed RFM vs Batch Prediction */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Observed RFM &amp; Purchase History</CardTitle>
              <Badge variant="secondary">Observed</Badge>
            </div>
            <CardDescription>
              Calculated strictly from transactions on or before snapshot cutoff
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!data.rfm ? (
              <p className="text-xs text-foreground-muted">No RFM snapshot available.</p>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-border p-3.5">
                  <div className="text-[11px] text-foreground-muted">Recency</div>
                  <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                    {data.rfm.recencyDays} days
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3.5">
                  <div className="text-[11px] text-foreground-muted">Frequency</div>
                  <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                    {data.rfm.frequency} orders
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3.5">
                  <div className="text-[11px] text-foreground-muted">Avg Order Value</div>
                  <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                    {formatCurrency(data.rfm.monetaryValue)}
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3.5">
                  <div className="text-[11px] text-foreground-muted">P(Active)</div>
                  <div className="text-lg font-semibold font-mono tabular-nums mt-0.5">
                    {data.rfm.pActive !== null ? `${(data.rfm.pActive * 100).toFixed(1)}%` : 'N/A'}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-accent/30 bg-accent-muted/10">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-accent" />
                90-Day Revenue Forecast
              </CardTitle>
              <Badge variant="accent">Batch Estimate</Badge>
            </div>
            <CardDescription>
              Fixed-horizon 90-day revenue proxy — not lifetime profit
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!data.prediction ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-foreground-muted">
                <ShieldAlert className="h-5 w-5 mx-auto mb-2 text-foreground-subtle" />
                No 90-day forecast has been generated for this customer in the latest model run.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg border border-accent/30 bg-surface p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-foreground-muted">Predicted 90d Net Revenue</div>
                    <div className="text-2xl font-semibold font-mono tabular-nums text-accent mt-0.5">
                      {formatCurrency(data.prediction.predicted90dRevenue)}
                    </div>
                  </div>
                  {data.prediction.confidenceLow !== null &&
                    data.prediction.confidenceHigh !== null && (
                      <div className="text-right">
                        <div className="text-[11px] text-foreground-muted">Confidence Band</div>
                        <div className="text-xs font-mono tabular-nums">
                          {formatCurrency(data.prediction.confidenceLow)} –{' '}
                          {formatCurrency(data.prediction.confidenceHigh)}
                        </div>
                      </div>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-md border border-border bg-surface p-3">
                    <span className="text-foreground-muted block text-[11px]">Cutoff Date</span>
                    <span className="font-mono font-medium">{data.prediction.cutoffDate}</span>
                  </div>
                  <div className="rounded-md border border-border bg-surface p-3">
                    <span className="text-foreground-muted block text-[11px]">Model Version</span>
                    <span className="font-mono font-medium">{data.prediction.modelVersion}</span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default CustomerProfilePage
