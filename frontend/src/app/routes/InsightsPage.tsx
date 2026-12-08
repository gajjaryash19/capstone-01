import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { DATA_MODE } from '@/config/constants'
import { analyticsService } from '@/services/analytics'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { LiveModuleEmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { prefetchRoute } from '@/lib/router/prefetch'

const DemoInsightsPage = lazy(() =>
  import('./demo/DemoInsightsPage').then((m) => ({ default: m.DemoInsightsPage })),
)

function LiveInsightsPage() {
  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
  })

  const summary = summaryQuery.data
  const insights = summary?.actionableInsights ?? []

  if (summaryQuery.isPending && !summary) {
    return <LoadingState message="Checking live recommendations feed..." />
  }

  if (summaryQuery.error && !summary) {
    return (
      <ErrorState
        title="Insights unavailable"
        message={summaryQuery.error.message}
        onRetry={() => void summaryQuery.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Insights"
        description="Automated recommendations when supported by an explicit analytical policy engine."
        badge={
          <Badge variant="neutral" dot>
            {insights.length} Active Items
          </Badge>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void summaryQuery.refetch()}
            loading={summaryQuery.isFetching}
          >
            {!summaryQuery.isFetching && (
              <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
            )}
            Refresh
          </Button>
        }
      />

      {insights.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {insights.map((item) => (
            <Card key={item.id} className="p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="accent" className="text-[10px] capitalize">
                      {item.type}
                    </Badge>
                    <Badge variant="neutral" className="text-[10px]">
                      {item.cohortTarget}
                    </Badge>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-foreground-subtle">
                    {item.severity}
                  </span>
                </div>
                <h2 className="text-sm font-medium text-foreground">{item.title}</h2>
                <p className="text-xs text-foreground-muted leading-relaxed">{item.description}</p>
                <div className="rounded-md bg-surface-elevated/50 px-3 py-2 text-[11px] font-mono text-foreground">
                  Impact: {item.impactEstimate}
                </div>
              </div>
              <div className="pt-2.5 border-t border-border/60 flex items-center justify-between gap-3 text-xs">
                <span className="text-foreground">{item.recommendedAction}</span>
                <Link
                  to={`/app/customers?segment=${encodeURIComponent(item.cohortTarget)}`}
                  onPointerEnter={() => prefetchRoute('customers')}
                  className="inline-flex items-center gap-1 shrink-0 font-medium text-accent hover:text-foreground transition-colors"
                >
                  <span>View</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <LiveModuleEmptyState
          title="No automated recommendations connected"
          description="Actionable policy prescriptions require an active recommendation endpoint. In live mode, Valora never generates fabricated customer alerts."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/app" onPointerEnter={() => prefetchRoute('overview')}>
                  Return to Overview
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/app/customers" onPointerEnter={() => prefetchRoute('customers')}>
                  Explore Customer Accounts
                </Link>
              </Button>
            </div>
          }
        />
      )}
    </div>
  )
}

export function InsightsPage() {
  if (DATA_MODE === 'api') {
    return <LiveInsightsPage />
  }
  return (
    <Suspense fallback={<LoadingState message="Loading customer insights..." />}>
      <DemoInsightsPage />
    </Suspense>
  )
}

export default InsightsPage
