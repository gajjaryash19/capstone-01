import { memo } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowUpDown, ArrowUp, ArrowDown, ArrowUpRight, Plus, Users } from 'lucide-react'
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/Table'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { formatCurrency, formatDate, formatNumber } from '@/lib/formatters'
import { prefetchCustomerProfile } from '@/lib/router/workspacePrefetch'
import type { CustomerListItem, CustomerSortField, SortDirection } from '../types'

interface CustomerTableProps {
  customers: CustomerListItem[]
  isLoading?: boolean
  isError?: boolean
  sortField: CustomerSortField
  sortDirection: SortDirection
  onSort: (field: CustomerSortField) => void
  onSelectCustomer: (customer: CustomerListItem) => void
  onPreviewCustomer?: (customer: CustomerListItem) => void
  onResetFilters: () => void
  hasActiveFilters: boolean
}

function getRiskCell(risk: string | null) {
  if (!risk) {
    return (
      <SimpleTooltip content="Risk score not supplied in snapshot">
        <span className="font-mono text-xs text-foreground-subtle">—</span>
      </SimpleTooltip>
    )
  }
  switch (risk) {
    case 'low':
      return (
        <Badge variant="success" dot className="text-xs">
          Low
        </Badge>
      )
    case 'moderate':
      return (
        <Badge variant="warning" dot className="text-xs">
          Moderate
        </Badge>
      )
    case 'high':
      return (
        <Badge variant="destructive" dot className="text-xs">
          High
        </Badge>
      )
    default:
      return (
        <Badge variant="neutral" dot className="text-xs capitalize">
          {risk}
        </Badge>
      )
  }
}

function getSegmentCell(segment: string | null) {
  if (!segment) {
    return <span className="font-mono text-xs text-foreground-subtle">—</span>
  }
  return (
    <span className="inline-flex items-center rounded-full border border-border bg-surface-elevated/70 px-2.5 py-0.5 text-xs font-medium text-foreground">
      {segment}
    </span>
  )
}

interface CustomerTableRowProps {
  customer: CustomerListItem
  onSelectCustomer: (customer: CustomerListItem) => void
  onPreviewCustomer?: (customer: CustomerListItem) => void
}

