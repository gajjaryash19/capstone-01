import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { m, useReducedMotion } from 'motion/react'
import { AlertTriangle, Check, Download, Mail, Sparkles, Clock } from 'lucide-react'
import { analyticsService, type ActionCustomerItem } from '@/services/analytics'
import { useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { downloadCsvReport } from '@/lib/csv'
import { formatCurrency, formatNumber } from '@/lib/formatters'
import { prefetchCustomerProfile } from '@/lib/router/workspacePrefetch'
import { DURATION, EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'

type QueueKey = 'bestGoingQuiet' | 'likelyToBuySoon' | 'sleepingCustomers'

const QUEUE_META: Array<{
  key: QueueKey
  label: string
  subtitle: string
  emptyMessage: string
  Icon: typeof AlertTriangle
}> = [
  {
    key: 'bestGoingQuiet',
    label: 'Best customers going quiet',
    subtitle: 'High-spend regulars whose pause between orders is getting longer.',
    emptyMessage: 'No high-value regulars are overdue right now.',
    Icon: AlertTriangle,
  },
  {
    key: 'likelyToBuySoon',
    label: 'Likely to buy soon',
    subtitle: 'Active repeat customers with strong expected 90-day spend.',
    emptyMessage: 'No active repeat shoppers queued for this snapshot yet.',
    Icon: Sparkles,
  },
  {
    key: 'sleepingCustomers',
    label: 'Sleeping customers',
    subtitle: 'Past buyers who have not placed an order recently.',
    emptyMessage: 'No sleeping customers flagged in this snapshot.',
    Icon: Clock,
  },
]

export function ActionCenterCard() {
  const queryClient = useQueryClient()
  const datasetId = useActiveDatasetId()
  const shouldReduceMotion = useReducedMotion()
  const [selectedQueue, setSelectedQueue] = useState<QueueKey>('bestGoingQuiet')
  const [exported, setExported] = useState(false)
  const [emailExported, setEmailExported] = useState(false)
  const [winBackRate, setWinBackRate] = useState(15)
  const exportTimerRef = useRef<number | null>(null)
  const emailTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) window.clearTimeout(exportTimerRef.current)
      if (emailTimerRef.current !== null) window.clearTimeout(emailTimerRef.current)
    }
  }, [])

  const actionsQuery = useQuery({
    queryKey: datasetId ? ['analytics', 'actions', datasetId] : ['analytics', 'actions'],
    queryFn: () => analyticsService.getActions(20, datasetId),
  })

  const data = actionsQuery.data
  const currency = data?.currency ?? 'GBP'

  const getRowsForQueue = (key: QueueKey): ActionCustomerItem[] => {
    if (!data) return []
    return data[key] ?? []
  }

  const activeMeta = QUEUE_META.find((q) => q.key === selectedQueue) ?? QUEUE_META[0]
  const activeRows = getRowsForQueue(selectedQueue)

  const handleExportQueue = () => {
    if (activeRows.length === 0) return
    downloadCsvReport({
      title: `Vyora Action Queue - ${activeMeta.label}`,
      filenamePrefix: `action-queue-${selectedQueue.toLowerCase()}`,
      summaryComment: `${activeRows.length} customers prioritized by observed recency, orders, and 90-day forecast`,
      headers: [
        'Customer ID',
        'Name',
        'Country',
        'Segment',
        'Risk Tier (Rule-Based)',
        'Days Since Last Order',
        'Total Orders',
        `Historical Net (${currency})`,
        `Expected 90d Spend (${currency})`,
        'Why Included',
      ],
      rows: activeRows.map((row) => [
        row.customerId,
        row.name,
        row.country,
        row.segment,
        row.churnRisk,
        row.recencyDays,
        row.totalOrders,
        row.historicalRevenue,
        row.predictedClv,
        row.reason,
      ]),
    })
    setExported(true)
    if (exportTimerRef.current !== null) window.clearTimeout(exportTimerRef.current)
    exportTimerRef.current = window.setTimeout(() => {
      setExported(false)
      exportTimerRef.current = null
    }, 2000)
  }

  const contacts = new Map<string, string>()
  for (const row of activeRows) {
    const email = row.email?.trim()
    if (!email || email.length > 254 || /^[=+@-]/.test(email)) continue
    const [local, domain, ...extra] = email.split('@')
    if (!local || local.length > 64 || !domain || extra.length > 0) continue
    if (!local.split('.').every((part) => /^[a-z0-9!#$%&'*+/=?^_{|}~-]+$/i.test(part))) continue
    const labels = domain.split('.')
    if (
      labels.length < 2 ||
      labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
    )
      continue
    const key = email.toLowerCase()
    if (!contacts.has(key)) contacts.set(key, email)
  }

  const handleExportEmailCampaign = () => {
    if (!contacts.size) return
    downloadCsvReport({
      title: activeMeta.label,
      includeMetadata: false,
      filenamePrefix: 'email-campaign-' + selectedQueue.toLowerCase(),
      headers: ['Email Address', 'Campaign Tag'],
      rows: Array.from(contacts.values(), (email) => [email, 'vyora_' + selectedQueue]),
    })
    setEmailExported(true)
    if (emailTimerRef.current !== null) window.clearTimeout(emailTimerRef.current)
    emailTimerRef.current = window.setTimeout(() => {
      setEmailExported(false)
      emailTimerRef.current = null
    }, 2000)
  }

  const sleepingPool = data?.sleepingCustomers ?? []
  const quietPool = data?.bestGoingQuiet ?? []
  const winBackPool = sleepingPool.length > 0 ? sleepingPool : quietPool
  const winBackBaselineValue = winBackPool.reduce(
    (sum, item) => sum + (item.predictedClv ?? item.historicalRevenue * 0.25),
    0,
  )
  const simulatedRecoveredSales = (winBackBaselineValue * winBackRate) / 100
  const simulatedCustomersSaved = Math.round((winBackPool.length * winBackRate) / 100)

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-medium text-foreground">Who to Contact First</h2>
            <Badge variant="accent">Simple-rule lists</Badge>
          </div>
          <p className="text-xs text-foreground-muted">
            Suggested customer lists based on how recently and often people ordered. {contacts.size}{' '}
            unique email addresses ready to export. Check customer permission before sending emails.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportEmailCampaign}
            disabled={!contacts.size}
          >
            {emailExported ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-success" aria-hidden="true" />
                Email CSV Ready
              </>
            ) : (
              <>
                <Mail className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Email Tool Export
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportQueue}
            disabled={activeRows.length === 0}
          >
            {exported ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-success" aria-hidden="true" />
                Exported
              </>
            ) : (
              <>
                <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Export Queue CSV
              </>
            )}
          </Button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Choose customer follow-up queue"
        className="flex flex-wrap items-center gap-2 border-b border-border/70 pb-3"
      >
        {QUEUE_META.map((queue) => {
          const count = getRowsForQueue(queue.key).length
          const active = selectedQueue === queue.key
          const QueueIcon = queue.Icon
          return (
            <button
              key={queue.key}
              type="button"
              onClick={() => setSelectedQueue(queue.key)}
              aria-pressed={active}
              className={cn(
                'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] cursor-pointer min-h-8.5 outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'bg-accent text-accent-foreground border-accent'
                  : 'bg-surface border-border text-foreground-muted hover-fine:hover:border-border-strong hover-fine:hover:text-foreground',
              )}
            >
              <QueueIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{queue.label}</span>
              <span className="font-mono text-xs opacity-80 tabular-nums">{count}</span>
            </button>
          )
        })}
      </div>

      <m.div
        key={selectedQueue}
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : DURATION.fast, ease: EASINGS.out }}
        className="space-y-4"
      >
        <p className="text-xs text-foreground-muted">{activeMeta.subtitle}</p>

        {actionsQuery.isPending && !data ? (
          <div className="py-6 text-xs text-foreground-muted">Loading priority queues…</div>
        ) : actionsQuery.isError ? (
          <div role="alert" className="text-xs text-destructive">
            Could not load contact queues.
            <Button variant="outline" size="sm" onClick={() => void actionsQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : activeRows.length === 0 ? (
          <div className="rounded-md border border-border/70 bg-surface-elevated/30 p-5 text-center text-xs text-foreground-muted">
            {activeMeta.emptyMessage}
          </div>
        ) : (
          <div className="divide-y divide-border/70 border border-border/70 rounded-lg overflow-hidden">
            {activeRows.map((item) => (
              <div
                key={item.customerId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-surface/40 hover-fine:hover:bg-surface-elevated/40 transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/customers/${encodeURIComponent(item.customerId)}`}
                      onPointerEnter={() => prefetchCustomerProfile(queryClient, item.customerId)}
                      className="text-sm font-medium text-foreground hover:text-accent transition-colors truncate"
                    >
                      {item.name?.trim() || `Customer ${item.customerId}`}
                    </Link>
                    {item.segment && <Badge variant="neutral">{item.segment}</Badge>}
                    {item.churnRisk && (
                      <Badge
                        variant={
                          item.churnRisk === 'high'
                            ? 'destructive'
                            : item.churnRisk === 'moderate'
                              ? 'warning'
                              : 'success'
                        }
                      >
                        {item.churnRisk} risk
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-foreground-muted">{item.reason}</p>
                </div>

                <div className="flex items-center gap-5 shrink-0 font-mono text-xs tabular-nums">
                  <div className="text-right">
                    <div className="text-xs font-sans text-foreground-subtle">Past Spend</div>
                    <div className="text-foreground">
                      {formatCurrency(item.historicalRevenue, currency)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-sans text-foreground-subtle">Next 90d</div>
                    <div className="font-semibold text-accent">
                      {formatCurrency(item.predictedClv, currency)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-sans text-foreground-subtle">Orders</div>
                    <div className="text-foreground">{formatNumber(item.totalOrders)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </m.div>

      {winBackPool.length > 0 && (
        <div className="rounded-lg border border-border/80 bg-surface-elevated/35 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-medium text-foreground">What-If Win-Back Simulator</h3>
              <p className="text-xs text-foreground-muted">
                Rough estimate of extra 90-day sales if {winBackRate}% of{' '}
                {sleepingPool.length > 0 ? 'sleeping' : 'going-quiet'} customers (
                {formatNumber(winBackPool.length)} listed) buy again. Uses their forecast (or 25% of
                past spend if missing). Real campaign results are not measured here.
              </p>
            </div>
            <div className="text-right font-mono">
              <div className="text-sm font-semibold text-accent tabular-nums">
                {simulatedRecoveredSales > 0 ? '+' : ''}
                {formatCurrency(simulatedRecoveredSales, currency)}
              </div>
              <div className="text-xs text-foreground-subtle tabular-nums">
                ~{formatNumber(simulatedCustomersSaved)} customers reactivated
              </div>
            </div>
          </div>
          <label className="flex items-center gap-3 text-xs">
            <span className="text-foreground-muted shrink-0">Win-back rate: {winBackRate}%</span>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={winBackRate}
              onChange={(e) => setWinBackRate(Number(e.target.value))}
              aria-label="Simulated win-back percentage"
              className="w-full accent-accent cursor-pointer"
            />
          </label>
        </div>
      )}
    </Card>
  )
}
