import { useCallback } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { Download, Check, Cpu, RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { formatCurrency, formatNumber } from '@/lib/formatters'
import { getStaggerContainer, getItemVariants } from '@/styles/motion'
import { useCustomerDirectory } from '@/features/customers/hooks/useCustomerDirectory'
import { CustomerKpiCards } from '@/features/customers/components/CustomerKpiCards'
import { CustomerFilterBar } from '@/features/customers/components/CustomerFilterBar'
import { CustomerTable } from '@/features/customers/components/CustomerTable'
import { CustomerCardList } from '@/features/customers/components/CustomerCardList'
import { CustomerPagination } from '@/features/customers/components/CustomerPagination'
import type { CustomerListItem } from '@/features/customers/types'

export function CustomersPage() {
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
    searchQuery,
    segmentFilter,
    churnRiskFilter,
    clvTierFilter,
    sortField,
    sortDirection,
    hasActiveFilters,
    exportSuccess,
    dataMode,
    isLoading,
    error,
    refresh,
    setSearchQuery,
    setSegmentFilter,
    setChurnRiskFilter,
    setClvTierFilter,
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

  const containerVariants = getStaggerContainer(shouldReduceMotion, 0.04)
  const itemVariants = getItemVariants(shouldReduceMotion)

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-5 sm:space-y-6 min-w-0"
    >
      {/* Page Title & Header */}
      <motion.div variants={itemVariants}>
        <PageHeader
          title="Customers"
          description={
            dataMode === 'api'
              ? 'Browse imported customer records and model-backed 90-day revenue forecasts.'
              : 'View customer accounts, predicted lifetime value, and churn risk.'
          }
          badge={
            <Badge variant="neutral" dot className="shrink-0 font-medium">
              {formatNumber(globalKpis.totalCustomers)} Customers
            </Badge>
          }
          actions={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={exportToCsv}
                disabled={isLoading || customers.length === 0}
                className="gap-1.5 cursor-pointer text-xs border-border-strong"
                aria-label={
                  dataMode === 'api'
                    ? 'Export current customer page to CSV'
                    : 'Export filtered customers to CSV'
                }
              >
                {exportSuccess ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-foreground" />
                    <span>Exported CSV</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{dataMode === 'api' ? 'Export current page' : 'Export CSV'}</span>
                  </>
                )}
              </Button>
              {dataMode === 'api' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void refresh()}
                  loading={isLoading}
                  className="gap-1.5 cursor-pointer text-xs"
                  aria-label="Refresh customer data"
                >
                  {!isLoading && <RefreshCw className="h-3.5 w-3.5" />}
                  <span className="sr-only">Refresh</span>
                </Button>
              )}
            </div>
          }
        />
      </motion.div>

      {/* Evaluation Environment Status Bar */}
      <motion.div
        variants={itemVariants}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-lg bg-surface-elevated/70 border border-border/80 px-3.5 py-2 text-xs text-muted-foreground"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Cpu className="h-3.5 w-3.5 text-foreground/80 shrink-0" />
          <span className="truncate">
            <strong className="text-foreground font-semibold">
              {dataMode === 'api' ? 'API Mode:' : 'Evaluation Mode:'}
            </strong>{' '}
            {dataMode === 'api'
              ? 'Live records from the configured API. 90-day revenue is a forecast proxy, not lifetime value.'
              : 'Deterministic customer intelligence cohort with analytical BG/NBD scoring.'}
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
          <span className="tabular-nums">
            Accounts:{' '}
            <strong className="text-foreground">{formatNumber(globalKpis.totalCustomers)}</strong>
          </span>
          <span className="text-border" aria-hidden="true">
            |
          </span>
          <span className="tabular-nums">
            High-Value:{' '}
            <strong className="text-foreground">
              {formatNumber(globalKpis.highValueCustomers)}
            </strong>
          </span>
          <span className="text-border hidden md:inline" aria-hidden="true">
            |
          </span>
          <span className="hidden md:inline tabular-nums">
            {dataMode === 'api' ? 'Avg. 90-Day Revenue:' : 'Avg CLV:'}{' '}
            <strong className="text-foreground">
              {formatCurrency(globalKpis.averageClv, dataMode === 'api' ? 'GBP' : 'USD')}
            </strong>
          </span>
        </div>
      </motion.div>

      {/* KPI Summary Grid */}
      <motion.section variants={itemVariants} aria-label="Customer KPI Summary">
        <CustomerKpiCards
          kpis={globalKpis}
          filteredCount={totalItems}
          isFiltered={hasActiveFilters}
          currency={dataMode === 'api' ? 'GBP' : 'USD'}
          isApiMode={dataMode === 'api'}
        />
      </motion.section>

      {/* Search & Filter Controls */}
      <motion.section variants={itemVariants} aria-label="Customer Directory Filters">
        <CustomerFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          segmentFilter={segmentFilter}
          onSegmentChange={setSegmentFilter}
          churnRiskFilter={churnRiskFilter}
          onChurnRiskChange={setChurnRiskFilter}
          clvTierFilter={clvTierFilter}
          onClvTierChange={setClvTierFilter}
          onResetFilters={resetFilters}
          hasActiveFilters={hasActiveFilters}
          totalFiltered={totalItems}
          totalAll={globalKpis.totalCustomers}
          isApiMode={dataMode === 'api'}
        />
      </motion.section>

      {/* Customer Directory Data Table & Mobile Cards */}
      {error && (
        <motion.div
          variants={itemVariants}
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          <p>Could not load customer data: {error.message}</p>
          <Button variant="outline" size="sm" onClick={() => void refresh()} className="mt-2">
            Retry
          </Button>
        </motion.div>
      )}
      <motion.section
        variants={itemVariants}
        aria-label="Customer Directory Table"
        className="space-y-3"
      >
        {/* Desktop and Tablet View */}
        <div className="hidden sm:block">
          <CustomerTable
            customers={customers}
            isApiMode={dataMode === 'api'}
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

        {/* Mobile View Card List */}
        <div className="sm:hidden">
          {customers.length === 0 && isLoading ? (
            <p
              className="rounded-lg border border-border bg-card p-8 text-center text-xs text-muted-foreground"
              role="status"
            >
              Loading customer records…
            </p>
          ) : customers.length === 0 && error ? (
            <p className="rounded-lg border border-border bg-card p-8 text-center text-xs text-muted-foreground">
              Customer data is unavailable.
            </p>
          ) : customers.length === 0 ? (
            <div className="rounded-lg border border-border bg-card p-8 text-center text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">No customers match your criteria.</p>
              {hasActiveFilters && (
                <div className="mt-3">
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset All Filters
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <CustomerCardList
              customers={customers}
              isApiMode={dataMode === 'api'}
              onSelectCustomer={handleSelectCustomer}
            />
          )}
        </div>

        {/* Directory Pagination */}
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

export default CustomersPage
