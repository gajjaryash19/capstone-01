import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDebounce } from '../useDebounce'

describe('useDebounce', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('returns the initial value and updates only after the delay', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 250), {
      initialProps: { value: 'first' },
    })

    expect(result.current).toBe('first')
    rerender({ value: 'second' })
    expect(result.current).toBe('first')

    act(() => vi.advanceTimersByTime(249))
    expect(result.current).toBe('first')
    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe('second')
  })

  it('cancels an obsolete update when the value changes rapidly', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 100), {
      initialProps: { value: 1 },
    })

    rerender({ value: 2 })
    act(() => vi.advanceTimersByTime(50))
    rerender({ value: 3 })
    act(() => vi.advanceTimersByTime(50))
    expect(result.current).toBe(1)
    act(() => vi.advanceTimersByTime(50))
    expect(result.current).toBe(3)
  })
})
