import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import { Download, Check, Upload } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { formatNumber } from '@/lib/formatters'
import { DURATION, EASINGS } from '@/styles/motion'
import { analyticsService } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { useCustomerDirectory } from '@/features/customers/hooks/useCustomerDirectory'
import { CustomerKpiCards } from '@/features/customers/components/CustomerKpiCards'
import { CustomerFilterBar } from '@/features/customers/components/CustomerFilterBar'
import { CustomerTable } from '@/features/customers/components/CustomerTable'
import { CustomerCardList } from '@/features/customers/components/CustomerCardList'
import { CustomerPagination } from '@/features/customers/components/CustomerPagination'
import { CustomerQuickInspectDrawer } from '@/features/customers/components/CustomerQuickInspectDrawer'
import type { CustomerListItem } from '@/features/customers/types'

export function CustomersDirectoryView() {
  const navigate = useNavigate()
  const location = useLocation()
  const activeDatasetId = useActiveDatasetId()
  const shouldReduceMotion = useReducedMotion()
  const [previewCustomer, setPreviewCustomer] = useState<CustomerListItem | null>(null)
  const [isExportingAll, setIsExportingAll] = useState(false)
  const [exportAllError, setExportAllError] = useState<string | null>(null)
  const [exportAllSuccess, setExportAllSuccess] = useState(false)
  const exportAllTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (exportAllTimerRef.current !== null) {
        window.clearTimeout(exportAllTimerRef.current)
      }
    }
  }, [])
  const {
    customers,
    totalItems,
    totalPages,
    page,
    pageSize,
    startIndex,
    endIndex,
    globalKpis,
    availableSegments,
    currency,
    searchQuery,
    segmentFilter,
    churnRiskFilter,
    sortField,
    sortDirection,
    hasActiveFilters,
    exportSuccess,
    isInitialLoading,
    isLoading,
    error,
    refresh,
    setSearchQuery,
    setSegmentFilter,
    setChurnRiskFilter,
    setSort,
    setPage,
    setPageSize,
    resetFilters,
    exportToCsv,
  } = useCustomerDirectory()

  const handleExportAll = useCallback(async () => {
    setIsExportingAll(true)
    setExportAllError(null)
    setExportAllSuccess(false)
    try {
      const targetId = activeDatasetId || 'default'
      await analyticsService.downloadDatasetCustomersCsv(targetId, {
        segment: segmentFilter !== 'all' ? segmentFilter : undefined,
        churnRisk: churnRiskFilter !== 'all' ? churnRiskFilter : undefined,
      })
      setExportAllSuccess(true)
      if (exportAllTimerRef.current !== null) {
        window.clearTimeout(exportAllTimerRef.current)
      }
      exportAllTimerRef.current = window.setTimeout(() => {
        setExportAllSuccess(false)
        exportAllTimerRef.current = null
      }, 2200)
    } catch (err) {
      setExportAllError(err instanceof Error ? err.message : 'Unable to export customer CSV.')
    } finally {
      setIsExportingAll(false)
    }
  }, [activeDatasetId, segmentFilter, churnRiskFilter])

  const handleSelectCustomer = useCallback(
    (customer: CustomerListItem) => {
      navigate(`/app/customers/${encodeURIComponent(customer.id)}`, {
        state: location.search ? { fromSearch: location.search } : undefined,
      })
    },
    [location.search, navigate],
  )

  if (isInitialLoading) {
    return <LoadingState message="Loading customer directory…" />
  }

  if (error && customers.length === 0 && globalKpis.totalCustomers === null) {
    return (
      <ErrorState
        title="Customer directory unavailable"
        message={error.message}
        onRetry={() => void refresh()}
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
      <div>
        <PageHeader
          title="Customers"
          description="Search and filter buyers by past orders, returns, and expected 90-day sales."
          badge={
            <Badge variant="neutral" className="shrink-0 font-mono text-xs">
              {formatNumber(globalKpis.totalCustomers)}
            </Badge>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <span role="status" aria-live="polite" className="sr-only">
                {exportSuccess
                  ? `Exported ${customers.length} customer records to CSV.`
                  : exportAllSuccess
                    ? 'Full customer CSV export downloaded.'
                    : ''}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={exportToCsv}
                disabled={isLoading || customers.length === 0}
                className="gap-1.5 cursor-pointer text-xs"
                aria-label="Export current customer page to CSV"
              >
                {exportSuccess ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Exported</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>Export Page</span>
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void handleExportAll()}
                loading={isExportingAll}
                disabled={isLoading || totalItems === 0}
                className="gap-1.5 cursor-pointer text-xs"
                aria-label="Export all customers from backend CSV endpoint"
              >
                {exportAllSuccess ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>Downloaded</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    <span>Export All (CSV)</span>
                  </>
                )}
              </Button>
            </div>
          }
        />
      </div>

      <section aria-label="Customer Directory Metrics">
        <CustomerKpiCards
          kpis={globalKpis}
          filteredCount={totalItems}
          isFiltered={hasActiveFilters}
          currency={currency}
        />
      </section>

      <section aria-label="Customer Directory Filters">
        <CustomerFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          segmentFilter={segmentFilter}
          onSegmentChange={setSegmentFilter}
          availableSegments={availableSegments}
          churnRiskFilter={churnRiskFilter}
          onChurnRiskChange={setChurnRiskFilter}
          onResetFilters={resetFilters}
          hasActiveFilters={hasActiveFilters}
          totalFiltered={totalItems}
          totalAll={globalKpis.totalCustomers}
        />
      </section>

      {exportAllError && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex flex-wrap items-center justify-between gap-3"
          role="alert"
        >
          <span>Could not export customer CSV: {exportAllError}</span>
          <Button variant="outline" size="sm" onClick={() => setExportAllError(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {error && (
        <div
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex items-center justify-between gap-3"
          role="alert"
        >
          <span>Could not load customer records: {error.message}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            Retry
          </Button>
        </div>
      )}

      <section aria-label="Customer Directory Table" className="space-y-3">
        <div className="hidden sm:block">
          <CustomerTable
            customers={customers}
            isLoading={isLoading}
            isError={Boolean(error)}
            sortField={sortField}
            sortDirection={sortDirection}
            onSort={setSort}
            onSelectCustomer={handleSelectCustomer}
            onPreviewCustomer={setPreviewCustomer}
            onResetFilters={resetFilters}
            hasActiveFilters={hasActiveFilters}
          />
        </div>

        <div className="sm:hidden">
          {customers.length === 0 && isLoading ? (
            <LoadingState
              message="Loading customer records…"
              className="rounded-lg border border-border bg-card h-40"
            />
          ) : customers.length === 0 && error ? (
            <ErrorState
              title="Customer data unavailable"
              message={error.message}
              onRetry={() => void refresh()}
              className="p-6"
            />
          ) : customers.length === 0 ? (
            <div className="rounded-lg border border-border bg-card p-8 text-center text-xs text-muted-foreground">
              <p className="font-medium text-foreground">
                {hasActiveFilters ? 'No customers match your filters.' : 'No customers added yet.'}
              </p>
              {hasActiveFilters ? (
                <div className="mt-3">
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset All Filters
                  </Button>
                </div>
              ) : (
                <div className="mt-3">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/app/upload">
                      <Upload className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      Upload CSV
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <CustomerCardList
              customers={customers}
              onSelectCustomer={handleSelectCustomer}
              onPreviewCustomer={setPreviewCustomer}
            />
          )}
        </div>

        {!isLoading && !error && (
          <CustomerPagination
            page={page}
            totalPages={totalPages}
            pageSize={pageSize}
            totalItems={totalItems}
            startIndex={startIndex}
            endIndex={endIndex}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}
      </section>

      <CustomerQuickInspectDrawer
        customer={previewCustomer}
        currency={currency}
        fromSearch={location.search}
        onClose={() => setPreviewCustomer(null)}
      />
    </m.div>
  )
}

export default CustomersDirectoryView
