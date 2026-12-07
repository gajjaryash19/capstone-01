import { memo } from 'react'
import { ArrowUpDown, ArrowUp, ArrowDown, ArrowUpRight, Users } from 'lucide-react'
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
import { formatCurrency, formatDate, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import type { CustomerListItem, CustomerSortField, SortDirection } from '../types'

interface CustomerTableProps {
  customers: CustomerListItem[]
  isApiMode?: boolean
  isLoading?: boolean
  isError?: boolean
  sortField: CustomerSortField
  sortDirection: SortDirection
  onSort: (field: CustomerSortField) => void
  onSelectCustomer: (customer: CustomerListItem) => void
  onResetFilters: () => void
  hasActiveFilters: boolean
}

function getRiskCell(risk: string | null) {
  if (!risk) {
    return (
      <span
        className="font-mono text-xs text-foreground-subtle"
        title="Risk score not supplied in snapshot"
      >
        —
      </span>
    )
  }
  switch (risk) {
    case 'low':
      return (
        <Badge variant="neutral" dot className="font-mono text-[10px]">
          LOW
        </Badge>
      )
    case 'moderate':
      return (
        <Badge variant="warning" dot className="font-mono text-[10px]">
          MODERATE
        </Badge>
      )
    case 'high':
      return (
        <Badge variant="destructive" dot className="font-mono text-[10px]">
          HIGH
        </Badge>
      )
    default:
      return (
        <Badge variant="neutral" dot className="font-mono text-[10px]">
          {risk.toUpperCase()}
        </Badge>
      )
  }
}

function getSegmentCell(segment: string | null) {
  if (!segment) {
    return <span className="font-mono text-xs text-foreground-subtle">—</span>
  }
  return (
    <span className="inline-flex items-center rounded-md border border-border bg-surface-elevated/60 px-2 py-0.5 font-mono text-[10px] text-foreground">
      {segment}
    </span>
  )
}

interface CustomerTableRowProps {
  customer: CustomerListItem
  onSelectCustomer: (customer: CustomerListItem) => void
}

const CustomerTableRow = memo(function CustomerTableRow({
  customer,
  onSelectCustomer,
}: CustomerTableRowProps) {
  const displayName = customer.name ?? `Customer ${customer.id}`
  const secondaryMeta = customer.company ?? customer.country

  return (
    <TableRow
      onClick={() => onSelectCustomer(customer)}
      onPointerEnter={() => prefetchRoute('customerProfile')}
      className="cursor-pointer transition-colors duration-100 ease-out hover:bg-surface-elevated/55 group focus-visible:bg-surface-elevated/60 outline-none"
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
          <div className="flex items-center gap-1.5 text-[11px] text-foreground-muted">
            <span className="font-mono">{customer.id}</span>
            {secondaryMeta && (
              <>
                <span className="text-border-strong">·</span>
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

      <TableCell className="px-3 py-3 text-foreground-muted whitespace-nowrap text-[11px] font-mono">
        {formatDate(customer.lastPurchaseDate)}
      </TableCell>

      <TableCell className="px-3 py-3 whitespace-nowrap">
        {getRiskCell(customer.churnRisk)}
      </TableCell>

      <TableCell className="px-3.5 py-3 text-right">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground-muted group-hover:text-foreground transition-colors">
          <span>Inspect</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </TableCell>
    </TableRow>
  )
})

function CustomerTableComponent({
  customers,
  isApiMode = false,
  isLoading = false,
  isError = false,
  sortField,
  sortDirection,
  onSort,
  onSelectCustomer,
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
          className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] hover:text-foreground transition-colors cursor-pointer group outline-hidden focus-visible:ring-1 focus-visible:ring-ring rounded-xs px-1 py-0.5 -mx-1 select-none ${
            isSorted ? 'text-foreground font-semibold' : 'text-foreground-subtle'
          }`}
          aria-label={`Sort by ${label} (${ariaSortValue})`}
        >
          <span>{label}</span>
          <span className="shrink-0">
            {isSorted ? (
              sortDirection === 'asc' ? (
                <ArrowUp className="h-3 w-3 text-accent" />
              ) : (
                <ArrowDown className="h-3 w-3 text-accent" />
              )
            ) : (
              <ArrowUpDown className="h-3 w-3 opacity-35 group-hover:opacity-100" />
            )}
          </span>
        </button>
      </TableHead>
    )
  }

  return (
    <div className="relative w-full overflow-hidden rounded-lg border border-border bg-card">
      <div className="overflow-x-auto">
        <Table aria-label="Customer directory table" className="w-full text-xs">
          <caption className="sr-only">
            Customer directory with predicted 90-day revenue, historical net revenue, order counts,
            and retention risk
          </caption>
          <TableHeader className="bg-surface-elevated/40">
            <TableRow className="hover:bg-transparent">
              {renderSortableHeader('name', 'Customer')}
              <TableHead scope="col" className="px-3 h-10 text-left">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-subtle font-medium">
                  Segment
                </span>
              </TableHead>
              {renderSortableHeader(
                'predictedClv',
                isApiMode ? 'Predicted 90d' : 'Predicted CLV',
                true,
              )}
              {renderSortableHeader('historicalRevenue', 'Hist. Net', true)}
              {renderSortableHeader('totalOrders', 'Orders', true)}
              {renderSortableHeader('averageOrderValue', 'AOV', true)}
              {renderSortableHeader('lastPurchaseDate', 'Last Order')}
              {renderSortableHeader('churnRisk', 'Risk')}
              <TableHead scope="col" className="text-right px-3.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-subtle font-medium">
                  Profile
                </span>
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
                        ? 'Loading customer data...'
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
