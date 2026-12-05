import { Lightbulb } from 'lucide-react'
import { useDashboardSummary } from '@/hooks/useClvQueries'
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Skeleton,
} from '@/components/ui'
import { EmptyState, ErrorState } from '@/components/feedback'

export function InsightsPage() {
  const { data, isLoading, isError, error, refetch } = useDashboardSummary()

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-40 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      </div>
    )
  }

  if (isError) {
    return (
      <ErrorState
        title="Unable to load insights"
        message={error instanceof Error ? error.message : 'Request failed'}
        onRetry={() => refetch()}
      />
    )
  }

  if (!data || data.actionableInsights.length === 0) {
    return (
      <EmptyState
        title="No insights available"
        description="Insights are generated from the summary endpoint once customer metrics are imported."
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Retention Insights"
        description="Cohort-level observations derived from live customer metrics and churn risk scores."
        actions={
          <Badge variant="outline" className="font-mono text-[11px]">
            Cutoff: {data.cutoffDate}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {data.actionableInsights.map((item) => (
          <Card key={item.id}>
            <CardHeader className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant={
                    item.severity === 'high'
                      ? 'destructive'
                      : item.severity === 'medium'
                        ? 'warning'
                        : 'secondary'
                  }
                >
                  {item.severity} priority
                </Badge>
                <Badge variant="outline" className="font-mono text-[10px]">
                  {item.cohortTarget}
                </Badge>
              </div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lightbulb className="h-4 w-4 text-accent shrink-0" />
                {item.title}
              </CardTitle>
              <CardDescription>{item.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="rounded-md bg-muted/60 p-3">
                <span className="font-semibold text-foreground block mb-0.5">
                  Recommended Action
                </span>
                <span className="text-foreground-muted">{item.recommendedAction}</span>
              </div>
              <div className="text-[11px] font-mono text-foreground-subtle">
                Estimated Scope: {item.impactEstimate}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

export default InsightsPage
