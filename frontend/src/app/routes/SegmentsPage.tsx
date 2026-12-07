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
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/Table'
import { formatCurrency, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'

const DemoSegmentsPage = lazy(() =>
  import('./demo/DemoSegmentsPage').then((m) => ({ default: m.DemoSegmentsPage })),
)

function LiveSegmentsPage() {
  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
  })

  const summary = summaryQuery.data
  const segments = summary?.segmentHealth ?? []
  const currency = summary?.currency ?? 'GBP'

  if (summaryQuery.isPending && !summary) {
    return <LoadingState message="Checking source segment classifications..." />
  }

  if (summaryQuery.error && !summary) {
    return (
      <ErrorState
        title="Segment data unavailable"
        message={summaryQuery.error.message}
        onRetry={() => void summaryQuery.refetch()}
      />
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Segments"
        description="Observed customer cohort breakdowns derived strictly from source-provided segment labels."
        badge={
          <Badge variant="neutral" dot>
            {segments.length} Segments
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

      {segments.length > 0 ? (
        <Card className="overflow-hidden">
          <Table aria-label="Source segments breakdown">
            <TableHeader className="bg-surface-elevated/40">
              <TableRow className="hover:bg-transparent">
                <TableHead>Source Segment</TableHead>
                <TableHead className="text-right">Customers</TableHead>
                <TableHead className="text-right">Avg. Historical Net ({currency})</TableHead>
                <TableHead className="text-right">Directory</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {segments.map((seg) => (
                <TableRow key={seg.id}>
                  <TableCell className="font-medium text-foreground">{seg.name}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-foreground">
                    {formatNumber(seg.customerCount)}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-foreground">
                    {formatCurrency(seg.averageSpend, currency)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      to={`/app/customers?segment=${encodeURIComponent(seg.name)}`}
                      onPointerEnter={() => prefetchRoute('customers')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-foreground transition-colors"
                    >
                      <span>Filter</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <LiveModuleEmptyState
          title="No source segments classified"
          description="The imported transaction snapshot does not include pre-assigned segment taxonomy columns. Synthetic client-side segmentation is disabled in the live workspace."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/app/customers" onPointerEnter={() => prefetchRoute('customers')}>
                  Browse Customer Intelligence
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/app/predictions" onPointerEnter={() => prefetchRoute('predictions')}>
                  Inspect 90d Predictions
                </Link>
              </Button>
            </div>
          }
        />
      )}
    </div>
  )
}

export function SegmentsPage() {
  if (DATA_MODE === 'api') {
    return <LiveSegmentsPage />
  }
  return (
    <Suspense fallback={<LoadingState message="Loading segment analytics..." />}>
      <DemoSegmentsPage />
    </Suspense>
  )
}

export default SegmentsPage
