import { describe, expect, it } from 'vitest'
import {
  formatCompactAxisTick,
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
} from '../formatters'

describe('formatters', () => {
  it('preserves signed values and formats null/invalid currency as em dash', () => {
    expect(formatCurrency(-12.75, 'GBP')).toBe('-£12.75')
    expect(formatCurrency(1250.5, 'USD')).toBe('$1,250.50')
    expect(formatCurrency(null, 'GBP')).toBe('—')
    expect(formatCurrency(undefined, 'GBP')).toBe('—')
    expect(formatCurrency(Number.NaN, 'GBP')).toBe('—')
  })

  it('formats dates, numbers, percentages, and axis ticks safely', () => {
    expect(formatDate('2025-11-26')).toContain('2025')
    expect(formatDate('not-a-date')).toBe('—')
    expect(formatDate('')).toBe('—')

    expect(formatNumber(12450)).toBe('12,450')
    expect(formatNumber(null)).toBe('—')

    expect(formatPercent(34.56, 1)).toBe('34.6%')
    expect(formatPercent(undefined)).toBe('—')

    expect(formatCompactAxisTick(1500)).toBe('1.5k')
    expect(formatCompactAxisTick(-2500)).toBe('-2.5k')
    expect(formatCompactAxisTick(950)).toBe('950')
  })
})
