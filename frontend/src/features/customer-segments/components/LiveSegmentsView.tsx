import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, RefreshCw } from 'lucide-react'
import { analyticsService } from '@/services/analytics'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { GlossaryTerm } from '@/components/ui/GlossaryTerm'
import { LiveModuleEmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/Table'
import { formatCurrency, formatNumber, formatPercent } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'

function getRiskVariant(risk: string | null) {
  if (risk === 'high') return 'destructive' as const
  if (risk === 'moderate') return 'warning' as const
  if (risk === 'low') return 'success' as const
  return 'neutral' as const
}

export function LiveSegmentsView() {
  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
  })

  const summary = summaryQuery.data
  const segments = summary?.segmentHealth ?? []
  const tierByName = new Map((summary?.tierDistribution ?? []).map((tier) => [tier.tier, tier]))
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
        description="Customer cohorts grouped by source segment or rule-based RFM scoring (recency, repeat frequency, net spend)."
        badge={
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="neutral" dot>
              {segments.length} Segments
            </Badge>
            <Badge variant="neutral">Rule-based score</Badge>
          </div>
        }
        actions={
          <div className="flex items-center gap-3">
            <KnownLimitationsLink />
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
          </div>
        }
      />

      {segments.length > 0 ? (
        <Card className="overflow-hidden">
          <Table aria-label="Source segments breakdown">
            <TableHeader className="bg-surface-elevated/40">
              <TableRow className="hover:bg-transparent">
                <TableHead>Segment</TableHead>
                <TableHead className="text-right">Customers</TableHead>
                <TableHead className="text-right">Share</TableHead>
                <TableHead className="text-right">Avg. Historical Net ({currency})</TableHead>
                <TableHead className="text-right">
                  <GlossaryTerm termKey="expected_90d" label={`Avg. Expected 90d (${currency})`} />
                </TableHead>
                <TableHead className="text-right">
                  <GlossaryTerm termKey="p_active" label="Chance Still Buying" />
                </TableHead>
                <TableHead>
                  <GlossaryTerm termKey="rule_risk" label="Risk Score" />
                </TableHead>
                <TableHead className="text-right">Directory</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {segments.map((seg) => {
                const tier = tierByName.get(seg.tier)
                return (
                  <TableRow key={seg.id}>
                    <TableCell className="font-medium text-foreground">{seg.name}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-foreground">
                      {formatNumber(seg.customerCount)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-foreground-muted">
                      {tier?.customerShare !== null && tier?.customerShare !== undefined
                        ? formatPercent(tier.customerShare)
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-foreground">
                      {formatCurrency(seg.averageSpend, currency)}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-foreground">
                      {tier?.avgClv !== null && tier?.avgClv !== undefined
                        ? formatCurrency(tier.avgClv, currency)
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums text-foreground">
                      {seg.retentionRate !== null && seg.retentionRate !== undefined
                        ? formatPercent(seg.retentionRate)
                        : '—'}
                    </TableCell>
                    <TableCell>
                      {seg.churnRisk ? (
                        <Badge variant={getRiskVariant(seg.churnRisk)} dot className="capitalize">
                          {seg.churnRisk}
                        </Badge>
                      ) : (
                        <span className="text-xs text-foreground-subtle">—</span>
                      )}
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
                )
              })}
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
