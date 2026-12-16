import { createRef } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RotatingText, type RotatingTextRef } from '../ui/RotatingText'

describe('RotatingText', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('rotates through provided texts automatically and invokes onNext', () => {
    vi.useFakeTimers()
    const onNext = vi.fn()

    render(
      <RotatingText
        texts={['every customer', 'repeat buyers', 'future orders']}
        rotationInterval={1500}
        onNext={onNext}
      />,
    )

    expect(screen.getByText('every customer')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1500)
    })

    expect(screen.getByText('repeat buyers')).toBeInTheDocument()
    expect(onNext).toHaveBeenCalledWith(1)

    act(() => {
      vi.advanceTimersByTime(1500)
    })

    expect(screen.getByText('future orders')).toBeInTheDocument()
    expect(onNext).toHaveBeenCalledWith(2)
  })

  it('supports imperative ref controls (next, previous, jumpTo, reset)', () => {
    const ref = createRef<RotatingTextRef>()

    render(<RotatingText ref={ref} texts={['one', 'two', 'three']} auto={false} splitBy="words" />)

    expect(screen.getByText('one', { selector: '.text-rotate-sr-only' })).toBeInTheDocument()

    act(() => {
      ref.current?.next()
    })
    expect(screen.getByText('two', { selector: '.text-rotate-sr-only' })).toBeInTheDocument()

    act(() => {
      ref.current?.jumpTo(2)
    })
    expect(screen.getByText('three', { selector: '.text-rotate-sr-only' })).toBeInTheDocument()

    act(() => {
      ref.current?.previous()
    })
    expect(screen.getByText('two', { selector: '.text-rotate-sr-only' })).toBeInTheDocument()

    act(() => {
      ref.current?.reset()
    })
    expect(screen.getByText('one', { selector: '.text-rotate-sr-only' })).toBeInTheDocument()
  })

  it('pauses rotation on hover when pauseOnHover is enabled and applies contrast text on highlight', () => {
    vi.useFakeTimers()

    const { container } = render(
      <RotatingText
        texts={['alpha', 'beta']}
        highlight
        highlightColor="#a4b7ff"
        pauseOnHover
        rotationInterval={1000}
      />,
    )

    const outer = container.querySelector('.text-rotate-highlight') as HTMLElement
    expect(outer).toBeInTheDocument()
    expect(outer.style.backgroundColor).toBe('rgb(164, 183, 255)')
    expect(outer.style.color).toBe('rgb(11, 11, 12)')

    fireEvent.mouseEnter(outer)
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    expect(screen.getByText('alpha')).toBeInTheDocument()

    fireEvent.mouseLeave(outer)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByText('beta')).toBeInTheDocument()
  })

  it('renders trailing period punctuation as an SVG geometric circle while preserving accessible text', () => {
    const { container } = render(
      <RotatingText texts={['every customer.', 'repeat buyers.']} splitBy="words" auto={false} />,
    )

    expect(
      screen.getByText('every customer.', { selector: '.text-rotate-sr-only' }),
    ).toBeInTheDocument()
    const circle = container.querySelector('.text-rotate-element svg[aria-hidden="true"] circle')
    expect(circle).toBeInTheDocument()
  })
})
