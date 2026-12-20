const currencyFormatters = new Map<string, Intl.NumberFormat>()
const numberFormatter = new Intl.NumberFormat('en-US')
const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

function getCurrencyFormatter(currency: string): Intl.NumberFormat {
  let formatter = currencyFormatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    })
    currencyFormatters.set(currency, formatter)
  }
  return formatter
}

export function formatCurrency(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—'
  return getCurrencyFormatter(currency).format(amount)
}

export function formatDate(date: string | number | Date | null | undefined): string {
  if (date === null || date === undefined || date === '') return '—'
  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return '—'
  return dateFormatter.format(parsedDate)
}

export function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return numberFormatter.format(val)
}

export function formatPercent(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—'
  return `${val.toFixed(decimals)}%`
}

export function formatCompactAxisTick(val: number): string {
  return Math.abs(val) >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val)
}
