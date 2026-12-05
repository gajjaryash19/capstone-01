import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useCustomersList } from '@/hooks/useClvQueries'
import { useDebounce } from '@/hooks/useDebounce'
import { formatCurrency } from '@/lib/formatters'
import type { CustomerSummary } from '@/types/api'
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'
import { EmptyState, ErrorState } from '@/components/feedback'

export function CustomersPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search, 250)
  const [segment, setSegment] = useState('all')
  const [churnRisk, setChurnRisk] = useState('all')
  const [sort, setSort] = useState('predictedClv')
  const [dir, setDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const pageSize = 10

  const { data, isLoading, isError, error, refetch } = useCustomersList({
    page,
    pageSize,
    q: debouncedSearch,
    segment,
    churnRisk,
    sort,
    dir,
  })

  const toggleSort = (field: string) => {
    if (sort === field) {
      setDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSort(field)
      setDir('desc')
    }
    setPage(1)
  }

  const columns = useMemo<ColumnDef<CustomerSummary>[]>(
    () => [
      {
        accessorKey: 'id',
        header: 'Customer',
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-foreground">{row.original.name}</div>
            <div className="font-mono text-[11px] text-foreground-muted">
              {row.original.id}
              {row.original.country ? ` • ${row.original.country}` : ''}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'segment',
        header: 'Segment',
        cell: ({ row }) => <Badge variant="secondary">{row.original.segment}</Badge>,
      },
      {
        accessorKey: 'totalOrders',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('totalOrders')}
            className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
          >
            Orders <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">{row.original.totalOrders}</span>
        ),
      },
      {
        accessorKey: 'historicalRevenue',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('historicalRevenue')}
            className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
          >
            Historical (Obs.) <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) => (
          <span className="font-mono tabular-nums">
            {formatCurrency(row.original.historicalRevenue)}
          </span>
        ),
      },
      {
        accessorKey: 'predictedClv',
        header: () => (
          <button
            type="button"
            onClick={() => toggleSort('predictedClv')}
            className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
          >
            90d Forecast (Est.) <ArrowUpDown className="h-3 w-3" />
          </button>
        ),
        cell: ({ row }) =>
          row.original.predictedClv !== null ? (
            <span className="font-mono tabular-nums font-semibold text-accent">
              {formatCurrency(row.original.predictedClv)}
            </span>
          ) : (
            <span className="text-xs text-foreground-subtle">No forecast</span>
          ),
      },
      {
        accessorKey: 'churnRisk',
        header: 'Churn Risk',
        cell: ({ row }) => {
          const risk = row.original.churnRisk
          return (
            <Badge
              variant={
                risk === 'high' ? 'destructive' : risk === 'moderate' ? 'warning' : 'success'
              }
              dot
            >
              {risk}
            </Badge>
          )
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sort, dir],
  )

  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: data?.totalPages ?? 0,
  })

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Directory"
        description="Search and inspect observed RFM metrics alongside 90-day batch revenue forecasts."
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-foreground-muted" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search by customer ID, name, or company..."
              className="pl-9 bg-background"
            />
          </div>

          <Select
            value={segment}
            onValueChange={(v) => {
              setSegment(v)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-full sm:w-[160px] bg-background">
              <SelectValue placeholder="All Segments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Segments</SelectItem>
              <SelectItem value="Enterprise">Enterprise</SelectItem>
              <SelectItem value="Mid-Market">Mid-Market</SelectItem>
              <SelectItem value="Growth">Growth</SelectItem>
              <SelectItem value="Standard">Standard</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={churnRisk}
            onValueChange={(v) => {
              setChurnRisk(v)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-full sm:w-[150px] bg-background">
              <SelectValue placeholder="All Risk Levels" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Risk Levels</SelectItem>
              <SelectItem value="low">Low Risk</SelectItem>
              <SelectItem value="moderate">Moderate Risk</SelectItem>
              <SelectItem value="high">High Risk</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="p-6">
              <ErrorState
                title="Failed to load customers"
                message={error instanceof Error ? error.message : 'Request failed'}
                onRetry={() => refetch()}
              />
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No matching customers"
                description="Try clearing your search query or adjusting the segment/risk filters."
              />
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows.map((row) => (
                    <TableRow
                      key={row.id}
                      onClick={() => navigate(`/app/customers/${row.original.id}`)}
                      className="cursor-pointer hover:bg-muted/50 transition-colors"
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination Footer */}
              <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-foreground-muted">
                <span>
                  Showing page {data.page} of {Math.max(1, data.totalPages)} ({data.total}{' '}
                  customers)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= data.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default CustomersPage
