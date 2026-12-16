import { memo, useState, useEffect } from 'react'
import { Search, X, RotateCcw, Filter } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useDebounce } from '@/hooks/useDebounce'
import { formatNumber } from '@/lib/formatters'
import type { CustomerSegmentFilter, ChurnRiskFilter } from '../types'

interface CustomerFilterBarProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  segmentFilter: CustomerSegmentFilter
  onSegmentChange: (segment: CustomerSegmentFilter) => void
  churnRiskFilter: ChurnRiskFilter
  onChurnRiskChange: (risk: ChurnRiskFilter) => void
  onResetFilters: () => void
  hasActiveFilters: boolean
  totalFiltered: number | null
  totalAll: number | null
}

const riskOptions: { label: string; value: ChurnRiskFilter }[] = [
  { label: 'All Risk Levels', value: 'all' },
  { label: 'Low Risk', value: 'low' },
  { label: 'Moderate Risk', value: 'moderate' },
  { label: 'High Risk', value: 'high' },
]

function CustomerFilterBarComponent({
  searchQuery,
  onSearchChange,
  segmentFilter,
  onSegmentChange,
  churnRiskFilter,
  onChurnRiskChange,
  onResetFilters,
  hasActiveFilters,
  totalFiltered,
  totalAll,
}: CustomerFilterBarProps) {
  const [localQuery, setLocalQuery] = useState(searchQuery)
  const [prevSearchQuery, setPrevSearchQuery] = useState(searchQuery)
  const debouncedQuery = useDebounce(localQuery, 150)
  const [localSegment, setLocalSegment] = useState(segmentFilter === 'all' ? '' : segmentFilter)
  const [prevSegmentFilter, setPrevSegmentFilter] = useState(segmentFilter)
  const debouncedSegment = useDebounce(localSegment, 150)

  if (searchQuery !== prevSearchQuery) {
    setPrevSearchQuery(searchQuery)
    setLocalQuery(searchQuery)
  }

  if (segmentFilter !== prevSegmentFilter) {
    setPrevSegmentFilter(segmentFilter)
    setLocalSegment(segmentFilter === 'all' ? '' : segmentFilter)
  }

  useEffect(() => {
    if (debouncedQuery === localQuery && debouncedQuery !== searchQuery) {
      onSearchChange(debouncedQuery)
    }
  }, [debouncedQuery, localQuery, searchQuery, onSearchChange])

  useEffect(() => {
    if (debouncedSegment !== localSegment) return
    const value = debouncedSegment.trim()
    if (value !== segmentFilter && (value || segmentFilter !== 'all')) {
      onSegmentChange(value || 'all')
    }
  }, [debouncedSegment, localSegment, segmentFilter, onSegmentChange])

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:p-4 shadow-xs min-w-0">
      {/* Top Row: Search and Active Results Counter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 min-w-0">
        <div className="relative flex-1 max-w-md min-w-0">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            name="customer-search"
            autoComplete="off"
            spellCheck={false}
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Search by name, company, email, or ID…"
            aria-label="Search customer directory"
            className="pl-9 pr-9 h-9 text-xs bg-surface-elevated/40 border-border"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => {
                setLocalQuery('')
                onSearchChange('')
              }}
              aria-label="Clear search input"
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded-xs min-h-[28px] min-w-[28px] flex items-center justify-center text-muted-foreground hover-fine:hover:text-foreground cursor-pointer transition-transform duration-100 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 text-xs">
          <span className="text-muted-foreground tabular-nums font-mono text-[11px]">
            Showing{' '}
            <strong className="text-foreground font-semibold">{formatNumber(totalFiltered)}</strong>{' '}
            of <strong className="text-foreground font-semibold">{formatNumber(totalAll)}</strong>{' '}
            accounts
          </span>
          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={onResetFilters}
              className="h-8 gap-1.5 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer border-border-strong"
              aria-label="Reset all filters"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Bottom Row: Filter Selectors */}
      <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-border/60">
        <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground mr-1 shrink-0">
          <Filter className="h-3 w-3" aria-hidden="true" />
          <span>Filters:</span>
        </span>

        <div className="relative flex items-center w-full sm:w-44">
          <Input
            id="segment-filter"
            name="segment-filter"
            autoComplete="off"
            spellCheck={false}
            aria-label="Filter by segment"
            value={localSegment}
            onChange={(event) => setLocalSegment(event.target.value)}
            placeholder="Segment…"
            className="h-9 w-full pr-8 text-xs"
          />
          {localSegment && (
            <button
              type="button"
              onClick={() => {
                setLocalSegment('')
                onSegmentChange('all')
              }}
              aria-label="Clear segment filter"
              className="absolute right-1 min-h-[28px] min-w-[28px] flex items-center justify-center rounded-xs text-muted-foreground hover-fine:hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center w-full sm:w-auto">
          <select
            id="churn-risk-filter"
            aria-label="Filter by rule-based risk level"
            value={churnRiskFilter}
            onChange={(e) => onChurnRiskChange(e.target.value as ChurnRiskFilter)}
            className="h-9 w-full sm:w-auto rounded-md border border-border bg-surface-elevated/60 px-2.5 py-1 text-xs text-foreground shadow-2xs hover:border-border-strong focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            {riskOptions.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-popover text-popover-foreground"
              >
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  )
}

export const CustomerFilterBar = memo(CustomerFilterBarComponent)
export default CustomerFilterBar
