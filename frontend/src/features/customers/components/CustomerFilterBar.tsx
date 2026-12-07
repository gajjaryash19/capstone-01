import { memo, useState, useEffect } from 'react'
import { Search, X, RotateCcw, Filter } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useDebounce } from '@/hooks/useDebounce'
import { formatNumber } from '@/lib/formatters'
import type { CustomerSegmentFilter, ChurnRiskFilter, ClvTierFilter } from '../types'

interface CustomerFilterBarProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  segmentFilter: CustomerSegmentFilter
  onSegmentChange: (segment: CustomerSegmentFilter) => void
  churnRiskFilter: ChurnRiskFilter
  onChurnRiskChange: (risk: ChurnRiskFilter) => void
  clvTierFilter: ClvTierFilter
  onClvTierChange: (tier: ClvTierFilter) => void
  onResetFilters: () => void
  hasActiveFilters: boolean
  totalFiltered: number | null
  totalAll: number | null
  isApiMode?: boolean
}

const segmentOptions: { label: string; value: CustomerSegmentFilter }[] = [
  { label: 'All Segments', value: 'all' },
  { label: 'Enterprise', value: 'Enterprise' },
  { label: 'Mid-Market', value: 'Mid-Market' },
  { label: 'Growth', value: 'Growth' },
  { label: 'Standard', value: 'Standard' },
]

const riskOptions: { label: string; value: ChurnRiskFilter }[] = [
  { label: 'All Risk Levels', value: 'all' },
  { label: 'Low Risk', value: 'low' },
  { label: 'Moderate Risk', value: 'moderate' },
  { label: 'High Risk', value: 'high' },
]

const demoRiskLabels: Record<ChurnRiskFilter, string> = {
  all: 'All Risk Levels',
  low: 'Low Risk (<30%)',
  moderate: 'Moderate (30–65%)',
  high: 'High Risk (>65%)',
}

const clvTierOptions: { label: string; value: ClvTierFilter }[] = [
  { label: 'All Value Levels', value: 'all' },
  { label: 'High Value (≥ $10k)', value: 'high' },
  { label: 'Mid Tier ($2.5k–$10k)', value: 'mid' },
  { label: 'Standard (< $2.5k)', value: 'standard' },
]

function CustomerFilterBarComponent({
  searchQuery,
  onSearchChange,
  segmentFilter,
  onSegmentChange,
  churnRiskFilter,
  onChurnRiskChange,
  clvTierFilter,
  onClvTierChange,
  onResetFilters,
  hasActiveFilters,
  totalFiltered,
  totalAll,
  isApiMode = false,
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
    if (!isApiMode || debouncedSegment !== localSegment) return
    const value = debouncedSegment.trim()
    if (value !== segmentFilter && (value || segmentFilter !== 'all')) {
      onSegmentChange(value || 'all')
    }
  }, [debouncedSegment, localSegment, segmentFilter, onSegmentChange, isApiMode])

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:p-4 shadow-xs min-w-0">
      {/* Top Row: Search and Active Results Counter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 min-w-0">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            type="search"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Search customers by name, company, email, or ID..."
            aria-label="Search customer directory"
            className="pl-9 pr-8 h-9 text-xs bg-surface-elevated/40 border-border"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => {
                setLocalQuery('')
                onSearchChange('')
              }}
              aria-label="Clear search input"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xs p-0.5 text-muted-foreground hover:text-foreground cursor-pointer transition-transform duration-100 active:scale-90"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Directory Count Summary & Filter Reset */}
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
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Bottom Row: Filter Selectors */}
      <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-border/60">
        <span className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground uppercase tracking-wider mr-1 shrink-0">
          <Filter className="h-3 w-3" />
          <span>Filters:</span>
        </span>

        {isApiMode ? (
          <div className="relative flex items-center">
            <Input
              id="segment-filter"
              aria-label="Filter by source-provided segment"
              value={localSegment}
              onChange={(event) => setLocalSegment(event.target.value)}
              placeholder="Source segment"
              className="h-8 w-40 pr-7 text-xs"
            />
            {localSegment && (
              <button
                type="button"
                onClick={() => {
                  setLocalSegment('')
                  onSegmentChange('all')
                }}
                aria-label="Clear segment filter"
                className="absolute right-1.5 rounded-xs p-1 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-center">
            <select
              id="segment-filter"
              aria-label="Filter by Customer Segment"
              value={segmentFilter}
              onChange={(e) => onSegmentChange(e.target.value as CustomerSegmentFilter)}
              className="h-8 rounded-md border border-border bg-surface-elevated/60 px-2.5 py-1 text-xs text-foreground shadow-2xs hover:border-border-strong focus:outline-hidden focus:ring-1 focus:ring-ring cursor-pointer"
            >
              {segmentOptions.map((opt) => (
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
        )}

        {/* Churn Risk Filter */}
        <div className="flex items-center">
          <select
            id="churn-risk-filter"
            aria-label="Filter by Churn Risk Level"
            value={churnRiskFilter}
            onChange={(e) => onChurnRiskChange(e.target.value as ChurnRiskFilter)}
            className="h-8 rounded-md border border-border bg-surface-elevated/60 px-2.5 py-1 text-xs text-foreground shadow-2xs hover:border-border-strong focus:outline-hidden focus:ring-1 focus:ring-ring cursor-pointer"
          >
            {riskOptions.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-popover text-popover-foreground"
              >
                {isApiMode ? opt.label : demoRiskLabels[opt.value]}
              </option>
            ))}
          </select>
        </div>

        {!isApiMode && (
          <div className="flex items-center">
            <select
              id="clv-tier-filter"
              aria-label="Filter by CLV Range"
              value={clvTierFilter}
              onChange={(e) => onClvTierChange(e.target.value as ClvTierFilter)}
              className="h-8 rounded-md border border-border bg-surface-elevated/60 px-2.5 py-1 text-xs text-foreground shadow-2xs hover:border-border-strong focus:outline-hidden focus:ring-1 focus:ring-ring cursor-pointer"
            >
              {clvTierOptions.map((opt) => (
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
        )}
      </div>
    </div>
  )
}

export const CustomerFilterBar = memo(CustomerFilterBarComponent)
export default CustomerFilterBar
