import { Fragment, memo, useState } from 'react'
import { ChevronDown, ChevronRight, RotateCcw, XCircle } from 'lucide-react'
import type { UploadJobResponse } from '@/services/uploads'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { formatDate, formatNumber } from '@/lib/formatters'
import { summarizeUploadQuality } from '../utils/uploadQuality'
import { UploadQualityBreakdown } from './UploadQualityBreakdown'

function UploadHistoryTableComponent({
  jobs,
  onCancel,
  onRetry,
}: {
  jobs: UploadJobResponse[]
  onCancel?: (jobId: string) => void
  onRetry?: (jobId: string) => void
}) {
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null)

  return (
    <Card className="vyora-below-fold overflow-hidden">
      <div className="border-b border-border p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium text-foreground">Recent Upload History</h2>
          <p className="text-xs text-foreground-muted mt-0.5">
            Completed datasets remain saved in your account history; open details to inspect missing
            or dropped rows.
          </p>
        </div>
      </div>
      <Table aria-label="Recent CSV uploads">
        <TableHeader className="bg-surface-elevated/40">
          <TableRow>
            <TableHead>File</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Clean / Raw</TableHead>
            <TableHead className="text-right">Customers</TableHead>
            <TableHead>Mode</TableHead>
            <TableHead>Uploaded</TableHead>
            <TableHead className="text-right">Cleaning</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => {
            const quality = summarizeUploadQuality(job)
            const isExpanded = expandedJobId === job.jobId
            return (
              <Fragment key={job.jobId}>
                <TableRow>
                  <TableCell className="font-medium text-foreground">{job.filename}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        job.status === 'completed'
                          ? 'success'
                          : job.status === 'failed'
                            ? 'destructive'
                            : 'neutral'
                      }
                      className="capitalize"
                    >
                      {job.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs tabular-nums text-foreground-muted">
                    {quality.cleanRows !== null && quality.rawRows !== null
                      ? `${formatNumber(quality.cleanRows)} / ${formatNumber(quality.rawRows)}`
                      : '—'}
                    {quality.totalDropped !== null && quality.totalDropped > 0 && (
                      <span className="ml-1.5 text-xs text-warning">
                        (-{formatNumber(quality.totalDropped)})
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatNumber(job.customersProcessed)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground-muted">
                    {job.evaluationMode ?? job.stage}
                  </TableCell>
                  <TableCell className="text-xs text-foreground-muted">
                    {formatDate(job.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1">
                      {onCancel &&
                        (job.canCancel ??
                          (job.status === 'queued' || job.status === 'processing')) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onCancel(job.jobId)}
                            className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                            aria-label={`Cancel upload ${job.filename}`}
                          >
                            <XCircle className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            Cancel
                          </Button>
                        )}
                      {onRetry &&
                        (job.canRetry || job.status === 'failed' || job.status === 'cancelled') && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onRetry(job.jobId)}
                            className="h-7 px-2 text-xs text-accent hover:text-foreground"
                            aria-label={`Retry upload ${job.filename}`}
                          >
                            <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                            Retry
                          </Button>
                        )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedJobId(isExpanded ? null : job.jobId)}
                        className="h-7 px-2 text-xs text-foreground-muted hover:text-foreground"
                      >
                        {isExpanded ? (
                          <ChevronDown className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Details
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                {isExpanded && (
                  <TableRow className="bg-surface/40 hover:bg-surface/40">
                    <TableCell colSpan={7} className="p-0 border-0">
                      <div className="animate-disclosure-enter">
                        <div className="vyora-collapse-inner">
                          <div className="p-4 space-y-3 border-t border-border/70">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-foreground-muted tabular-nums">
                              <span>
                                Currency:{' '}
                                <strong className="text-foreground">{job.currency}</strong> ·
                                Horizon:{' '}
                                <strong className="text-foreground">{job.horizonDays}d</strong>
                              </span>
                              {job.modelRunId && <span>Run ID: {job.modelRunId}</span>}
                            </div>
                            {job.errorMessage && (
                              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                                {job.errorMessage}
                              </div>
                            )}
                            <UploadQualityBreakdown job={job} />
                          </div>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            )
          })}
        </TableBody>
      </Table>
    </Card>
  )
}

export const UploadHistoryTable = memo(UploadHistoryTableComponent)
