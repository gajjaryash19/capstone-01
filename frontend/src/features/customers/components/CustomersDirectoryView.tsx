import { useCallback } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { Download, Check, RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { LoadingState } from '@/components/feedback/LoadingState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import { formatNumber } from '@/lib/formatters'
import { getStaggerContainer, getItemVariants } from '@/styles/motion'
import { useCustomerDirectory } from '@/features/customers/hooks/useCustomerDirectory'
import { CustomerKpiCards } from '@/features/customers/components/CustomerKpiCards'
import { CustomerFilterBar } from '@/features/customers/components/CustomerFilterBar'
import { CustomerTable } from '@/features/customers/components/CustomerTable'
import { CustomerCardList } from '@/features/customers/components/CustomerCardList'
import { CustomerPagination } from '@/features/customers/components/CustomerPagination'
import type { CustomerListItem } from '@/features/customers/types'

export function CustomersDirectoryView() {
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()
  const {
    customers,
    totalItems,
    totalPages,
    page,
    pageSize,
    startIndex,
    endIndex,
    globalKpis,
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

  const handleSelectCustomer = useCallback(
    (customer: CustomerListItem) => {
      navigate(`/app/customers/${encodeURIComponent(customer.id)}`)
    },
    [navigate],
  )

  if (isInitialLoading) {
    return <LoadingState message="Loading customer directory..." />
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

  const containerVariants = getStaggerContainer(shouldReduceMotion, 0.04)
  const itemVariants = getItemVariants(shouldReduceMotion)

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-6 min-w-0"
    >
      <motion.div variants={itemVariants}>
        <PageHeader
          title="Customers"
          description="Search, filter, and inspect individual customer ledgers and expected 90-day spend forecasts."
          badge={
            <Badge variant="neutral" dot className="shrink-0 font-mono text-[10px]">
              {formatNumber(globalKpis.totalCustomers)} Accounts
            </Badge>
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <KnownLimitationsLink className="mr-1" />
              <span role="status" aria-live="polite" className="sr-only">
                {exportSuccess ? `Exported ${customers.length} customer records to CSV.` : ''}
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
                onClick={() => void refresh()}
                loading={isLoading}
                className="gap-1.5 cursor-pointer text-xs"
                aria-label="Refresh customer data"
              >
                {!isLoading && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                <span className="sr-only sm:not-sr-only">Refresh</span>
              </Button>
            </div>
          }
        />
      </motion.div>

      <motion.section variants={itemVariants} aria-label="Customer Directory Metrics">
        <CustomerKpiCards
          kpis={globalKpis}
          filteredCount={totalItems}
          isFiltered={hasActiveFilters}
          currency={currency}
        />
      </motion.section>

      <motion.section variants={itemVariants} aria-label="Customer Directory Filters">
        <CustomerFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          segmentFilter={segmentFilter}
          onSegmentChange={setSegmentFilter}
          churnRiskFilter={churnRiskFilter}
          onChurnRiskChange={setChurnRiskFilter}
          onResetFilters={resetFilters}
          hasActiveFilters={hasActiveFilters}
          totalFiltered={totalItems}
          totalAll={globalKpis.totalCustomers}
        />
      </motion.section>

      {error && (
        <motion.div
          variants={itemVariants}
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex items-center justify-between gap-3"
          role="alert"
        >
          <span>Could not load customer records: {error.message}</span>
          <Button variant="outline" size="sm" onClick={() => void refresh()}>
            Retry
          </Button>
        </motion.div>
      )}

      <motion.section
        variants={itemVariants}
        aria-label="Customer Directory Table"
        className="space-y-3"
      >
        <div className="hidden sm:block">
          <CustomerTable
            customers={customers}
            isLoading={isLoading}
            isError={Boolean(error)}
            sortField={sortField}
            sortDirection={sortDirection}
            onSort={setSort}
            onSelectCustomer={handleSelectCustomer}
            onResetFilters={resetFilters}
            hasActiveFilters={hasActiveFilters}
          />
        </div>

        <div className="sm:hidden">
          {customers.length === 0 && isLoading ? (
            <LoadingState
              message="Loading customer records..."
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
                {hasActiveFilters
                  ? 'No customers match your criteria.'
                  : 'No customer records imported.'}
              </p>
              {hasActiveFilters && (
                <div className="mt-3">
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset All Filters
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <CustomerCardList customers={customers} onSelectCustomer={handleSelectCustomer} />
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
      </motion.section>
    </motion.div>
  )
}

export default CustomersDirectoryView
