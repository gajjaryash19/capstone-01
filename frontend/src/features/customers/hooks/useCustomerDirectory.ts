import { useState, useMemo, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { DATA_MODE } from '@/config/constants'
import { analyticsService } from '@/services/analytics'
import type {
  CustomerRecord,
  CustomerListItem,
  CustomerSegmentFilter,
  ChurnRiskFilter,
  ClvTierFilter,
  CustomerSortField,
  SortDirection,
} from '../types'

const RISK_WEIGHTS: Record<string, number> = {
  low: 1,
  moderate: 2,
  high: 3,
}

const VALID_SEGMENTS: CustomerSegmentFilter[] = ['Enterprise', 'Mid-Market', 'Growth', 'Standard']
const VALID_RISKS: ChurnRiskFilter[] = ['low', 'moderate', 'high']
const VALID_TIERS: ClvTierFilter[] = ['high', 'mid', 'standard']
const VALID_SORT_FIELDS: CustomerSortField[] = [
  'name',
  'segment',
  'predictedClv',
  'historicalRevenue',
  'totalOrders',
  'averageOrderValue',
  'lastPurchaseDate',
  'churnRisk',
]

function getAvatarInitials(name: string | null, id: string) {
  if (!name) return id.slice(0, 2).toUpperCase()
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function fromDemoRecord(customer: CustomerRecord): CustomerListItem {
  return { ...customer, currency: 'USD' }
}

function fromApiRecord(
  customer: Awaited<ReturnType<typeof analyticsService.getCustomers>>['items'][number],
): CustomerListItem {
  return {
    ...customer,
    avatarInitials: getAvatarInitials(customer.name, customer.id),
    currency: 'GBP',
  }
}

function calculateEmptyKpis() {
  return {
    totalCustomers: 0,
    highValueCustomers: 0,
    atRiskCustomers: 0,
    averageClv: 0,
    totalClv: 0,
    totalHistoricalRevenue: 0,
    averageChurnRisk: 0,
  }
}

function summarizeDemoCustomers(customers: CustomerRecord[]) {
  if (customers.length === 0) return calculateEmptyKpis()
  const totalCustomers = customers.length
  const totalClv = customers.reduce((sum, c) => sum + c.predictedClv, 0)
  const totalHistoricalRevenue = customers.reduce((sum, c) => sum + c.historicalRevenue, 0)
  const highValueCustomers = customers.filter((c) => c.predictedClv >= 10000).length
  const atRiskCustomers = customers.filter((c) => c.churnRisk === 'high').length
  const avgRisk = customers.reduce((sum, c) => sum + c.churnProbability, 0) / totalCustomers
  return {
    totalCustomers,
    highValueCustomers,
    atRiskCustomers,
    averageClv: totalClv / totalCustomers,
    totalClv,
    totalHistoricalRevenue,
    averageChurnRisk: avgRisk,
  }
}

export function useCustomerDirectory(initialCustomers: CustomerRecord[] = []) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [exportSuccess, setExportSuccess] = useState(false)

  // Read state from URL query parameters (with fallback to defaults)
  const searchQuery = searchParams.get('q') || ''

  const rawSegment = searchParams.get('segment') as CustomerSegmentFilter | null
  const segmentFilter: CustomerSegmentFilter =
    rawSegment && (DATA_MODE === 'api' || VALID_SEGMENTS.includes(rawSegment)) ? rawSegment : 'all'

  const rawRisk = searchParams.get('risk') as ChurnRiskFilter | null
  const churnRiskFilter: ChurnRiskFilter =
    rawRisk && VALID_RISKS.includes(rawRisk) ? rawRisk : 'all'

  const rawTier = searchParams.get('tier') as ClvTierFilter | null
  const clvTierFilter: ClvTierFilter = rawTier && VALID_TIERS.includes(rawTier) ? rawTier : 'all'

  const rawSort = searchParams.get('sort') as CustomerSortField | null
  const sortField: CustomerSortField =
    rawSort &&
    VALID_SORT_FIELDS.includes(rawSort) &&
    !(DATA_MODE === 'api' && rawSort === 'segment')
      ? rawSort
      : 'predictedClv'

  const rawDir = searchParams.get('dir')
  const sortDirection: SortDirection = rawDir === 'asc' ? 'asc' : 'desc'

  const page = Math.min(100000, Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1))
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('size') || '10', 10) || 10))
  const isApiMode = DATA_MODE === 'api'

  const customerQuery = useQuery({
    queryKey: [
      'analytics',
      'customers',
      page,
      pageSize,
      searchQuery.trim(),
      segmentFilter,
      churnRiskFilter,
      sortField,
      sortDirection,
    ],
    queryFn: () =>
      analyticsService.getCustomers({
        page,
        pageSize,
        q: searchQuery.trim() || undefined,
        segment: segmentFilter === 'all' ? undefined : segmentFilter,
        churnRisk: churnRiskFilter === 'all' ? undefined : churnRiskFilter,
        sort: sortField === 'segment' ? 'name' : sortField,
        dir: sortDirection,
      }),
    enabled: isApiMode,
  })

  const summaryQuery = useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary(),
    enabled: isApiMode,
  })

  // Centralized dataset KPIs (no-op in API mode where server summary provides KPIs)
  const demoGlobalKpis = useMemo(
    () => (isApiMode ? calculateEmptyKpis() : summarizeDemoCustomers(initialCustomers)),
    [initialCustomers, isApiMode],
  )

  // Helper to update search params immutably
  const updateParams = useCallback(
    (updater: (prev: URLSearchParams) => void) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          updater(next)
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const handleSearchChange = useCallback(
    (query: string) => {
      updateParams((params) => {
        if (query.trim()) {
          params.set('q', query)
        } else {
          params.delete('q')
        }
        params.delete('page')
      })
    },
    [updateParams],
  )

  const handleSegmentChange = useCallback(
    (segment: CustomerSegmentFilter) => {
      updateParams((params) => {
        if (segment !== 'all') {
          params.set('segment', segment)
        } else {
          params.delete('segment')
        }
        params.delete('page')
      })
    },
    [updateParams],
  )

  const handleChurnRiskChange = useCallback(
    (risk: ChurnRiskFilter) => {
      updateParams((params) => {
        if (risk !== 'all') {
          params.set('risk', risk)
        } else {
          params.delete('risk')
        }
        params.delete('page')
      })
    },
    [updateParams],
  )

  const handleClvTierChange = useCallback(
    (tier: ClvTierFilter) => {
      updateParams((params) => {
        if (tier !== 'all') {
          params.set('tier', tier)
        } else {
          params.delete('tier')
        }
        params.delete('page')
      })
    },
    [updateParams],
  )

  const handleResetFilters = useCallback(() => {
    updateParams((params) => {
      params.delete('q')
      params.delete('segment')
      params.delete('risk')
      params.delete('tier')
      params.delete('sort')
      params.delete('dir')
      params.delete('page')
    })
  }, [updateParams])

  const handleSort = useCallback(
    (field: CustomerSortField) => {
      updateParams((params) => {
        if (sortField === field) {
          const nextDir = sortDirection === 'asc' ? 'desc' : 'asc'
          params.set('dir', nextDir)
        } else {
          params.set('sort', field)
          const defaultDir = field === 'name' || field === 'segment' ? 'asc' : 'desc'
          params.set('dir', defaultDir)
        }
        params.delete('page')
      })
    },
    [sortField, sortDirection, updateParams],
  )

  const handlePageChange = useCallback(
    (newPage: number) => {
      updateParams((params) => {
        if (newPage > 1) {
          params.set('page', String(newPage))
        } else {
          params.delete('page')
        }
      })
    },
    [updateParams],
  )

  const handlePageSizeChange = useCallback(
    (newSize: number) => {
      updateParams((params) => {
        if (newSize !== 10) {
          params.set('size', String(newSize))
        } else {
          params.delete('size')
        }
        params.delete('page')
      })
    },
    [updateParams],
  )

  const hasActiveFilters = useMemo(() => {
    return (
      searchQuery.trim().length > 0 ||
      segmentFilter !== 'all' ||
      churnRiskFilter !== 'all' ||
      (DATA_MODE === 'demo' && clvTierFilter !== 'all')
    )
  }, [searchQuery, segmentFilter, churnRiskFilter, clvTierFilter])

  // Filtered dataset (skipped in API mode because filtering is server-side)
  const filteredCustomers = useMemo(() => {
    if (isApiMode) return []
    return initialCustomers.filter((customer) => {
      // Search filter (name, email, id, company)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim()
        const matchesName = customer.name.toLowerCase().includes(query)
        const matchesEmail = customer.email.toLowerCase().includes(query)
        const matchesId = customer.id.toLowerCase().includes(query)
        const matchesCompany = customer.company.toLowerCase().includes(query)
        if (!matchesName && !matchesEmail && !matchesId && !matchesCompany) {
          return false
        }
      }

      // Segment filter
      if (segmentFilter !== 'all' && customer.segment !== segmentFilter) {
        return false
      }

      // Churn risk filter
      if (churnRiskFilter !== 'all' && customer.churnRisk !== churnRiskFilter) {
        return false
      }

      // CLV Tier filter
      if (clvTierFilter !== 'all') {
        if (clvTierFilter === 'high' && customer.predictedClv < 10000) return false
        if (
          clvTierFilter === 'mid' &&
          (customer.predictedClv < 2500 || customer.predictedClv >= 10000)
        )
          return false
        if (clvTierFilter === 'standard' && customer.predictedClv >= 2500) return false
      }

      return true
    })
  }, [initialCustomers, searchQuery, segmentFilter, churnRiskFilter, clvTierFilter, isApiMode])

  // Sorted dataset
  const sortedCustomers = useMemo(() => {
    if (isApiMode) return []
    return [...filteredCustomers].sort((a, b) => {
      let comparison: number
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name)
          break
        case 'segment':
          comparison = a.segment.localeCompare(b.segment)
          break
        case 'predictedClv':
          comparison = a.predictedClv - b.predictedClv
          break
        case 'historicalRevenue':
          comparison = a.historicalRevenue - b.historicalRevenue
          break
        case 'totalOrders':
          comparison = a.totalOrders - b.totalOrders
          break
        case 'averageOrderValue':
          comparison = a.averageOrderValue - b.averageOrderValue
          break
        case 'lastPurchaseDate':
          comparison = a.lastPurchaseDate.localeCompare(b.lastPurchaseDate)
          break
        case 'churnRisk':
          comparison = (RISK_WEIGHTS[a.churnRisk] ?? 0) - (RISK_WEIGHTS[b.churnRisk] ?? 0)
          break
        default:
          comparison = 0
      }
      return sortDirection === 'asc' ? comparison : -comparison
    })
  }, [filteredCustomers, sortField, sortDirection, isApiMode])

  // Paginated records
  const totalItems = sortedCustomers.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(page, totalPages)

  const paginatedCustomers = useMemo(() => {
    if (isApiMode) return []
    const start = (safePage - 1) * pageSize
    return sortedCustomers.slice(start, start + pageSize)
  }, [sortedCustomers, safePage, pageSize, isApiMode])

  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endIndex = Math.min(safePage * pageSize, totalItems)

  // Filtered dataset KPIs for immediate context
  const filteredKpis = useMemo(
    () => (isApiMode ? calculateEmptyKpis() : summarizeDemoCustomers(filteredCustomers)),
    [filteredCustomers, isApiMode],
  )

  const apiItems = useMemo(
    () => customerQuery.data?.items.map(fromApiRecord) ?? [],
    [customerQuery.data],
  )

  const exportToCsv = useCallback(() => {
    const records = isApiMode ? apiItems : sortedCustomers.map(fromDemoRecord)
    const headers = [
      'Customer ID',
      'Customer Name',
      'Email',
      'Company',
      'Segment',
      `Predicted ${isApiMode ? '90-Day Revenue' : 'CLV'} (${isApiMode ? 'GBP' : 'USD'})`,
      `Historical Revenue (${isApiMode ? 'GBP' : 'USD'})`,
      'Total Orders',
      `Average Order Value (${isApiMode ? 'GBP' : 'USD'})`,
      'Last Purchase Date',
      'Churn Risk Level',
      'Churn Probability (0-1)',
      'Status',
    ]
    const csvCell = (value: string | number | null) =>
      `"${String(value ?? '').replaceAll('"', '""')}"`
    const rows = records.map((customer) => [
      customer.id,
      customer.name,
      customer.email,
      customer.company,
      customer.segment,
      customer.predictedClv,
      customer.historicalRevenue,
      customer.totalOrders,
      customer.averageOrderValue,
      customer.lastPurchaseDate,
      customer.churnRisk,
      customer.churnProbability,
      customer.status,
    ])
    const csvContent = [
      '# Valora Customer Directory Export',
      `# Generated: ${new Date().toISOString()}`,
      `# Exported: ${records.length}${isApiMode ? ' records on current API page' : ` of ${initialCustomers.length} matching demo records`}`,
      headers.map(csvCell).join(','),
      ...rows.map((row) => row.map(csvCell).join(',')),
    ].join('\n')

    const link = document.createElement('a')
    link.setAttribute('href', `data:text/csv;charset=utf-8,${encodeURIComponent(csvContent)}`)
    link.setAttribute('download', `customer-export-${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    setExportSuccess(true)
    setTimeout(() => setExportSuccess(false), 2500)
  }, [apiItems, initialCustomers.length, isApiMode, sortedCustomers])

  const apiSummary = summaryQuery.data
  const apiGlobalKpis = useMemo(
    () => ({
      totalCustomers: apiSummary?.totalCustomers ?? null,
      highValueCustomers: apiSummary?.highValueCount ?? null,
      atRiskCustomers: apiSummary?.atRiskCount ?? null,
      averageClv: apiSummary?.averageClv ?? null,
    }),
    [apiSummary],
  )
  const refetchCustomers = customerQuery.refetch
  const refetchSummary = summaryQuery.refetch
  const refresh = useCallback(async () => {
    if (!isApiMode) return
    await Promise.all([refetchCustomers(), refetchSummary()])
  }, [isApiMode, refetchCustomers, refetchSummary])
  const liveTotal = customerQuery.data?.total ?? 0
  const livePage = customerQuery.data?.page ?? page
  const livePageSize = customerQuery.data?.pageSize ?? pageSize
  const liveTotalPages = Math.max(1, customerQuery.data?.totalPages ?? 0)

  return {
    // Data
    customers: isApiMode ? apiItems : paginatedCustomers.map(fromDemoRecord),
    allFilteredCustomers: isApiMode ? apiItems : sortedCustomers.map(fromDemoRecord),
    totalItems: isApiMode ? liveTotal : totalItems,
    totalPages: isApiMode ? liveTotalPages : totalPages,
    page: isApiMode ? livePage : safePage,
    pageSize: isApiMode ? livePageSize : pageSize,
    startIndex: isApiMode ? (liveTotal === 0 ? 0 : (livePage - 1) * livePageSize + 1) : startIndex,
    endIndex: isApiMode ? Math.min(livePage * livePageSize, liveTotal) : endIndex,
    globalKpis: isApiMode ? apiGlobalKpis : demoGlobalKpis,
    filteredKpis,

    // Controls
    searchQuery,
    segmentFilter,
    churnRiskFilter,
    clvTierFilter,
    sortField,
    sortDirection,
    hasActiveFilters,
    exportSuccess,
    dataMode: DATA_MODE,
    isInitialLoading:
      isApiMode &&
      !customerQuery.data &&
      !summaryQuery.data &&
      (customerQuery.isPending || summaryQuery.isPending),
    isLoading: isApiMode && (customerQuery.isFetching || summaryQuery.isFetching),
    error: isApiMode ? (customerQuery.error ?? summaryQuery.error) : null,
    refresh,

    // Actions
    setSearchQuery: handleSearchChange,
    setSegmentFilter: handleSegmentChange,
    setChurnRiskFilter: handleChurnRiskChange,
    setClvTierFilter: handleClvTierChange,
    setSort: handleSort,
    setPage: handlePageChange,
    setPageSize: handlePageSizeChange,
    resetFilters: handleResetFilters,
    exportToCsv,
  }
}
