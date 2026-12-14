import { describe, expect, it } from 'vitest'
import { escapeCsvCell, sanitizeCsvText } from '../csv'

describe('CSV export formula injection sanitization', () => {
  it('prefixes strings starting with spreadsheet formula triggers', () => {
    expect(sanitizeCsvText('=CMD("calc")')).toBe('\'=CMD("calc")')
    expect(sanitizeCsvText('+SUM(A1:A2)')).toBe("'+SUM(A1:A2)")
    expect(sanitizeCsvText('-attacker')).toBe("'-attacker")
    expect(sanitizeCsvText('@SUM(1,2)')).toBe("'@SUM(1,2)")
    expect(sanitizeCsvText('\t=1+1')).toBe("'\t=1+1")
    expect(sanitizeCsvText('\r=1+1')).toBe("'\r=1+1")
    expect(sanitizeCsvText('  =1+1')).toBe("'  =1+1")
    expect(sanitizeCsvText('Ada Lovelace')).toBe('Ada Lovelace')
  })

  it('quotes escaped strings and preserves signed numeric values', () => {
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"')
    expect(escapeCsvCell('O"Brien')).toBe('"O""Brien"')
    expect(escapeCsvCell(-12.75)).toBe('"-12.75"')
    expect(escapeCsvCell(null)).toBe('""')
    expect(escapeCsvCell(Number.NaN)).toBe('""')
  })
})
