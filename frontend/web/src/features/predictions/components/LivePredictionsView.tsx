import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ArrowUpRight,
  Plus,
  Search,
  X,
  Download,
  Check,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import { analyticsService, type CustomerSummaryResponse } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { ConfidenceQualityBadges } from '@/features/datasets/ConfidenceQualityBadges'
import { AnimatedMetricValue } from '@/components/ui/AnimatedMetricValue'
import { GlossaryTerm } from '@/components/ui/GlossaryTerm'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { prefetchCustomerProfile } from '@/lib/router/workspacePrefetch'
import { CustomerQuickInspectDrawer } from '@/features/customers/components/CustomerQuickInspectDrawer'
import { EmptyState } from '@/components/feedback/EmptyState'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/Table'
import { CustomerPagination } from '@/features/customers/components/CustomerPagination'
import { useChartTheme } from '@/hooks/useChartTheme'
import { useDebounce } from '@/hooks/useDebounce'
import { downloadCsvReport } from '@/lib/csv'
import { formatCompactAxisTick, formatCurrency, formatDate, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DURATION, EASINGS, getChartAnimationProps } from '@/styles/motion'
import { cn } from '@/lib/utils'

type PredictionSortKey = 'predictedClv' | 'historicalRevenue' | 'totalOrders' | 'lastPurchaseDate'

interface PageChartPoint {
  id: string
  label: string
  fullName: string
  predicted90d: number
  historicalNet: number
}

function PredictionBarTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean
  payload?: Array<{ payload?: PageChartPoint }>
  currency: string
}) {
  if (!active || !payload || payload.length === 0) return null
  const pt = payload[0]?.payload
  if (!pt) return null
  return (
    <div className="rounded-md border border-border bg-popover p-2.5 text-xs text-popover-foreground shadow-sm">
      <div className="font-medium text-foreground mb-1">{pt.fullName}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-foreground-muted">Next 90 days</span>
        <span className="font-mono font-semibold text-accent">
          {formatCurrency(pt.predicted90d, currency)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-foreground-muted">Past sales</span>
        <span className="font-mono font-medium text-foreground">
          {formatCurrency(pt.historicalNet, currency)}
        </span>
      </div>
    </div>
  )
}

export function LivePredictionsView() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const shouldReduceMotion = useReducedMotion()
  const chartHex = useChartTheme()
  const datasetId = useActiveDatasetId()

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [sortField, setSortField] = useState<PredictionSortKey>('predictedClv')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [searchInput, setSearchInput] = useState('')
  const [exportSuccess, setExportSuccess] = useState(false)
  const [previewCustomer, setPreviewCustomer] = useState<CustomerSummaryResponse | null>(null)
  const exportTimerRef = useRef<number | null>(null)
  const debouncedQuery = useDebounce(searchInput, 200)

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current)
      }
    }
  }, [])

  const summaryQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary('all', datasetId),
  })

  const customersQuery = useQuery({
    queryKey: datasetId
      ? [
          'analytics',
          'predictions-list',
          page,
          pageSize,
          debouncedQuery,
          sortField,
          sortDir,
          datasetId,
        ]
      : ['analytics', 'predictions-list', page, pageSize, debouncedQuery, sortField, sortDir],
    queryFn: () =>
      analyticsService.getCustomers({
        page,
        pageSize,
        q: debouncedQuery.trim() || undefined,
        sort: sortField,
        dir: sortDir,
        datasetId,
      }),
    placeholderData: (prev) => prev,
  })

  const summary = summaryQuery.data
  const pageData = customersQuery.data
  const items = useMemo(() => pageData?.items ?? [], [pageData?.items])
  const currency = summary?.currency ?? 'GBP'

  const refetchAll = useCallback(async () => {
    await Promise.all([summaryQuery.refetch(), customersQuery.refetch()])
  }, [summaryQuery, customersQuery])

  const handleSort = (field: PredictionSortKey) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortField(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  const handlePageSizeChange = (size: number) => {
    setPageSize(size)
    setPage(1)
  }

  const handleExportPredictions = useCallback(() => {
    if (items.length === 0) return
    downloadCsvReport({
      title: 'Vyora 90-Day Customer Forecast Export',
      filenamePrefix: 'predictions-export',
      summaryComment: `Exported: ${items.length} customer forecasts on current API page`,
      headers: [
        'Customer ID',
        'Customer Name',
        'Country',
        'Segment (Rule-Based)',
        `Expected 90d Spend (${currency})`,
        `Historical Net (${currency})`,
        'Orders',
        'Last Order Date',
        'Rule-Based Churn Risk',
        'Rule-Based Churn Score (0-1)',
      ],
      rows: items.map((row) => [
        row.id,
        row.name,
        row.country,
        row.segment,
        row.predictedClv,
        row.historicalRevenue,
        row.totalOrders,
        row.lastPurchaseDate,
        row.churnRisk,
        row.churnProbability,
      ]),
    })
    setExportSuccess(true)
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current)
    }
    exportTimerRef.current = window.setTimeout(() => setExportSuccess(false), 2500)
  }, [items, currency])

  const chartData = useMemo<PageChartPoint[]>(
    () =>
      items
        .filter((c) => c.predictedClv !== null)
        .slice(0, 10)
        .map((c) => {
          const fullName = c.name?.trim() || `ID ${c.id}`
          const label = c.name
            ? c.name.length > 12
              ? `${c.name.slice(0, 11)}…`
              : c.name
            : `ID ${c.id}`
          return {
            id: c.id,
            label,
            fullName,
            predicted90d: c.predictedClv ?? 0,
            historicalNet: c.historicalRevenue ?? 0,
          }
        }),
    [items],
  )

  if ((summaryQuery.isPending && !summary) || (customersQuery.isPending && !pageData)) {
    return <LoadingState message="Loading live 90-day predictions…" />
  }

  const activeError = customersQuery.error ?? summaryQuery.error
  if (activeError && !pageData && !summary) {
    return (
      <ErrorState
        title="Predictions unavailable"
        message={activeError.message}
        onRetry={() => void refetchAll()}
      />
    )
  }

  const totalCustomers = pageData?.total ?? summary?.totalCustomers ?? 0
  const hasAnyPredictions =
    totalCustomers > 0 ||
    (summary?.predictedClvTotal !== null && summary?.predictedClvTotal !== undefined)

  if (!hasAnyPredictions && !debouncedQuery) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Predictions"
          description="Expected sales for each customer over the next 90 days (after returns)."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportPredictions}
              disabled={items.length === 0}
            >
              {exportSuccess ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5 text-success" aria-hidden="true" />
                  Exported
                </>
              ) : (
                <>
                  <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Export CSV
                </>
              )}
            </Button>
          }
        />
        <EmptyState
          title="No forecasts yet"
          description="Upload an orders file or try the sample dataset to see 90-day sales predictions."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild size="sm">
                <Link to="/app/upload?sample=1" onPointerEnter={() => prefetchRoute('upload')}>
                  Try Sample CSV
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={() => void refetchAll()}>
                Retry check
              </Button>
            </div>
          }
        />
      </div>
    )
  }

  const startIndex = totalCustomers === 0 ? 0 : (page - 1) * pageSize + 1
  const endIndex = Math.min(page * pageSize, totalCustomers)

  const renderSortBtn = (field: PredictionSortKey, label: string, alignRight = true) => {
    const active = sortField === field
    return (
      <TableHead className={cn(alignRight ? 'text-right' : 'text-left')}>
        <button
          type="button"
          onClick={() => handleSort(field)}
          className={cn(
            'inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:text-foreground transition-colors',
            active ? 'text-foreground font-semibold' : 'text-foreground-subtle',
          )}
        >
          <span>{label}</span>
          {active ? (
            sortDir === 'asc' ? (
              <ArrowUp className="h-3 w-3 text-accent" aria-hidden="true" />
            ) : (
              <ArrowDown className="h-3 w-3 text-accent" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown className="h-3 w-3 opacity-35" aria-hidden="true" />
          )}
        </button>
      </TableHead>
    )
  }

  const chartMotion = getChartAnimationProps(shouldReduceMotion)

  return (
    <m.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : DURATION.normal, ease: EASINGS.out }}
      className="space-y-6 min-w-0"
    >
      <div>
        <PageHeader
          title="Predictions"
          description="Expected sales per customer over the next 90 days (after returns)."
          badge={
            summary?.modelMetadata ? (
              <Badge variant="neutral" className="font-mono text-xs">
                {summary.modelMetadata.horizonDays}d
              </Badge>
            ) : undefined
          }
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportPredictions}
              disabled={items.length === 0}
            >
              {exportSuccess ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5 text-success" aria-hidden="true" />
                  Exported
                </>
              ) : (
                <>
                  <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Export CSV
                </>
              )}
            </Button>
          }
        />
        <ConfidenceQualityBadges
          totalCustomers={summary?.totalCustomers}
          evaluationStatus={summary?.modelMetadata?.evaluationStatus}
          showRuleBasedNote
          className="mt-2"
        />
      </div>

      {activeError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex items-center justify-between gap-2"
        >
          <span>Could not refresh predictions: {activeError.message}</span>
          <Button variant="outline" size="sm" onClick={() => void refetchAll()}>
            Retry
          </Button>
        </div>
      )}

      {/* Portfolio Prediction Totals Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border/80 rounded-2xl border border-border/85 bg-card shadow-xs overflow-hidden">
        <div className="relative p-5 sm:p-6 flex flex-col justify-between gap-2.5">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />
          <div className="text-xs font-medium text-accent">
            <GlossaryTerm termKey="expected_90d" label="Expected Spend (Next 90 Days)" />
          </div>
          <div className="font-sans text-2xl sm:text-[2rem] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
            <AnimatedMetricValue
              value={summary?.predictedClvTotal}
              formatter={(v) => formatCurrency(v, currency)}
            />
          </div>
          <div className="text-xs text-foreground-muted">
            Total across {formatNumber(summary?.totalCustomers)} customers
          </div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col justify-between gap-2.5">
          <div className="text-xs font-medium text-foreground-subtle">Average per Customer</div>
          <div className="font-sans text-2xl sm:text-[1.9rem] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
            <AnimatedMetricValue
              value={summary?.averageClv}
              formatter={(v) => formatCurrency(v, currency)}
            />
          </div>
          <div className="text-xs text-foreground-muted">Typical 90-day forecast per buyer</div>
        </div>

        <div className="p-5 sm:p-6 flex flex-col justify-between gap-2.5">
          <div className="text-xs font-medium text-foreground-subtle">
            <GlossaryTerm termKey="cutoff_date" label="Data Ends On" />
          </div>
          <div className="font-sans text-2xl sm:text-[1.9rem] font-semibold leading-none tabular-nums tracking-[-0.03em] text-foreground">
            {formatDate(summary?.cutoffDate)}
          </div>
          <div className="text-xs text-foreground-muted">
            Predicts the next {formatNumber(summary?.modelMetadata?.horizonDays ?? 90)} days after
            this date
          </div>
        </div>
      </div>

      {/* Interactive Recharts Chart of Current Page Accounts */}
      {chartData.length > 0 && (
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="pb-4 border-b border-border/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle>Next 90 Days vs. Past Sales (This Page)</CardTitle>
              <CardDescription className="mt-1">
                Compares each customer&apos;s forecast against what they actually spent before.
              </CardDescription>
            </div>
            <Badge variant="neutral" className="font-mono text-xs shrink-0">
              Page {page} · {currency}
            </Badge>
          </CardHeader>
          <CardContent className="pt-5">
            <div
              className="h-60 sm:h-64 w-full min-w-0"
              role="img"
              aria-label="Bar chart comparing predicted 90-day revenue versus historical net revenue for current table page"
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={100}>
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartHex.grid} vertical={false} />
                  <ReferenceLine y={0} stroke={chartHex.grid} />
                  <XAxis
                    dataKey="label"
                    stroke={chartHex.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: chartHex.grid }}
                  />
                  <YAxis
                    stroke={chartHex.axis}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={formatCompactAxisTick}
                  />
                  <Tooltip
                    content={<PredictionBarTooltip currency={currency} />}
                    cursor={{ fill: chartHex.cursor }}
                  />
                  <Bar
                    dataKey="predicted90d"
                    name="Next 90 Days"
                    fill={chartHex.series2}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={32}
                    {...chartMotion}
                    onClick={(entry) => {
                      const id = (entry as { id?: string } | undefined)?.id
                      if (id) navigate(`/app/customers/${encodeURIComponent(id)}`)
                    }}
                    className="cursor-pointer"
                  />
                  <Bar
                    dataKey="historicalNet"
                    name="Past Sales"
                    fill={chartHex.series1}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={32}
                    {...chartMotion}
                    onClick={(entry) => {
                      const id = (entry as { id?: string } | undefined)?.id
                      if (id) navigate(`/app/customers/${encodeURIComponent(id)}`)
                    }}
                    className="cursor-pointer"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search Bar & Prediction Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground-subtle pointer-events-none"
              aria-hidden="true"
            />
            <Input
              type="search"
              name="predictions-search"
              autoComplete="off"
              spellCheck={false}
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value)
                setPage(1)
              }}
              placeholder="Search customers by name, ID, or country…"
              aria-label="Search predicted accounts"
              className="pl-9 pr-9 h-9 text-xs bg-background border-border"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('')
                  setPage(1)
                }}
                aria-label="Clear search"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-7 min-w-7 flex items-center justify-center rounded-xs text-foreground-muted hover-fine:hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <span className="text-xs text-foreground-muted tabular-nums">
            {formatNumber(totalCustomers)} customers
          </span>
        </div>

        <div className="overflow-x-auto max-h-[68vh] overflow-y-auto">
          <Table aria-label="Customer 90-day revenue predictions">
            <TableHeader className="sticky top-0 z-10 bg-surface-elevated border-b border-border-strong">
              <TableRow className="hover:bg-transparent">
                <TableHead>
                  <span className="text-xs font-medium text-foreground-subtle">Customer</span>
                </TableHead>
                {renderSortBtn('predictedClv', 'Next 90 Days', true)}
                {renderSortBtn('historicalRevenue', 'Past Sales', true)}
                {renderSortBtn('totalOrders', 'Orders', true)}
                {renderSortBtn('lastPurchaseDate', 'Last Order', false)}
                <TableHead className="text-right">
                  <span className="text-xs font-medium text-foreground-subtle">Details</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-36 text-center text-xs text-foreground-muted">
                    No customer predictions match &ldquo;{debouncedQuery}&rdquo;.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((row: CustomerSummaryResponse) => {
                  const label = row.name ?? `Customer ${row.id}`
                  const profileHref = `/app/customers/${encodeURIComponent(row.id)}`
                  return (
                    <TableRow
                      key={row.id}
                      onClick={() => navigate(profileHref)}
                      onPointerEnter={() => prefetchCustomerProfile(queryClient, row.id)}
                      onFocus={() => prefetchCustomerProfile(queryClient, row.id)}
                      tabIndex={0}
                      role="button"
                      aria-label={`Inspect prediction for ${label}`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          navigate(profileHref)
                        }
                      }}
                      className="cursor-pointer hover-fine:hover:bg-surface-elevated/60 group outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:bg-surface-elevated/75"
                    >
                      <TableCell>
                        <div className="font-medium text-foreground text-xs">{label}</div>
                        <div className="font-mono text-xs text-foreground-muted tabular-nums">
                          {row.id}
                          {row.country ? ` · ${row.country}` : ''}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium tabular-nums text-accent">
                        <div>{formatCurrency(row.predictedClv, currency)}</div>
                        {row.predictedClv !== null &&
                          row.historicalRevenue !== null &&
                          row.historicalRevenue > 0 && (
                            <div className="mt-1 inline-flex items-center justify-end gap-1.5 font-mono text-xs font-normal text-foreground-muted">
                              <span
                                aria-hidden="true"
                                className="inline-block h-1 w-10 rounded-full bg-surface-hover overflow-hidden"
                              >
                                <m.span
                                  initial={shouldReduceMotion ? false : { scaleX: 0 }}
                                  animate={{
                                    scaleX:
                                      Math.min(
                                        100,
                                        Math.max(
                                          4,
                                          (row.predictedClv / row.historicalRevenue) * 100,
                                        ),
                                      ) / 100,
                                  }}
                                  transition={{
                                    duration: shouldReduceMotion ? 0 : DURATION.normal,
                                    ease: EASINGS.out,
                                  }}
                                  className="block h-full w-full origin-left rounded-full bg-accent will-change-transform"
                                />
                              </span>
                              <span>
                                {Math.round((row.predictedClv / row.historicalRevenue) * 100)}% of
                                past
                              </span>
                            </div>
                          )}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-foreground">
                        {formatCurrency(row.historicalRevenue, currency)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums text-foreground-muted">
                        {formatNumber(row.totalOrders)}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-foreground-muted tabular-nums">
                        {formatDate(row.lastPurchaseDate)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <SimpleTooltip content={`Quick preview ${label}`}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setPreviewCustomer(row)
                              }}
                              aria-label={`Quick preview ${label}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-surface text-foreground-muted transition-[border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:border-accent hover-fine:hover:text-accent active:scale-95 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </SimpleTooltip>
                          <Link
                            to={profileHref}
                            onClick={(e) => e.stopPropagation()}
                            tabIndex={-1}
                            aria-label={`Open profile for ${label}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-foreground-muted hover-fine:group-hover:text-foreground transition-colors"
                          >
                            <span>Inspect</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <CustomerQuickInspectDrawer
        customer={previewCustomer}
        currency={currency}
        onClose={() => setPreviewCustomer(null)}
      />

      {totalCustomers > 0 && (
        <CustomerPagination
          page={page}
          totalPages={pageData?.totalPages ?? 1}
          pageSize={pageSize}
          totalItems={totalCustomers}
          startIndex={startIndex}
          endIndex={endIndex}
          onPageChange={setPage}
          onPageSizeChange={handlePageSizeChange}
        />
      )}
    </m.div>
  )
}
