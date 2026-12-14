const DIRECT_TRIGGER_RE = /^[\t\r=+\-@]/
const TRIMMED_TRIGGER_RE = /^[=+\-@]/

export function sanitizeCsvText(value: string): string {
  if (DIRECT_TRIGGER_RE.test(value) || TRIMMED_TRIGGER_RE.test(value.trimStart())) {
    return `'${value}`
  }
  return value
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '""'
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `"${String(value)}"` : '""'
  }
  const safe = sanitizeCsvText(String(value)).replaceAll('"', '""')
  return `"${safe}"`
}
