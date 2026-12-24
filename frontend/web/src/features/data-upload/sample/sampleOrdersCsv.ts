export const SAMPLE_CSV_FILENAME = 'vyora_sample_orders.csv'
export const SAMPLE_START_UTC_MS = Date.UTC(2024, 6, 1)
export const SAMPLE_SPAN_DAYS = 540
export const SAMPLE_CUSTOMER_COUNT = 520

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
const PRODUCTS = [
  'Espresso Roast 1kg',
  'Ceramic Pour-Over Mug',
  'Canvas Tote Pack',
  'Insulated Travel Flask',
  'Linen Table Set',
  'Brass Desk Lamp',
  'Merino Knit Throw',
  'Stoneware Serving Bowl',
] as const

function formatIsoDate(baseUtcMs: number, offsetDays: number): string {
  const date = new Date(baseUtcMs + offsetDays * 86_400_000)
  return date.toISOString().slice(0, 10)
}

/**
 * Generates a deterministic 540-day, 520-customer sample CSV (~6,500 rows, ~550 KB)
 * covering repeat cohorts, dormant/at-risk buyers, one-order accounts, products, returns,
 * and RFC-2606 example emails so pre-flight validation passes cleanly and every dashboard
 * module (Option 2 model selection, conformal intervals, rolling windows, Top Products,
 * Campaign Export) runs on realistic volume.
 */
export function buildSampleOrdersCsv(): string {
  const header =
    'customer_id,order_id,order_date,order_total,country,customer_name,product,customer_email'
  const lines = [header]

  for (let idx = 1; idx <= SAMPLE_CUSTOMER_COUNT; idx += 1) {
    const cid = `CUST-${String(idx).padStart(3, '0')}`
    const country = COUNTRIES[idx % COUNTRIES.length]
    const name = `${BUYER_NAMES[idx % BUYER_NAMES.length]} ${idx}`
    const email = `buyer-${String(idx).padStart(3, '0')}@shop-sample.example`

    // Include one-order accounts so insufficient-history badges appear naturally
    if (idx % 17 === 0) {
      const orderDay = 495 + (idx % 35)
      const orderDate = formatIsoDate(SAMPLE_START_UTC_MS, orderDay)
      const product = PRODUCTS[idx % PRODUCTS.length]
      const amount = 60 + (idx % 15) * 8.5
      lines.push(
        `${cid},ORD-${idx}-${orderDay},${orderDate},${amount.toFixed(2)},${country},${name},${product},${email}`,
      )
      continue
    }

    // Mix Champions (24d cadence), Steady Loyal (34d), and Cooling/At-Risk buyers
    const isCooling = idx % 5 === 0
    const isFast = idx % 3 === 0
    const cadenceDays = isFast ? 24 : 34
    const maxOffset = isCooling ? 355 + (idx % 45) : SAMPLE_SPAN_DAYS
    const tierScale = 65 + (idx % 20) * 14 + (isFast ? 45 : 0)

    for (let day = idx % 9; day <= maxOffset; day += cadenceDays) {
      const orderId = `ORD-${idx}-${day}`
      const orderDate = formatIsoDate(SAMPLE_START_UTC_MS, day)
      const product = PRODUCTS[(idx + Math.floor(day / cadenceDays)) % PRODUCTS.length]
      const seasonal = day >= 290 && day <= 365 ? 1.18 : 1.0
      const amount = (tierScale + ((idx * 7 + day) % 9) * 11.25) * seasonal
      lines.push(
        `${cid},${orderId},${orderDate},${amount.toFixed(2)},${country},${name},${product},${email}`,
      )
    }

    // Include realistic return/credit rows to demonstrate signed net revenue handling
    if (idx % 6 === 0) {
      const returnDay = Math.min(maxOffset - 5, 220 + (idx % 110))
      const returnDate = formatIsoDate(SAMPLE_START_UTC_MS, returnDay)
      const product = PRODUCTS[(idx + 1) % PRODUCTS.length]
      const refund = 24.5 + (idx % 7) * 6.0
      lines.push(
        `${cid},C-RET-${idx},${returnDate},-${refund.toFixed(2)},${country},${name},${product},${email}`,
      )
    }
  }

  return lines.join('\n')
}
