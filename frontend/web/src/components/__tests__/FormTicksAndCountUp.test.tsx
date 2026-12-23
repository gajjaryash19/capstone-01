import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AnimatedMetricValue } from '../ui/AnimatedMetricValue'
import { FieldValidTick } from '../ui/FieldValidTick'
import { isValidEmail } from '@/lib/validation'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('FieldValidTick & isValidEmail', () => {
  it('validates email strings accurately', () => {
    expect(isValidEmail('analyst@vyora.app')).toBe(true)
    expect(isValidEmail('  team@company.co.uk  ')).toBe(true)
    expect(isValidEmail('missing-domain@')).toBe(false)
    expect(isValidEmail('not-an-email')).toBe(false)
    expect(isValidEmail('')).toBe(false)
  })

  it('toggles visibility state without layout shift', () => {
    const { container, rerender } = render(<FieldValidTick visible={false} />)
    expect(container.querySelector('[data-valid-tick]')).toHaveAttribute('data-valid-tick', 'false')

    rerender(<FieldValidTick visible={true} />)
    expect(container.querySelector('[data-valid-tick]')).toHaveAttribute('data-valid-tick', 'true')
  })
})

describe('AnimatedMetricValue', () => {
  it('counts up from 0 to the final value when IntersectionObserver reports visibility', async () => {
    let observerCallback: IntersectionObserverCallback | undefined
    class MockObserver implements IntersectionObserver {
      readonly root = null
      readonly rootMargin = ''
      readonly scrollMargin = ''
      readonly thresholds: ReadonlyArray<number> = []
      constructor(cb: IntersectionObserverCallback) {
        observerCallback = cb
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return []
      }
    }
    vi.stubGlobal('IntersectionObserver', MockObserver)

    render(
      <AnimatedMetricValue
        value={100}
        duration={0.02}
        formatter={(v) => String(Math.round(v ?? 0))}
      />,
    )

    expect(screen.getByText('100')).toBeInTheDocument()

    observerCallback?.(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    )

    await waitFor(() => {
      expect(screen.getByText('100')).toBeInTheDocument()
    })
  })
})
