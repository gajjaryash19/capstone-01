import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cn } from '../utils'
import {
  getSystemReducedMotion,
  readStoredReducedMotionPreference,
  resolveReducedMotion,
} from '@/experience/a11y/reducedMotionUtils'
import {
  canUseSmoothWheelScroll,
  isTouchOrMobileDevice,
  prefersReducedMotion,
} from '@/lib/motion/device'
import { summarizeUploadQuality } from '@/features/data-upload/utils/uploadQuality'
import type { UploadJobResponse, UploadSummaryNotes } from '@/services/uploads'

function makeJob(overrides: Partial<UploadJobResponse> = {}): UploadJobResponse {
  return {
    jobId: 'job-1',
    filename: 'orders.csv',
    status: 'completed',
    stage: 'complete',
    currency: 'GBP',
    horizonDays: 90,
    rawRows: null,
    cleanRows: null,
    customersProcessed: null,
    modelRunId: null,
    cutoffDate: null,
    evaluationMode: null,
    summaryNotes: null,
    errorMessage: null,
    createdAt: '2026-01-01T00:00:00Z',
    completedAt: null,
    ...overrides,
  }
}

describe('utility boundaries and normalization', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-reduced-motion')
    vi.restoreAllMocks()
  })

  it('merges conditional Tailwind classes and resolves conflicts', () => {
    expect(cn('px-2 text-sm', undefined, 'px-4')).toBe('text-sm px-4')
    expect(cn(['font-medium', { 'text-red-500': true, 'text-blue-500': false }])).toBe(
      'font-medium text-red-500',
    )
  })

  it('uses explicit upload fields before nested summary notes', () => {
    const result = summarizeUploadQuality(
      makeJob({
        rawRows: 100,
        cleanRows: 95,
        summaryNotes: {
          notes: {
            raw_rows: 500,
            clean_rows: 490,
            dropped_invalid_date: 3,
            date_min: '2025-01-01',
            date_max: '2025-12-31',
          },
        },
      }),
    )

    expect(result.rawRows).toBe(100)
    expect(result.cleanRows).toBe(95)
    expect(result.totalDropped).toBe(5)
    expect(result.keptPercent).toBe(95)
    expect(result.droppedInvalidDate).toBe(3)
    expect(result.hasBreakdown).toBe(true)
  })

  it('handles zero, negative, invalid, and missing upload counts safely', () => {
    expect(
      summarizeUploadQuality(
        makeJob({ rawRows: 0, cleanRows: 4, summaryNotes: { clean_rows: Number.NaN } }),
      ),
    ).toMatchObject({ rawRows: 0, cleanRows: 4, totalDropped: 0, keptPercent: null })

    expect(
      summarizeUploadQuality(
        makeJob({
          summaryNotes: {
            raw_rows: -3,
            clean_rows: 8,
            date_min: '   ',
            date_max: 42,
          } as unknown as UploadSummaryNotes,
        }),
      ),
    ).toMatchObject({ rawRows: -3, cleanRows: 8, totalDropped: 0, keptPercent: null })
  })

  it('resolves reduced-motion preference precedence and storage fallbacks', () => {
    expect(resolveReducedMotion('reduce', false)).toBe(true)
    expect(resolveReducedMotion('no-preference', true)).toBe(false)
    expect(resolveReducedMotion('system', true)).toBe(true)

    localStorage.setItem('valora_reduced_motion', 'reduce')
    expect(readStoredReducedMotionPreference()).toBe('reduce')
    localStorage.setItem('vyora_reduced_motion', 'invalid')
    expect(readStoredReducedMotionPreference()).toBe('reduce')
  })

  it('honors document and system motion settings and detects touch devices', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia')
    matchMedia.mockImplementation((query) => ({
      matches: query.includes('max-width'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }))

    expect(getSystemReducedMotion()).toBe(false)
    expect(isTouchOrMobileDevice()).toBe(true)
    document.documentElement.setAttribute('data-reduced-motion', 'true')
    expect(prefersReducedMotion()).toBe(true)
    document.documentElement.setAttribute('data-reduced-motion', 'false')
    expect(prefersReducedMotion()).toBe(false)
  })

  it('enables smooth wheel scroll on fine-pointer desktop viewports including touchscreen laptops', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia')
    const originalTouchPoints = navigator.maxTouchPoints
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 5 })

    // Touchscreen laptop: wide viewport, has touch points, AND has a fine pointer (mouse/trackpad)
    matchMedia.mockImplementation((query) => ({
      matches: query.includes('any-pointer: fine'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }))
    expect(canUseSmoothWheelScroll()).toBe(true)

    // Phone viewport: disabled even if fine pointer matches
    matchMedia.mockImplementation((query) => ({
      matches: query.includes('max-width') || query.includes('any-pointer: fine'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }))
    expect(canUseSmoothWheelScroll()).toBe(false)

    // Touch-only tablet (wide viewport, no fine pointer)
    matchMedia.mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }))
    expect(canUseSmoothWheelScroll()).toBe(false)

    Object.defineProperty(navigator, 'maxTouchPoints', {
      configurable: true,
      value: originalTouchPoints,
    })
  })
})
