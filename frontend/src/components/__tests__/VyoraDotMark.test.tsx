import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ThemeContext } from '@/context/ThemeContext'
import type { ThemeContextValue } from '@/context/theme-types'
import { VyoraDotMark } from '../brand/VyoraDotMark'

const darkThemeValue: ThemeContextValue = {
  theme: 'dark',
  resolvedTheme: 'dark',
  setTheme: () => {},
}

const lightThemeValue: ThemeContextValue = {
  theme: 'light',
  resolvedTheme: 'light',
  setTheme: () => {},
}

describe('VyoraDotMark', () => {
  it('uses white mark fill in dark mode with SVG V mask and DotGrid canvas', () => {
    const { container } = render(
      <ThemeContext.Provider value={darkThemeValue}>
        <VyoraDotMark size={320} className="auth-mark" />
      </ThemeContext.Provider>,
    )

    const maskWrapper = container.firstElementChild as HTMLElement
    expect(maskWrapper).toHaveAttribute('aria-hidden', 'true')
    expect(maskWrapper).toHaveClass('auth-mark')
    expect(maskWrapper.style.width).toBe('320px')
    expect(maskWrapper.style.aspectRatio).toBe('1 / 1')
    expect(maskWrapper.style.background).toBe('rgb(222, 222, 222)')
    expect(maskWrapper.style.maskImage).toMatch(/vyora-mark\.svg|data:image\/svg\+xml/)
    expect(maskWrapper.querySelector('canvas.dot-grid__canvas')).toBeInTheDocument()
  })

  it('uses obsidian light-mode fill when light theme is active', () => {
    const { container } = render(
      <ThemeContext.Provider value={lightThemeValue}>
        <VyoraDotMark size={480} />
      </ThemeContext.Provider>,
    )

    const maskWrapper = container.firstElementChild as HTMLElement
    expect(maskWrapper.style.background).toBe('rgb(12, 11, 16)')
    expect(maskWrapper.style.width).toBe('480px')
  })
})
