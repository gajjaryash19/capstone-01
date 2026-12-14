export const SAMPLE_CSV_FILENAME = 'vyora_sample_orders.csv'

const COUNTRIES = ['United Kingdom', 'Germany', 'France', 'Netherlands'] as const
const BUYER_NAMES = [
  'Northbridge Retail',
  'Harbor Goods Co',
  'Kestrel Supply',
  'Linden Apparel',
  'Vanguard Mercantile',
  'Bramble & Oak',
  'Solstice Roasters',
  'Cairn Hardware',
  'Meridian Atelier',
  'Crestline Books',
] as const

function formatIsoDate(baseUtcMs: number, offsetDays: number): string {
  const date = new Date(baseUtcMs + offsetDays * 86_400_000)
  return date.toISOString().slice(0, 10)
}

/**
 * Generates a deterministic 320-day multi-cohort sample CSV (>= 40 repeat buyers plus returns)
 * so users can test column mapping, cleaning counts, RFM cohorts, and out-of-time RF evaluation.
 */
export function buildSampleOrdersCsv(): string {
  const header = 'customer_id,order_id,order_date,order_total,country,customer_name'
  const lines = [header]
  const startUtcMs = Date.UTC(2025, 0, 1)

  for (let idx = 1; idx <= 40; idx += 1) {
    const cid = `CUST-${String(idx).padStart(3, '0')}`
    const country = COUNTRIES[idx % COUNTRIES.length]
    const name = `${BUYER_NAMES[idx % BUYER_NAMES.length]} ${idx}`

    // Vary cadences: high-frequency Champions, steady Loyal, cooling At-Risk buyers
    const maxOffset = idx % 5 === 0 ? 190 : 320
    const cadenceDays = idx % 3 === 0 ? 24 : 34

    for (let day = idx % 6; day <= maxOffset; day += cadenceDays) {
      const orderId = `ORD-${idx}-${day}`
      const orderDate = formatIsoDate(startUtcMs, day)
      const amount = 75 + idx * 4.5 + (day % 7) * 11.25
      lines.push(`${cid},${orderId},${orderDate},${amount.toFixed(2)},${country},${name}`)
    }

    // Include realistic return/credit rows to demonstrate signed net revenue handling
    if (idx % 6 === 0) {
      const returnDate = formatIsoDate(startUtcMs, 165 + (idx % 12))
      lines.push(`${cid},C-RET-${idx},${returnDate},-28.50,${country},${name}`)
    }
  }

  return lines.join('\n')
}
