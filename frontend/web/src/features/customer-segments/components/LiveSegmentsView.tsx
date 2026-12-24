import { lazy, Suspense, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { m, useReducedMotion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { analyticsService } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { ConfidenceQualityBadges } from '@/features/datasets/ConfidenceQualityBadges'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { GlossaryTerm } from '@/components/ui/GlossaryTerm'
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
import { formatCurrency, formatNumber, formatPercent } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DURATION, EASINGS } from '@/styles/motion'

const SegmentShareChart = lazy(() =>
  import('./SegmentShareChart').then((m) => ({
    default: m.SegmentShareChart,
  })),
)

function getRiskVariant(risk: string | null) {
  if (risk === 'high') return 'destructive' as const
  if (risk === 'moderate') return 'warning' as const
  if (risk === 'low') return 'success' as const
  return 'neutral' as const
}

const RISK_PRIORITY: Record<string, number> = {
  high: 3,
  moderate: 2,
  low: 1,
}

export function LiveSegmentsView() {
  const navigate = useNavigate()
  const datasetId = useActiveDatasetId()
  const shouldReduceMotion = useReducedMotion()
  const summaryQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary('all', datasetId),
  })

  const summary = summaryQuery.data
  const segments = useMemo(() => summary?.segmentHealth ?? [], [summary?.segmentHealth])
  const tierDistribution = useMemo(
    () => summary?.tierDistribution ?? [],
    [summary?.tierDistribution],
  )
  const { tierByName, hasTierChartData, topRevenueTier, topSpendSegment, highestRiskSegment } =
    useMemo(() => {
      const byName = new Map(tierDistribution.map((tier) => [tier.tier, tier]))
      const hasChart = tierDistribution.some(
        (t) => t.customerShare !== null || t.revenueShare !== null,
      )
      const topRev = [...tierDistribution]
        .filter((t) => t.revenueShare !== null || t.totalRevenue !== null)
        .sort(
          (a, b) =>
            (b.revenueShare ?? b.totalRevenue ?? -Infinity) -
            (a.revenueShare ?? a.totalRevenue ?? -Infinity),
        )[0]
      const topSpend =
        !topRev && segments.length > 0
          ? [...segments].sort(
              (a, b) => (b.averageSpend ?? -Infinity) - (a.averageSpend ?? -Infinity),
            )[0]
          : undefined
      const highestRisk = [...segments]
        .filter((s) => s.churnRisk)
        .sort((a, b) => {
          const rankDiff =
            (RISK_PRIORITY[b.churnRisk ?? ''] ?? 0) - (RISK_PRIORITY[a.churnRisk ?? ''] ?? 0)
          if (rankDiff !== 0) return rankDiff
          return b.customerCount - a.customerCount
        })[0]
      return {
        tierByName: byName,
        hasTierChartData: hasChart,
        topRevenueTier: topRev,
        topSpendSegment: topSpend,
        highestRiskSegment: highestRisk,
      }
    }, [segments, tierDistribution])
  const currency = summary?.currency ?? 'GBP'

  if (summaryQuery.isPending && !summary) {
    return <LoadingState message="Checking source segment classifications…" />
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
    <m.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : DURATION.normal, ease: EASINGS.out }}
      className="space-y-6 min-w-0"
    >
      <PageHeader
        title="Segments"
        description="Customers grouped by how recently they bought, how often, and how much they spent."
        badge={<Badge variant="neutral">{segments.length} Groups</Badge>}
      />

      <ConfidenceQualityBadges
        totalCustomers={summary?.totalCustomers}
        evaluationStatus={summary?.modelMetadata?.evaluationStatus}
        showRuleBasedNote
      />

      {segments.length > 0 ? (
        <>
          {/* 3-Metric Top Cohort Summary Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border/80 rounded-2xl border border-border/85 bg-card shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 flex flex-col justify-between gap-2.5">
              <div className="text-xs font-medium text-foreground-subtle">Customer Groups</div>
              <div className="font-sans text-2xl sm:text-[1.9rem] font-semibold leading-none tracking-[-0.03em] tabular-nums text-foreground">
                {formatNumber(segments.length)}
              </div>
              <p className="text-xs text-foreground-muted">
                Groups across {formatNumber(summary?.totalCustomers)} buyers
              </p>
            </div>

            <div className="relative p-5 sm:p-6 flex flex-col justify-between gap-2.5">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />
              <div className="text-xs font-medium text-accent">Biggest Sales Group</div>
              <div className="font-sans text-2xl sm:text-[1.9rem] font-semibold leading-none tracking-[-0.03em] text-foreground truncate">
                {topRevenueTier?.label ?? topSpendSegment?.name ?? '—'}
              </div>
              <p className="text-xs text-foreground-muted font-mono tabular-nums">
                {topRevenueTier?.revenueShare !== null && topRevenueTier?.revenueShare !== undefined
                  ? `${formatPercent(topRevenueTier.revenueShare)} of sales · ${formatNumber(topRevenueTier.customerCount)} buyers`
                  : topSpendSegment
                    ? `Avg. past sales ${formatCurrency(topSpendSegment.averageSpend, currency)}`
                    : 'Not measured'}
              </p>
            </div>

            <div className="p-5 sm:p-6 flex flex-col justify-between gap-2.5">
              <div className="text-xs font-medium text-foreground-subtle">Most At-Risk Group</div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-sans text-2xl sm:text-[1.9rem] font-semibold leading-none tracking-[-0.03em] text-foreground truncate">
                  {highestRiskSegment?.name ?? 'None flagged'}
                </span>
                {highestRiskSegment?.churnRisk && (
                  <Badge
                    variant={getRiskVariant(highestRiskSegment.churnRisk)}
                    dot
                    className="capitalize shrink-0"
                  >
                    {highestRiskSegment.churnRisk}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-foreground-muted font-mono tabular-nums">
                {highestRiskSegment
                  ? `${formatNumber(highestRiskSegment.customerCount)} customers`
                  : 'No high-risk group found'}
              </p>
            </div>
          </div>

          {/* Lazy-Loaded Cohort Share Chart */}
          {hasTierChartData && (
            <Suspense
              fallback={<LoadingState message="Loading group comparison chart…" className="h-60" />}
            >
              <SegmentShareChart tierDistribution={tierDistribution} currency={currency} />
            </Suspense>
          )}

          {/* Interactive Segment Ledger */}
          <Card className="vyora-below-fold overflow-hidden">
            <Table aria-label="Source segments breakdown">
              <TableHeader className="bg-surface-elevated">
                <TableRow className="hover:bg-transparent">
                  <TableHead>Group</TableHead>
                  <TableHead className="text-right">Customers</TableHead>
                  <TableHead className="text-right">Share of Buyers</TableHead>
                  <TableHead className="text-right">Avg. Past Sales ({currency})</TableHead>
                  <TableHead className="text-right">
                    <GlossaryTerm termKey="expected_90d" label={`Avg. Next 90d (${currency})`} />
                  </TableHead>
                  <TableHead className="text-right">
                    <GlossaryTerm termKey="p_active" label="Likely Still Active" />
                  </TableHead>
                  <TableHead>
                    <GlossaryTerm termKey="rule_risk" label="Risk Level" />
                  </TableHead>
                  <TableHead className="text-right">View</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {segments.map((seg, idx) => {
                  const tier = tierByName.get(seg.tier)
                  const customersPath = `/app/customers?segment=${encodeURIComponent(seg.name)}`
                  const sharePct = Math.min(100, Math.max(0, tier?.customerShare ?? 0))
                  return (
                    <TableRow
                      key={seg.id}
                      onClick={() => navigate(customersPath)}
                      onPointerEnter={() => prefetchRoute('customers')}
                      className="cursor-pointer transition-colors hover-fine:hover:bg-surface-hover/70"
                    >
                      <TableCell className="font-medium text-foreground">{seg.name}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-foreground">
                        {formatNumber(seg.customerCount)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-foreground-muted">
                        {tier?.customerShare !== null && tier?.customerShare !== undefined ? (
                          <div className="inline-flex items-center justify-end gap-2">
                            <span
                              aria-hidden="true"
                              className="hidden sm:inline-block h-1.5 w-14 rounded-full bg-surface-hover overflow-hidden"
                            >
                              <m.span
                                initial={shouldReduceMotion ? false : { scaleX: 0 }}
                                animate={{ scaleX: sharePct / 100 }}
                                transition={{
                                  duration: shouldReduceMotion ? 0 : DURATION.reveal,
                                  delay: shouldReduceMotion ? 0 : Math.min(idx * 0.035, 0.21),
                                  ease: EASINGS.out,
                                }}
                                className="block h-full w-full origin-left rounded-full bg-accent will-change-transform"
                              />
                            </span>
                            <span>{formatPercent(tier.customerShare)}</span>
                          </div>
                        ) : (
                          '—'
                        )}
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
                          to={customersPath}
                          onClick={(e) => e.stopPropagation()}
                          onPointerEnter={() => prefetchRoute('customers')}
                          className="inline-flex min-h-9 items-center gap-1 text-xs font-medium text-accent hover:text-foreground transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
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
        </>
      ) : (
        <LiveModuleEmptyState
          title="No customer groups yet"
          description="This file did not include customer groups. You can still browse all customers and their 90-day forecasts."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link to="/app/customers" onPointerEnter={() => prefetchRoute('customers')}>
                  Browse Customers
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/app/predictions" onPointerEnter={() => prefetchRoute('predictions')}>
                  See 90-Day Forecasts
                </Link>
              </Button>
            </div>
          }
        />
      )}
    </m.div>
  )
}
