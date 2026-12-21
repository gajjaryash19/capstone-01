const DIRECT_TRIGGER_RE = /^[\t\r=+\-@]/
const TRIMMED_TRIGGER_RE = /^[=+\-@]/

export function sanitizeCsvText(value: string): string {
  if (DIRECT_TRIGGER_RE.test(value) || TRIMMED_TRIGGER_RE.test(value.trimStart())) {
    return `'${value}`
  }
  return value
}

export type CsvCellValue = string | number | null | undefined

export interface CsvReportOptions {
  title: string
  filenamePrefix: string
  headers: ReadonlyArray<string>
  rows: ReadonlyArray<ReadonlyArray<CsvCellValue>>
  includeMetadata?: boolean
  summaryComment?: string
}

export function escapeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return '""'
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `"${String(value)}"` : '""'
  }
  const safe = sanitizeCsvText(String(value)).replaceAll('"', '""')
  return `"${safe}"`
}

export function buildCsvReportContent({
  title,
  headers,
  rows,
  includeMetadata = true,
  summaryComment,
}: Omit<CsvReportOptions, 'filenamePrefix'>): string {
  const lines = [
    ...(includeMetadata
      ? [
          `# ${title}`,
          `# Generated: ${new Date().toISOString()}`,
          ...(summaryComment ? [`# ${summaryComment}`] : []),
        ]
      : []),
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ]
  return lines.join('\n')
}

export function downloadCsvReport(options: CsvReportOptions): string {
  const csvContent = buildCsvReportContent(options)
  const link = document.createElement('a')
  link.setAttribute('href', `data:text/csv;charset=utf-8,${encodeURIComponent(csvContent)}`)
  link.setAttribute(
    'download',
    `${options.filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`,
  )
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  return csvContent
}
