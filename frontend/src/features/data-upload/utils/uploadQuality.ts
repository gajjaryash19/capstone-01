import type { UploadJobResponse, UploadSummaryNotes } from '@/services/uploads'

export interface UploadQualitySummary {
  rawRows: number | null
  cleanRows: number | null
  totalDropped: number | null
  keptPercent: number | null
  droppedMissingCustomer: number | null
  droppedInvalidDate: number | null
  droppedInvalidAmount: number | null
  duplicateRowsRemoved: number | null
  dateMin: string | null
  dateMax: string | null
  hasBreakdown: boolean
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asDateString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function unwrapNotes(notes: UploadSummaryNotes | null): UploadSummaryNotes | null {
  if (!notes) return null
  if (
    'notes' in notes &&
    notes.notes &&
    typeof notes.notes === 'object' &&
    !Array.isArray(notes.notes)
  ) {
    return notes.notes as UploadSummaryNotes
  }
  return notes
}

export function summarizeUploadQuality(job: UploadJobResponse): UploadQualitySummary {
  const notes = unwrapNotes(job.summaryNotes)
  const rawRows = job.rawRows ?? asNumber(notes?.raw_rows)
  const cleanRows = job.cleanRows ?? asNumber(notes?.clean_rows)
  const totalDropped =
    rawRows !== null && cleanRows !== null ? Math.max(0, rawRows - cleanRows) : null
  const keptPercent =
    rawRows !== null && rawRows > 0 && cleanRows !== null
      ? Math.round((cleanRows / rawRows) * 1000) / 10
      : null

  const droppedMissingCustomer = asNumber(notes?.dropped_missing_customer)
  const droppedInvalidDate = asNumber(notes?.dropped_invalid_date)
  const droppedInvalidAmount = asNumber(notes?.dropped_invalid_amount)
  const duplicateRowsRemoved = asNumber(notes?.duplicate_rows_removed)
  const dateMin = asDateString(notes?.date_min)
  const dateMax = asDateString(notes?.date_max)

  const hasBreakdown = [
    droppedMissingCustomer,
    droppedInvalidDate,
    droppedInvalidAmount,
    duplicateRowsRemoved,
  ].some((val) => val !== null)

  return {
    rawRows,
    cleanRows,
    totalDropped,
    keptPercent,
    droppedMissingCustomer,
    droppedInvalidDate,
    droppedInvalidAmount,
    duplicateRowsRemoved,
    dateMin,
    dateMax,
    hasBreakdown,
  }
}
