import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Search, Users, Compass, X } from 'lucide-react'
import { analyticsService, type CustomerSummaryResponse } from '@/services/analytics'
import { useAuth } from '@/context/AuthContext'
import { useDebounce } from '@/hooks/useDebounce'
import { formatCurrency } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { prefetchCustomerProfile } from '@/lib/router/workspacePrefetch'
import { cn } from '@/lib/utils'

interface RouteShortcut {
  id: string
  label: string
  description: string
  to: string
  prefetchKey:
    'overview' | 'customers' | 'evaluation' | 'segments' | 'predictions' | 'insights' | 'upload'
}

const WORKSPACE_ROUTES: RouteShortcut[] = [
  {
    id: 'r-overview',
    label: 'Overview',
    description: '90-day sales forecast and key numbers',
    to: '/app',
    prefetchKey: 'overview',
  },
  {
    id: 'r-customers',
    label: 'Customers',
    description: 'Search and filter your customers',
    to: '/app/customers',
    prefetchKey: 'customers',
  },
  {
    id: 'r-predictions',
    label: 'Predictions',
    description: 'Expected 90-day sales vs. past spend',
    to: '/app/predictions',
    prefetchKey: 'predictions',
  },
  {
    id: 'r-segments',
    label: 'Segments',
    description: 'Customer groups and risk levels (rule-based)',
    to: '/app/segments',
    prefetchKey: 'segments',
  },
  {
    id: 'r-evaluation',
    label: 'Model Evaluation',
    description: 'How accurate forecasts were on past orders',
    to: '/app/evaluation',
    prefetchKey: 'evaluation',
  },
  {
    id: 'r-insights',
    label: 'Insights',
    description: 'Customers who need attention first',
    to: '/app/insights',
    prefetchKey: 'insights',
  },
  {
    id: 'r-upload',
    label: 'Upload CSV',
    description: 'Add a new order file to update forecasts',
    to: '/app/upload',
    prefetchKey: 'upload',
  },
]

interface LookupOption {
  id: string
  kind: 'route' | 'customer'
  title: string
  subtitle: string
  metric?: string
  to: string
  customerId?: string
  prefetchKey?: RouteShortcut['prefetchKey']
}

export interface WorkspaceLookupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  triggerRef?: React.RefObject<HTMLButtonElement | null>
}

export function WorkspaceLookupDialog({
  open,
  onOpenChange,
  triggerRef,
}: WorkspaceLookupDialogProps) {
  if (!open) return null
  return <WorkspaceLookupPanel onOpenChange={onOpenChange} triggerRef={triggerRef} />
}