const CustomerTableRow = memo(function CustomerTableRow({
  customer,
  onSelectCustomer,
  onPreviewCustomer,
}: CustomerTableRowProps) {
  const queryClient = useQueryClient()
  const displayName = customer.name ?? `Customer ${customer.id}`
  const secondaryMeta = customer.company ?? customer.country
  const profileHref = `/app/customers/${encodeURIComponent(customer.id)}`

  return (
    <TableRow
      onClick={() => onSelectCustomer(customer)}
      onPointerEnter={() => prefetchCustomerProfile(queryClient, customer.id)}
      onFocus={() => prefetchCustomerProfile(queryClient, customer.id)}
      className="cursor-pointer transition-colors duration-100 ease-out hover-fine:hover:bg-surface-elevated/60 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring focus-visible:bg-surface-elevated/75"
      tabIndex={0}
      role="button"
      aria-label={`View customer details for ${displayName}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelectCustomer(customer)
        }
      }}
    >
      <TableCell className="px-3.5 py-3">
        <div className="min-w-0 space-y-0.5">
          <div className="font-medium text-foreground truncate text-xs">{displayName}</div>
          <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted tabular-nums">
            <span className="font-mono">{customer.id}</span>
            {secondaryMeta && (
              <>
                <span className="text-border-strong" aria-hidden="true">
                  ·
                </span>
                <span className="truncate">{secondaryMeta}</span>
              </>
            )}
          </div>
        </div>
      </TableCell>

      <TableCell className="px-3 py-3 whitespace-nowrap">
        {getSegmentCell(customer.segment)}
      </TableCell>

      <TableCell className="px-3 py-3 text-right font-mono font-medium tabular-nums text-accent">
        {formatCurrency(customer.predictedClv, customer.currency)}
      </TableCell>

      <TableCell className="px-3 py-3 text-right font-mono tabular-nums text-foreground">
        {formatCurrency(customer.historicalRevenue, customer.currency)}
      </TableCell>

      <TableCell className="px-3 py-3 text-right font-mono tabular-nums text-foreground-muted">
        {formatNumber(customer.totalOrders)}
      </TableCell>

      <TableCell className="px-3 py-3 text-right font-mono tabular-nums text-foreground-muted">
        {formatCurrency(customer.averageOrderValue, customer.currency)}
      </TableCell>

      <TableCell className="px-3 py-3 text-foreground-muted whitespace-nowrap text-[11px] font-mono tabular-nums">
        {formatDate(customer.lastPurchaseDate)}
      </TableCell>

      <TableCell className="px-3 py-3 whitespace-nowrap">
        {getRiskCell(customer.churnRisk)}
      </TableCell>

      <TableCell className="px-3.5 py-3 text-right">
        <div className="inline-flex items-center justify-end gap-2">
          {onPreviewCustomer && (
            <SimpleTooltip content={`Quick preview ${displayName}`}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onPreviewCustomer(customer)
                }}
                aria-label={`Quick preview ${displayName}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-surface text-foreground-muted transition-colors hover-fine:hover:border-accent hover-fine:hover:text-accent cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          )}
          <Link
            to={profileHref}
            onClick={(e) => e.stopPropagation()}
            tabIndex={-1}
            aria-label={`Open profile for ${displayName}`}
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

function CustomerTableComponent({
  customers,
  isLoading = false,
  isError = false,
  sortField,
  sortDirection,
  onSort,
  onSelectCustomer,
  onPreviewCustomer,
  onResetFilters,
  hasActiveFilters,
}: CustomerTableProps) {
  const renderSortableHeader = (
    field: CustomerSortField,
    label: string,
    alignRight: boolean = false,
  ) => {
    const isSorted = sortField === field
    const ariaSortValue = isSorted ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'

    return (
      <TableHead
        scope="col"
        aria-sort={ariaSortValue}
        className={`px-3 h-10 text-xs font-medium ${alignRight ? 'text-right' : 'text-left'}`}
      >
        <button
          type="button"
          onClick={() => onSort(field)}
          className={`inline-flex items-center gap-1 text-xs font-medium hover:text-foreground transition-colors cursor-pointer group outline-hidden focus-visible:ring-1 focus-visible:ring-ring rounded-xs px-1 py-0.5 -mx-1 select-none ${
            isSorted ? 'text-foreground font-semibold' : 'text-foreground-subtle'
          }`}
          aria-label={`Sort by ${label} (${ariaSortValue})`}
        >
          <span>{label}</span>
          <span className="shrink-0" aria-hidden="true">
            {isSorted ? (
              sortDirection === 'asc' ? (
                <ArrowUp className="h-3 w-3 text-accent" aria-hidden="true" />
              ) : (
                <ArrowDown className="h-3 w-3 text-accent" aria-hidden="true" />
              )
            ) : (
              <ArrowUpDown
                className="h-3 w-3 opacity-35 group-hover:opacity-100"
                aria-hidden="true"
              />
            )}
          </span>
        </button>
      </TableHead>
    )
  }

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="overflow-x-auto max-h-[68vh] overflow-y-auto">
        <Table aria-label="Customer directory table" className="w-full text-xs">
          <caption className="sr-only">
            Customer directory with predicted 90-day revenue, historical net revenue, order counts,
            and retention risk
          </caption>
          <TableHeader className="sticky top-0 z-10 bg-surface-elevated border-b border-border-strong">
            <TableRow className="hover:bg-transparent">
              {renderSortableHeader('name', 'Customer')}
              <TableHead scope="col" className="px-3 h-10 text-left">
                <span className="text-xs font-medium text-foreground-subtle">Segment</span>
              </TableHead>
              {renderSortableHeader('predictedClv', 'Expected 90d', true)}
              {renderSortableHeader('historicalRevenue', 'Hist. Net', true)}
              {renderSortableHeader('totalOrders', 'Orders', true)}
              {renderSortableHeader('averageOrderValue', 'AOV', true)}
              {renderSortableHeader('lastPurchaseDate', 'Last Order')}
              {renderSortableHeader('churnRisk', 'Risk (Rule)')}
              <TableHead scope="col" className="text-right px-3.5">
                <span className="text-xs font-medium text-foreground-subtle">Profile</span>
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {customers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-44 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 py-8 text-muted-foreground">
                    <Users className="h-7 w-7 text-foreground-subtle/60" aria-hidden="true" />
                    <p
                      className="text-sm font-medium text-foreground"
                      role={isLoading ? 'status' : undefined}
                    >
                      {isLoading
                        ? 'Loading customer data…'
                        : isError
                          ? 'Customer data is unavailable.'
                          : hasActiveFilters
                            ? 'No customers match your filters'
                            : 'No customer records imported'}
                    </p>
                    {!isLoading && !isError && (
                      <p className="text-xs text-foreground-muted max-w-sm">
                        {hasActiveFilters
                          ? 'Clear search terms or broaden filters to see records.'
                          : 'Import customer ledger metrics to populate the directory.'}
                      </p>
                    )}
                    {hasActiveFilters && !isError && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onResetFilters}
                        className="mt-2 text-xs cursor-pointer"
                      >
                        Reset Filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              customers.map((customer) => (
                <CustomerTableRow
                  key={customer.id}
                  customer={customer}
                  onSelectCustomer={onSelectCustomer}
                  onPreviewCustomer={onPreviewCustomer}
                />
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export const CustomerTable = memo(CustomerTableComponent)
export default CustomerTable
