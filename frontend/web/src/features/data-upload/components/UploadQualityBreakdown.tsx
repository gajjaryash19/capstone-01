import type { UploadJobResponse } from '@/services/uploads'
import { formatDate, formatNumber, formatPercent } from '@/lib/formatters'
import { summarizeUploadQuality } from '../utils/uploadQuality'

export function UploadQualityBreakdown({ job }: { job: UploadJobResponse }) {
  const quality = summarizeUploadQuality(job)
  if (quality.rawRows === null && quality.cleanRows === null && !quality.hasBreakdown) {
    return null
  }

  const droppedItems: Array<{ label: string; value: number }> = []
  if (quality.droppedMissingCustomer !== null) {
    droppedItems.push({ label: 'Missing Customer ID', value: quality.droppedMissingCustomer })
  }
  if (quality.droppedInvalidDate !== null) {
    droppedItems.push({ label: 'Invalid Date', value: quality.droppedInvalidDate })
  }
  if (quality.droppedInvalidAmount !== null) {
    droppedItems.push({ label: 'Invalid Amount', value: quality.droppedInvalidAmount })
  }
  if (quality.duplicateRowsRemoved !== null) {
    droppedItems.push({ label: 'Duplicates Removed', value: quality.duplicateRowsRemoved })
  }

  return (
    <div className="rounded-md border border-border/70 bg-surface-elevated/35 p-3.5 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-medium text-foreground">Data Quality &amp; Missing Rows</div>
        <div className="font-mono text-xs text-foreground-muted tabular-nums">
          {quality.cleanRows !== null && quality.rawRows !== null ? (
            <>
              {formatNumber(quality.cleanRows)} kept
              {quality.keptPercent !== null ? ` (${formatPercent(quality.keptPercent)})` : ''}
              {quality.totalDropped !== null
                ? ` · ${formatNumber(quality.totalDropped)} dropped of ${formatNumber(quality.rawRows)}`
                : ''}
            </>
          ) : (
            'Cleaning summary'
          )}
        </div>
      </div>

      {droppedItems.length > 0 && (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-border/60">
          {droppedItems.map((item) => (
            <div key={item.label}>
              <dt className="text-xs text-foreground-subtle">{item.label}</dt>
              <dd className="mt-0.5 font-mono text-xs font-medium text-foreground tabular-nums">
                {formatNumber(item.value)}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {quality.dateMin && quality.dateMax && (
        <div className="text-xs text-foreground-muted pt-1 border-t border-border/50">
          Cleaned order window:{' '}
          <span className="font-mono text-foreground">
            {formatDate(quality.dateMin)} — {formatDate(quality.dateMax)}
          </span>
        </div>
      )}
    </div>
  )
}
