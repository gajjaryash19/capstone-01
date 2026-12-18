import { AlertCircle, CheckCircle2, ShieldAlert } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { formatNumber } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import type { ValidationReportResponse } from '@/services/uploads'

interface UploadValidationReportCardProps {
  report: ValidationReportResponse
  warningsConfirmed: boolean
  onToggleWarningsConfirmed: (confirmed: boolean) => void
}

export function UploadValidationReportCard({
  report,
  warningsConfirmed,
  onToggleWarningsConfirmed,
}: UploadValidationReportCardProps) {
  const verdictMeta =
    report.verdict === 'fail'
      ? {
          badge: 'destructive' as const,
          label: 'Fix required before training',
          heading: 'Data Check: Action Needed',
          Icon: AlertCircle,
          iconClass: 'text-destructive',
        }
      : report.verdict === 'warn'
        ? {
            badge: 'warning' as const,
            label: 'Warnings found',
            heading: 'Data Check: Review Warnings',
            Icon: ShieldAlert,
            iconClass: 'text-warning',
          }
        : {
            badge: 'success' as const,
            label: 'Ready to analyze',
            heading: 'Data Check: Passed',
            Icon: CheckCircle2,
            iconClass: 'text-success',
          }

  const VerdictIcon = verdictMeta.Icon

  return (
    <Card className="p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <VerdictIcon
            className={cn('h-4 w-4 shrink-0', verdictMeta.iconClass)}
            aria-hidden="true"
          />
          <h3 className="text-sm font-medium text-foreground">{verdictMeta.heading}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={verdictMeta.badge} dot>
            {verdictMeta.label}
          </Badge>
          <span className="font-mono text-[11px] text-foreground-muted tabular-nums">
            {formatNumber(report.cleanRows)} clean of {formatNumber(report.rawRows)} rows ·{' '}
            {formatNumber(report.customerCount)} customers
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {report.checks.map((check) => (
          <div
            key={check.key}
            className={cn(
              'rounded-md border p-3 text-xs space-y-1',
              check.status === 'fail'
                ? 'border-destructive/40 bg-destructive/10'
                : check.status === 'warn'
                  ? 'border-warning/40 bg-warning/10'
                  : 'border-border bg-surface-elevated/40',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-foreground">{check.label}</span>
              <span
                className={cn(
                  'font-mono text-[11px] font-semibold uppercase',
                  check.status === 'fail'
                    ? 'text-destructive'
                    : check.status === 'warn'
                      ? 'text-warning'
                      : 'text-success',
                )}
              >
                {check.metric}
              </span>
            </div>
            <p className="text-[11px] text-foreground-muted leading-snug">{check.message}</p>
          </div>
        ))}
      </div>

      {(report.dateSamples.length > 0 || report.amountSamples.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 border-t border-border/70">
          {report.dateSamples.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-foreground-subtle">
                Date Check (first {report.dateSamples.length} sample rows)
              </div>
              <div className="rounded-md border border-border divide-y divide-border/60 text-xs">
                {report.dateSamples.map((sample, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 font-mono text-[11px]"
                  >
                    <span className="text-foreground-muted truncate">{sample.raw ?? '—'}</span>
                    <span className={sample.parsed ? 'text-foreground' : 'text-destructive'}>
                      {sample.parsed ?? 'Unreadable date'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.amountSamples.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-foreground-subtle">
                Amount Check (first {report.amountSamples.length} sample rows)
              </div>
              <div className="rounded-md border border-border divide-y divide-border/60 text-xs">
                {report.amountSamples.map((sample, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 font-mono text-[11px]"
                  >
                    <span className="text-foreground-muted truncate">{sample.raw ?? '—'}</span>
                    <span className={sample.parsed ? 'text-foreground' : 'text-destructive'}>
                      {sample.parsed ?? 'Unreadable number'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {report.verdict === 'warn' && (
        <label className="flex items-start gap-2.5 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={warningsConfirmed}
            onChange={(e) => onToggleWarningsConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-border accent-accent cursor-pointer"
          />
          <span>
            I reviewed the format and history warnings above and still want to train on this CSV.
          </span>
        </label>
      )}

      {report.verdict === 'fail' && (
        <p role="alert" className="text-xs font-medium text-destructive">
          Fix your column mapping or date/number settings above, then re-check the CSV before
          training.
        </p>
      )}
    </Card>
  )
}
