import { Link } from 'react-router-dom'
import { m, useReducedMotion } from 'motion/react'
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  ArrowRight,
  RotateCcw,
  XCircle,
} from 'lucide-react'
import type { UploadJobResponse } from '@/services/uploads'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import { formatDate, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DURATION, EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'
import { UploadQualityBreakdown } from './UploadQualityBreakdown'

const STAGE_LABELS: Record<string, string> = {
  queued: 'Waiting to start…',
  validating: 'Checking file columns, dates, and currency…',
  cleaning: 'Cleaning rows and skipping broken orders…',
  features: 'Summarizing each customer’s order history…',
  training: 'Building your 90-day sales forecast…',
  evaluating: 'Testing forecast accuracy on past months…',
  saving: 'Saving results to your account…',
  modeling: 'Building your 90-day sales forecast…',
  scoring: 'Sorting customers into groups and risk levels…',
  persisting: 'Saving results to your account…',
  completed: 'Analysis complete',
  cancelled: 'Upload cancelled',
  failed: 'Analysis failed',
}

const PIPELINE_STAGES = [
  { id: 'validating', label: '01 Checking' },
  { id: 'cleaning', label: '02 Cleaning' },
  { id: 'features', label: '03 History' },
  { id: 'training', label: '04 Forecasting' },
  { id: 'evaluating', label: '05 Testing' },
  { id: 'saving', label: '06 Saving' },
] as const

export function UploadJobStatusCard({
  job,
  onCancel,
  onRetry,
}: {
  job: UploadJobResponse
  onCancel?: (jobId: string) => void
  onRetry?: (jobId: string) => void
}) {
  const shouldReduceMotion = useReducedMotion()
  const normalizedStage =
    job.stage === 'modeling'
      ? 'training'
      : job.stage === 'scoring'
        ? 'evaluating'
        : job.stage === 'persisting'
          ? 'saving'
          : job.stage
  const stageIdx = PIPELINE_STAGES.findIndex((s) => s.id === normalizedStage)
  const completedStages =
    job.status === 'completed' ? PIPELINE_STAGES.length : stageIdx >= 0 ? stageIdx : 0
  const progressPct =
    job.status === 'completed'
      ? 100
      : job.status === 'queued'
        ? 8
        : Math.max(12, Math.round(((completedStages + 1) / PIPELINE_STAGES.length) * 100))

  const isTerminalFail = job.status === 'failed' || job.status === 'cancelled'
  const showCancel = Boolean(
    onCancel && (job.canCancel ?? (job.status === 'queued' || job.status === 'processing')),
  )
  const showRetry = Boolean(onRetry && (job.canRetry || isTerminalFail))

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {job.status === 'completed' ? (
            <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          ) : isTerminalFail ? (
            <AlertCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          )}
          <div>
            <m.h2
              key={job.stage}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : DURATION.fast, ease: EASINGS.out }}
              className="text-sm font-medium text-foreground"
            >
              {STAGE_LABELS[job.stage] ?? job.stage}
            </m.h2>
            <p className="text-xs text-foreground-muted">
              Job {job.jobId.slice(0, 8)} · {job.filename}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {showCancel && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onCancel?.(job.jobId)}
              className="h-7 px-2.5 text-xs"
            >
              <XCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </Button>
          )}
          {showRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onRetry?.(job.jobId)}
              className="h-7 px-2.5 text-xs"
            >
              <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          )}
          <Badge
            variant={
              job.status === 'completed' ? 'success' : isTerminalFail ? 'destructive' : 'accent'
            }
            className="capitalize"
          >
            {job.status}
          </Badge>
        </div>
      </div>

      {/* Granular 6-Stage Pipeline Progress Tracker */}
      <div className="space-y-2 pt-1">
        <div className="h-1.5 w-full rounded-full bg-surface-hover overflow-hidden">
          <div
            className={cn(
              'h-full w-full origin-left rounded-full transition-transform duration-220 ease-[cubic-bezier(0.23,1,0.32,1)]',
              isTerminalFail
                ? 'bg-destructive'
                : job.status === 'completed'
                  ? 'bg-success'
                  : 'bg-accent',
            )}
            style={{ transform: `scaleX(${progressPct / 100})` }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 font-mono text-xs">
          {PIPELINE_STAGES.map((stage, idx) => {
            const isDone = job.status === 'completed' || (stageIdx > idx && !isTerminalFail)
            const isCurrent = stageIdx === idx && job.status !== 'completed'
            return (
              <div
                key={stage.id}
                className={cn(
                  'rounded-md border px-2 py-1 text-center truncate transition-colors',
                  isDone
                    ? 'border-accent/40 bg-accent-muted/45 text-foreground'
                    : isCurrent
                      ? isTerminalFail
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

      {isTerminalFail && job.errorMessage && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          {job.errorMessage}
        </div>
      )}

      {job.driftSummary?.hasDrift && job.driftSummary.alerts.length > 0 && (
        <div
          role="status"
          className="rounded-md border border-warning/40 bg-warning/10 p-3.5 space-y-1.5 text-xs"
        >
          <div className="flex items-center gap-2 font-medium text-foreground">
            <AlertTriangle className="h-4 w-4 text-warning shrink-0" aria-hidden="true" />
            <span>Big Change Since Your Last Upload</span>
          </div>
          <ul className="space-y-1 text-xs text-foreground-muted list-disc pl-5">
            {job.driftSummary.alerts.map((alert) => (
              <li key={alert.metric}>{alert.message}</li>
            ))}
          </ul>
        </div>
      )}

      {job.status === 'completed' && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-2 border-t border-border/60">
            <div>
              <dt className="text-foreground-subtle">Rows Kept</dt>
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
              <dt className="text-foreground-subtle">Data Ends On</dt>
              <dd className="mt-1 font-mono text-sm text-foreground">
                {formatDate(job.cutoffDate)}
              </dd>
            </div>
            <div>
              <dt className="text-foreground-subtle">Method</dt>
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
