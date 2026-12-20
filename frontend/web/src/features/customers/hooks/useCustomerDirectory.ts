import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { downloadCsvReport } from '@/lib/csv'
import { analyticsService, type CustomerSummaryResponse } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import type {
  CustomerListItem,
  CustomerSegmentFilter,
  ChurnRiskFilter,
  CustomerSortField,
  SortDirection,
} from '../types'

const VALID_RISKS: ChurnRiskFilter[] = ['low', 'moderate', 'high']
const VALID_SORT_FIELDS: CustomerSortField[] = [
  'name',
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

function fromApiRecord(customer: CustomerSummaryResponse, currency: string): CustomerListItem {
  return {
    ...customer,
    avatarInitials: getAvatarInitials(customer.name, customer.id),
    currency,
  }
}

export function useCustomerDirectory() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [exportSuccess, setExportSuccess] = useState(false)
  const exportTimerRef = useRef<number | null>(null)
  const datasetId = useActiveDatasetId()

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current)
      }
    }
  }, [])

  const searchQuery = searchParams.get('q') || ''

  const rawSegment = searchParams.get('segment') as CustomerSegmentFilter | null
  const segmentFilter: CustomerSegmentFilter = rawSegment ? rawSegment : 'all'

  const rawRisk = searchParams.get('risk') as ChurnRiskFilter | null
  const churnRiskFilter: ChurnRiskFilter =
    rawRisk && VALID_RISKS.includes(rawRisk) ? rawRisk : 'all'

  const rawSort = searchParams.get('sort') as CustomerSortField | null
  const sortField: CustomerSortField =
    rawSort && VALID_SORT_FIELDS.includes(rawSort) ? rawSort : 'predictedClv'

  const rawDir = searchParams.get('dir')
  const sortDirection: SortDirection = rawDir === 'asc' ? 'asc' : 'desc'

  const page = Math.min(100000, Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1))
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('size') || '10', 10) || 10))

  const customerQuery = useQuery({
    queryKey: datasetId
      ? [
          'analytics',
          'customers',
          page,
          pageSize,
          searchQuery.trim(),
          segmentFilter,
          churnRiskFilter,
          sortField,
          sortDirection,
          datasetId,
        ]
      : [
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
        sort: sortField,
        dir: sortDirection,
        datasetId,
      }),
  })

  const summaryQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary('all', datasetId),
  })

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

  const handleResetFilters = useCallback(() => {
    updateParams((params) => {
      params.delete('q')
      params.delete('segment')
      params.delete('risk')
      params.delete('sort')
      params.delete('dir')
      params.delete('page')
    })
  }, [updateParams])

  const handleSort = useCallback(
    (field: CustomerSortField) => {
      updateParams((params) => {
        if (sortField === field) {
          params.set('dir', sortDirection === 'asc' ? 'desc' : 'asc')
        } else {
          params.set('sort', field)
          params.set('dir', field === 'name' ? 'asc' : 'desc')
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

  const hasActiveFilters = useMemo(
    () => searchQuery.trim().length > 0 || segmentFilter !== 'all' || churnRiskFilter !== 'all',
    [searchQuery, segmentFilter, churnRiskFilter],
  )

  const apiSummary = summaryQuery.data
  const currency = apiSummary?.currency ?? 'GBP'
  const availableSegments = useMemo(
    () => (apiSummary?.segmentHealth ?? []).map((seg) => seg.name).filter(Boolean),
    [apiSummary],
  )

  const apiItems = useMemo(
    () => customerQuery.data?.items.map((item) => fromApiRecord(item, currency)) ?? [],
    [customerQuery.data, currency],
  )

  const exportToCsv = useCallback(() => {
    const headers = [
      'Customer ID',
      'Customer Name',
      'Email',
      'Company',
      'Segment',
      `Predicted 90-Day Revenue (${currency})`,
      `Historical Revenue (${currency})`,
      'Total Orders',
      `Average Order Value (${currency})`,
      'Last Purchase Date',
      'Churn Risk Level',
      'Churn Probability (0-1)',
      'Status',
    ]
    const rows = apiItems.map((customer) => [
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
    downloadCsvReport({
      title: 'Vyora Customer Directory Export',
      filenamePrefix: 'customer-export',
      summaryComment: `Exported: ${apiItems.length} records on current API page`,
      headers,
      rows,
    })

    setExportSuccess(true)
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current)
    }
    exportTimerRef.current = window.setTimeout(() => {
      exportTimerRef.current = null
      setExportSuccess(false)
    }, 2500)
  }, [apiItems, currency])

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
    await Promise.all([refetchCustomers(), refetchSummary()])
  }, [refetchCustomers, refetchSummary])

  const liveTotal = customerQuery.data?.total ?? 0
  const livePage = customerQuery.data?.page ?? page
  const livePageSize = customerQuery.data?.pageSize ?? pageSize
  const liveTotalPages = Math.max(1, customerQuery.data?.totalPages ?? 0)

  return {
    customers: apiItems,
    totalItems: liveTotal,
    totalPages: liveTotalPages,
    page: livePage,
    pageSize: livePageSize,
    startIndex: liveTotal === 0 ? 0 : (livePage - 1) * livePageSize + 1,
    endIndex: Math.min(livePage * livePageSize, liveTotal),
    globalKpis: apiGlobalKpis,
    availableSegments,
    currency,

    searchQuery,
    segmentFilter,
    churnRiskFilter,
    sortField,
    sortDirection,
    hasActiveFilters,
    exportSuccess,
    isInitialLoading:
      !customerQuery.data &&
      !summaryQuery.data &&
      (customerQuery.isPending || summaryQuery.isPending),
    isLoading: customerQuery.isFetching || summaryQuery.isFetching,
    error: customerQuery.error ?? summaryQuery.error,
    refresh,

    setSearchQuery: handleSearchChange,
    setSegmentFilter: handleSegmentChange,
    setChurnRiskFilter: handleChurnRiskChange,
    setSort: handleSort,
    setPage: handlePageChange,
    setPageSize: handlePageSizeChange,
    resetFilters: handleResetFilters,
    exportToCsv,
  }
}
