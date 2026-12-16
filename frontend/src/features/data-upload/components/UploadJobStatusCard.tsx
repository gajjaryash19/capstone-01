import { Link } from 'react-router-dom'
import { CheckCircle2, AlertCircle, Loader2, ArrowRight } from 'lucide-react'
import type { UploadJobResponse } from '@/services/uploads'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import { formatDate, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'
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

export function UploadJobStatusCard({ job }: { job: UploadJobResponse }) {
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
