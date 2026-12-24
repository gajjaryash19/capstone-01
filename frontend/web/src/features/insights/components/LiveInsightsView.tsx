import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { m, useReducedMotion } from 'motion/react'
import { ArrowRight, AlertTriangle, Package } from 'lucide-react'
import { analyticsService } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { ConfidenceQualityBadges } from '@/features/datasets/ConfidenceQualityBadges'
import { ActionCenterCard } from './ActionCenterCard'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { LiveModuleEmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { formatCurrency, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DURATION, EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'

type SeverityFilter = 'all' | 'high' | 'medium' | 'low'

function getInsightBorderClass(severity: string, type: string): string {
  if (severity.toLowerCase() === 'high' || type.toLowerCase() === 'retention') {
    return 'border-l-[3px] border-l-destructive'
  }
  if (type.toLowerCase() === 'risk') {
    return 'border-l-[3px] border-l-warning'
  }
  return 'border-l-[3px] border-l-accent'
}

function getInsightTargetHref(id: string, cohortTarget: string): string {
  if (id === 'INS-RISK-NEGATIVE-NET') {
    return '/app/customers?sort=historicalRevenue&dir=asc'
  }
  return `/app/customers?segment=${encodeURIComponent(cohortTarget)}`
}

export function LiveInsightsView() {
  const datasetId = useActiveDatasetId()
  const shouldReduceMotion = useReducedMotion()
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all')

  const summaryQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary('all', datasetId),
  })

  const summary = summaryQuery.data
  const insights = useMemo(() => summary?.actionableInsights ?? [], [summary?.actionableInsights])

  const counts = useMemo(() => {
    const tally = { all: insights.length, high: 0, medium: 0, low: 0 }
    for (const item of insights) {
      const sev = item.severity.toLowerCase()
      if (sev === 'high') tally.high += 1
      else if (sev === 'medium') tally.medium += 1
      else if (sev === 'low') tally.low += 1
    }
    return tally
  }, [insights])

  const filteredInsights = useMemo(() => {
    if (severityFilter === 'all') return insights
    return insights.filter((item) => item.severity.toLowerCase() === severityFilter)
  }, [insights, severityFilter])

  if (summaryQuery.isPending && !summary) {
    return <LoadingState message="Checking live recommendations feed…" />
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

  const filterTabs: Array<{ id: SeverityFilter; label: string; count: number }> = [
    { id: 'all', label: 'All Alerts', count: counts.all },
    { id: 'high', label: 'High', count: counts.high },
    { id: 'medium', label: 'Medium', count: counts.medium },
    { id: 'low', label: 'Low', count: counts.low },
  ]

  return (
    <m.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : DURATION.normal, ease: EASINGS.out }}
      className="space-y-6 min-w-0"
    >
      <PageHeader
        title="Insights"
        description="Customers who need attention first based on order habits and returns."
        badge={<Badge variant="neutral">{insights.length} Items</Badge>}
      />

      <ConfidenceQualityBadges
        totalCustomers={summary?.totalCustomers}
        evaluationStatus={summary?.modelMetadata?.evaluationStatus}
        showRuleBasedNote
      />

      {summary?.driftSummary?.hasDrift && summary.driftSummary.alerts.length > 0 && (
        <Card className="p-4 border-warning/40 bg-warning/10 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
            <span>Big Change Since Your Last Upload</span>
          </div>
          <ul className="space-y-1 text-xs text-foreground-muted list-disc pl-5">
            {summary.driftSummary.alerts.map((alert) => (
              <li key={alert.metric}>{alert.message}</li>
            ))}
          </ul>
        </Card>
      )}

      <ActionCenterCard />

      {summary?.topProducts &&
        (summary.topProducts.topSelling.length > 0 ||
          summary.topProducts.highReturn.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.topProducts.topSelling.length > 0 && (
              <Card className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-accent" aria-hidden="true" />
                  <h2 className="text-sm font-medium text-foreground">Top-Selling Products</h2>
                </div>
                <ul className="divide-y divide-border/60 text-xs">
                  {summary.topProducts.topSelling.map((prod) => (
                    <li key={prod.product} className="py-2 flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-foreground">{prod.product}</span>
                      <span className="font-mono text-accent shrink-0 tabular-nums">
                        {formatCurrency(prod.revenue, summary.currency)} (
                        {formatNumber(prod.orders)} orders)
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {summary.topProducts.highReturn.length > 0 && (
              <Card className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-warning" aria-hidden="true" />
                  <h2 className="text-sm font-medium text-foreground">Highest-Return Products</h2>
                </div>
                <ul className="divide-y divide-border/60 text-xs">
                  {summary.topProducts.highReturn.map((prod) => (
                    <li key={prod.product} className="py-2 flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-foreground">{prod.product}</span>
                      <span className="font-mono text-warning shrink-0 tabular-nums">
                        -{formatCurrency(prod.returnAmount, summary.currency)} (
                        {formatNumber(prod.returnLines)} lines)
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}

      {insights.length > 0 ? (
        <>
          {/* Severity Summary & Client-Side Filter Strip */}
          <div
            role="group"
            aria-label="Filter insights by severity"
            className="flex items-center gap-2 overflow-x-auto pb-1"
          >
            {filterTabs.map((tab) => {
              const active = severityFilter === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSeverityFilter(tab.id)}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                    active
                      ? 'border-accent/55 bg-accent-muted text-accent'
                      : 'border-border bg-card text-foreground-muted hover-fine:hover:border-border-strong hover-fine:hover:text-foreground',
                  )}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-xs tabular-nums text-foreground-subtle">
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>

          <m.div
            key={severityFilter}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : DURATION.fast, ease: EASINGS.out }}
          >
            {filteredInsights.length > 0 ? (
              <div className="grid gap-5 md:grid-cols-2">
                {filteredInsights.map((item) => {
                  const targetHref = getInsightTargetHref(item.id, item.cohortTarget)
                  return (
                    <Card
                      key={item.id}
                      className={cn(
                        'p-5 flex flex-col justify-between gap-3.5 transition-colors duration-150 hover-fine:hover:border-border-strong',
                        getInsightBorderClass(item.severity, item.type),
                      )}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="accent" className="text-xs capitalize">
                              {item.type}
                            </Badge>
                            <Badge variant="neutral" className="text-xs">
                              {item.cohortTarget}
                            </Badge>
                          </div>
                          <span className="text-xs font-medium capitalize tracking-wide text-foreground-subtle">
                            {item.severity}
                          </span>
                        </div>
                        <h2 className="text-sm font-medium text-foreground">{item.title}</h2>
                        <p className="text-xs text-foreground-muted leading-relaxed">
                          {item.description}
                        </p>
                        <div className="rounded-md bg-surface-elevated/55 px-3 py-2 text-xs font-mono tabular-nums text-foreground">
                          At stake: {item.impactEstimate}
                        </div>
                      </div>
                      <div className="pt-2.5 border-t border-border/60 flex items-center justify-between gap-3 text-xs">
                        <span className="text-foreground">{item.recommendedAction}</span>
                        <Link
                          to={targetHref}
                          onPointerEnter={() => prefetchRoute('customers')}
                          className="inline-flex items-center gap-1 shrink-0 font-medium text-accent hover:text-foreground transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                        >
                          <span>View customers</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </Card>
                  )
                })}
              </div>
            ) : (
              <Card className="p-8 text-center text-xs text-foreground-muted">
                No {severityFilter} priority alerts right now.
              </Card>
            )}
          </m.div>
        </>
      ) : (
        <LiveModuleEmptyState
          title="No alerts right now"
          description="When there are clear patterns in your orders or returns, they will show up here. Vyora never makes up fake alerts."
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
    </m.div>
  )
}
