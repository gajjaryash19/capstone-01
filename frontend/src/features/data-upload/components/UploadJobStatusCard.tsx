import { Link } from 'react-router-dom'
import { CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react'
import type { UploadJobResponse } from '@/services/uploads'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import { formatDate, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { cn } from '@/lib/utils'
import { UploadQualityBreakdown } from './UploadQualityBreakdown'

const STAGE_LABELS: Record<string, string> = {
  queued: 'Queued for processing…',
  cleaning: 'Cleaning rows & validating dates/amounts…',
  modeling: 'Building RFM features & training 90-day model…',
  scoring: 'Assigning rule-based customer segments & risk tiers…',
  persisting: 'Saving results to PostgreSQL…',
  completed: 'Analysis complete',
  failed: 'Analysis failed',
}

const PIPELINE_STAGES = [
  { id: 'queued', label: '01 Queued' },
  { id: 'cleaning', label: '02 Cleaning' },
  { id: 'modeling', label: '03 Modeling' },
  { id: 'scoring', label: '04 Scoring' },
  { id: 'persisting', label: '05 Saving' },
] as const

export function UploadJobStatusCard({ job }: { job: UploadJobResponse }) {
  const stageIdx = PIPELINE_STAGES.findIndex((s) => s.id === job.stage)
  const completedStages =
    job.status === 'completed' ? PIPELINE_STAGES.length : stageIdx >= 0 ? stageIdx : 0
  const progressPct =
    job.status === 'completed'
      ? 100
      : Math.max(12, Math.round(((completedStages + 1) / PIPELINE_STAGES.length) * 100))

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {job.status === 'completed' ? (
            <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          ) : job.status === 'failed' ? (
            <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          )}
          <div>
            <h2 className="text-sm font-medium text-foreground">
              {STAGE_LABELS[job.stage] ?? job.stage}
            </h2>
            <p className="text-xs text-foreground-muted">
              Job {job.jobId.slice(0, 8)} · {job.filename}
            </p>
          </div>
        </div>
        <Badge
          variant={
            job.status === 'completed'
              ? 'success'
              : job.status === 'failed'
                ? 'destructive'
                : 'accent'
          }
          className="capitalize"
        >
          {job.status}
        </Badge>
      </div>

      {/* Real 5-Stage Pipeline Progress Tracker */}
      <div className="space-y-2 pt-1">
        <div className="h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-220 ease-[cubic-bezier(0.23,1,0.32,1)]',
              job.status === 'failed'
                ? 'bg-destructive'
                : job.status === 'completed'
                  ? 'bg-success'
                  : 'bg-accent',
            )}
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 font-mono text-[10px]">
          {PIPELINE_STAGES.map((stage, idx) => {
            const isDone = job.status === 'completed' || (stageIdx > idx && job.status !== 'failed')
            const isCurrent = stageIdx === idx && job.status !== 'completed'
            return (
              <div
                key={stage.id}
                className={cn(
                  'rounded-md border px-2 py-1 text-center truncate transition-colors',
                  isDone
                    ? 'border-accent/40 bg-accent-muted/45 text-foreground'
                    : isCurrent
                      ? job.status === 'failed'
                        ? 'border-destructive/50 bg-destructive/10 text-destructive font-medium'
                        : 'border-accent bg-surface-elevated text-accent font-medium'
                      : 'border-border/70 bg-surface-elevated/25 text-foreground-subtle',
                )}
              >
                {stage.label}
              </div>
            )
          })}
        </div>
      </div>

      {job.status === 'failed' && job.errorMessage && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          {job.errorMessage}
        </div>
      )}

      {job.status === 'completed' && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-2 border-t border-border/60">
            <div>
              <dt className="text-foreground-subtle">Clean Rows</dt>
              <dd className="mt-1 font-mono text-sm text-foreground">
                {formatNumber(job.cleanRows)} / {formatNumber(job.rawRows)}
              </dd>
            </div>
            <div>
              <dt className="text-foreground-subtle">Customers Scored</dt>
              <dd className="mt-1 font-mono text-sm text-foreground">
                {formatNumber(job.customersProcessed)}
              </dd>
            </div>
            <div>
              <dt className="text-foreground-subtle">Snapshot Cutoff</dt>
              <dd className="mt-1 font-mono text-sm text-foreground">
                {formatDate(job.cutoffDate)}
              </dd>
            </div>
            <div>
              <dt className="text-foreground-subtle">Modeling Mode</dt>
              <dd className="mt-1 font-mono text-sm text-foreground">
                {job.evaluationMode ?? '—'}
              </dd>
            </div>
          </dl>

          <UploadQualityBreakdown job={job} />

          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm">
              <Link to="/app" onPointerEnter={() => prefetchRoute('overview')}>
                Open Overview <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/app/segments" onPointerEnter={() => prefetchRoute('segments')}>
                View Segments
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/app/insights" onPointerEnter={() => prefetchRoute('insights')}>
                View Insights
              </Link>
            </Button>
            <KnownLimitationsLink className="ml-1" />
          </div>
        </div>
      )}
    </Card>
  )
}
