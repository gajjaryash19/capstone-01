export function formatCurrency(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount)
}

export function formatDate(date: string | number | Date | null | undefined): string {
  if (date === null || date === undefined || date === '') return '—'
  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return '—'
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsedDate)
}

export function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return new Intl.NumberFormat('en-US').format(val)
}

export function formatPercent(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return `${val.toFixed(decimals)}%`
}

export function formatCompactAxisTick(val: number): string {
  return Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val)
}
