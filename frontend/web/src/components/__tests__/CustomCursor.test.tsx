import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/context/ThemeProvider'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { CustomCursor } from '../ui/CustomCursor'

describe('CustomCursor Stage scoping & drafting-blade behavior', () => {
  const originalMatchMedia = window.matchMedia

  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(hover: hover) and (pointer: fine)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
    useExperienceStore.getState().setActiveScene('landing')
  })

  afterEach(() => {
    window.matchMedia = originalMatchMedia
    document.documentElement.classList.remove('has-custom-cursor')
    useExperienceStore.getState().setActiveScene('landing')
  })

  it('mounts drafting blade, text caret, and label tag on Stage routes and enables has-custom-cursor', () => {
    const { container } = render(
      <ThemeProvider>
        <CustomCursor />
      </ThemeProvider>,
    )

    expect(document.documentElement.classList.contains('has-custom-cursor')).toBe(true)
    expect(container.querySelector('[data-custom-cursor="blade"]')).toBeInTheDocument()
    expect(container.querySelector('[data-custom-cursor="caret"]')).toBeInTheDocument()
    expect(container.querySelector('[data-custom-cursor="label"]')).toBeInTheDocument()
  })

  it('disables custom cursor and removes has-custom-cursor inside /app/* ambient routes', () => {
    const { container } = render(
      <ThemeProvider>
        <CustomCursor />
      </ThemeProvider>,
    )
    expect(document.documentElement.classList.contains('has-custom-cursor')).toBe(true)

    act(() => {
      useExperienceStore.getState().setActiveScene('ambient')
    })

    expect(document.documentElement.classList.contains('has-custom-cursor')).toBe(false)
    expect(container.querySelector('[data-custom-cursor="blade"]')).not.toBeInTheDocument()
    expect(container.querySelector('[data-custom-cursor="caret"]')).not.toBeInTheDocument()
  })

  it('swaps blade to accent on interactive targets, shows caret on text inputs, and renders [data-cursor-label]', () => {
    const { container } = render(
      <ThemeProvider>
        <CustomCursor />
        <button type="button" data-cursor-label="Inspect">
          Hover Target
        </button>
        <input type="text" aria-label="Text input" />
      </ThemeProvider>,
    )

    const target = container.querySelector('[data-cursor-label="Inspect"]') as HTMLElement
    const input = container.querySelector('input') as HTMLElement
    const blade = container.querySelector('[data-custom-cursor="blade"]') as HTMLElement
    const bladePath = blade.querySelector('path') as SVGPathElement
    const caret = container.querySelector('[data-custom-cursor="caret"]') as HTMLElement
    const labelTag = container.querySelector('[data-custom-cursor="label"]') as HTMLElement

    fireEvent.pointerMove(target, { clientX: 120, clientY: 200, pointerType: 'mouse' })
    expect(bladePath.getAttribute('fill')).toBe('var(--accent)')
    expect(blade.style.opacity).toBe('1')
    expect(caret.style.opacity).toBe('0')
    expect(labelTag.textContent).toBe('Inspect')
    expect(labelTag.style.opacity).toBe('1')

    fireEvent.pointerMove(input, { clientX: 160, clientY: 240, pointerType: 'mouse' })
    expect(blade.style.opacity).toBe('0')
    expect(caret.style.opacity).toBe('1')
    expect(labelTag.style.opacity).toBe('0')
  })
})