function WorkspaceLookupPanel({
  onOpenChange,
  triggerRef,
}: Omit<WorkspaceLookupDialogProps, 'open'>) {
  const datasetId = useActiveDatasetId()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const debouncedQuery = useDebounce(query.trim(), 180)
  const inputRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  const summaryQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'summary', datasetId] : ['analytics', 'summary'],
    queryFn: () => analyticsService.getSummary('all', datasetId),
    enabled: Boolean(user),
    staleTime: 30_000,
  })
  const currency = summaryQuery.data?.currency ?? 'GBP'

  const customersQuery = useQuery({
    queryKey: ['analytics', 'lookup-customers', datasetId, debouncedQuery],
    queryFn: () =>
      analyticsService.getCustomers({
        page: 1,
        pageSize: 6,
        datasetId,
        q: debouncedQuery || undefined,
        sort: 'predictedClv',
        dir: 'desc',
      }),
    enabled: Boolean(user),
    staleTime: 20_000,
    retry: false,
  })

  const options = useMemo<LookupOption[]>(() => {
    const q = query.trim().toLowerCase()
    const matchedRoutes: LookupOption[] = WORKSPACE_ROUTES.filter(
      (r) =>
        !q ||
        r.label.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.to.toLowerCase().includes(q),
    )
      .slice(0, q ? 4 : 5)
      .map((r) => ({
        id: r.id,
        kind: 'route',
        title: r.label,
        subtitle: r.description,
        to: r.to,
        prefetchKey: r.prefetchKey,
      }))

    const customerItems = customersQuery.data?.items ?? []
    const matchedCustomers: LookupOption[] = customerItems.map((c: CustomerSummaryResponse) => ({
      id: `c-${c.id}`,
      kind: 'customer',
      title: c.name ?? `Customer ${c.id}`,
      subtitle: [c.id, c.segment, c.country].filter(Boolean).join(' · '),
      metric:
        c.predictedClv !== null && c.predictedClv !== undefined
          ? formatCurrency(c.predictedClv, currency)
          : undefined,
      to: `/app/customers/${encodeURIComponent(c.id)}`,
      customerId: c.id,
    }))

    return [...matchedCustomers, ...matchedRoutes]
  }, [customersQuery.data?.items, currency, query])

  const safeActiveIdx = options.length === 0 ? -1 : Math.min(activeIdx, options.length - 1)

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [])

  const closeAndRestoreFocus = () => {
    onOpenChange(false)
    requestAnimationFrame(() => {
      if (triggerRef?.current) {
        triggerRef.current.focus()
      } else {
        previousFocusRef.current?.focus?.()
      }
    })
  }

  const selectOption = (opt: LookupOption) => {
    onOpenChange(false)
    if (opt.customerId) {
      prefetchCustomerProfile(queryClient, opt.customerId)
    } else if (opt.prefetchKey) {
      prefetchRoute(opt.prefetchKey)
    }
    navigate(opt.to)
  }

  const handlePrefetch = (opt: LookupOption) => {
    if (opt.customerId) {
      prefetchCustomerProfile(queryClient, opt.customerId)
    } else if (opt.prefetchKey) {
      prefetchRoute(opt.prefetchKey)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] bg-black/72"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeAndRestoreFocus()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Workspace lookup and customer search"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            closeAndRestoreFocus()
            return
          }
          if (e.key === 'Tab' && dialogRef.current) {
            const focusables = Array.from(
              dialogRef.current.querySelectorAll<HTMLElement>(
                'input, button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
              ),
            )
            if (focusables.length > 0) {
              const first = focusables[0]
              const last = focusables[focusables.length - 1]
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault()
                last.focus()
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault()
                first.focus()
              }
            }
            return
          }
          if (e.key === 'ArrowDown' && options.length > 0) {
            e.preventDefault()
            setActiveIdx((prev) => (prev + 1) % options.length)
            return
          }
          if (e.key === 'ArrowUp' && options.length > 0) {
            e.preventDefault()
            setActiveIdx((prev) => (prev - 1 + options.length) % options.length)
            return
          }
          if (e.key === 'Enter' && safeActiveIdx >= 0 && options[safeActiveIdx]) {
            e.preventDefault()
            selectOption(options[safeActiveIdx])
          }
        }}
        className="w-full max-w-xl overflow-hidden rounded-xl border border-border-strong bg-popover text-popover-foreground shadow-popover animate-lookup-enter"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-foreground-subtle shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls="workspace-lookup-listbox"
            aria-activedescendant={
              safeActiveIdx >= 0 && options[safeActiveIdx]
                ? `lookup-opt-${options[safeActiveIdx].id}`
                : undefined
            }
            aria-autocomplete="list"
            name="workspace-lookup"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIdx(0)
            }}
            placeholder="Find a customer by name or ID, or jump to a page…"
            aria-label="Search routes or customer accounts"
            className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none"
          />
          <button
            type="button"
            onClick={closeAndRestoreFocus}
            aria-label="Close workspace lookup"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-foreground-muted hover-fine:hover:bg-surface-hover hover-fine:hover:text-foreground cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div
          id="workspace-lookup-listbox"
          role="listbox"
          aria-label="Lookup results"
          className="max-h-[52vh] overflow-y-auto overscroll-contain p-2"
        >
          {customersQuery.isFetching && options.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              Searching customers…
            </div>
          ) : options.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No matching customers or pages.
            </div>
          ) : (
            <div className="space-y-0.5">
              {options.map((opt, idx) => {
                const isSelected = idx === safeActiveIdx
                return (
                  <button
                    key={opt.id}
                    id={`lookup-opt-${opt.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => {
                      setActiveIdx(idx)
                      handlePrefetch(opt)
                    }}
                    onFocus={() => handlePrefetch(opt)}
                    onClick={() => selectOption(opt)}
                    className={cn(
                      'w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected ? 'bg-surface-hover text-foreground' : 'text-foreground-muted',
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {opt.kind === 'customer' ? (
                        <Users className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                      ) : (
                        <Compass
                          className="h-3.5 w-3.5 text-foreground-subtle shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-foreground truncate">
                          {opt.title}
                        </div>
                        <div className="text-xs text-foreground-subtle truncate">
                          {opt.subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {opt.metric && (
                        <span className="font-mono text-xs font-medium tabular-nums text-accent">
                          {opt.metric}
                        </span>
                      )}
                      <ArrowRight
                        className={cn(
                          'h-3.5 w-3.5 transition-opacity',
                          isSelected ? 'opacity-100 text-foreground' : 'opacity-30',
                        )}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface/65 px-4 py-2 text-xs text-foreground-subtle">
          <span>↑↓ Navigate · Enter Open</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  )
}
