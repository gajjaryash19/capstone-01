import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/context/ThemeProvider'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { CustomCursor } from '../ui/CustomCursor'

describe('CustomCursor Stage scoping & reticle behavior', () => {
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

  it('mounts zero-lag dot, lerped ring, and label badge on Stage routes and enables has-custom-cursor', () => {
    const { container } = render(
      <ThemeProvider>
        <CustomCursor />
      </ThemeProvider>,
    )

    expect(document.documentElement.classList.contains('has-custom-cursor')).toBe(true)
    expect(container.querySelector('[data-custom-cursor="dot"]')).toBeInTheDocument()
    expect(container.querySelector('[data-custom-cursor="ring"]')).toBeInTheDocument()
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
    expect(container.querySelector('[data-custom-cursor="dot"]')).not.toBeInTheDocument()
    expect(container.querySelector('[data-custom-cursor="ring"]')).not.toBeInTheDocument()
  })

  it('displays contextual [data-cursor-label] text on Stage targets without extra React re-renders', () => {
    const { container } = render(
      <ThemeProvider>
        <CustomCursor />
        <button type="button" data-cursor-label="INSPECT">
          Hover Target
        </button>
      </ThemeProvider>,
    )

    const target = container.querySelector('[data-cursor-label="INSPECT"]') as HTMLElement
    const labelBadge = container.querySelector('[data-custom-cursor="label"]') as HTMLElement

    fireEvent.pointerMove(target, { clientX: 120, clientY: 200, pointerType: 'mouse' })
    expect(labelBadge.textContent).toBe('INSPECT')
    expect(labelBadge.style.opacity).toBe('1')
  })
})
