import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ThemeContext } from '@/context/ThemeContext'
import type { ThemeContextValue } from '@/context/theme-types'
import { VyoraDotMark } from '../brand/VyoraDotMark'
import { VyoraLogo } from '../brand/VyoraLogo'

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
  it('uses #ffffff mark fill with SVG V mask and DotGrid canvas in dark mode', () => {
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
    expect(maskWrapper.style.background).toBe('rgb(255, 255, 255)')
    expect(maskWrapper.style.maskImage).toMatch(/vyora-mark\.svg|data:image\/svg\+xml/)
    expect(maskWrapper.querySelector('canvas.dot-grid__canvas')).toBeInTheDocument()
  })

  it('uses #0d0d0d mark fill when light theme is active', () => {
    const { container } = render(
      <ThemeContext.Provider value={lightThemeValue}>
        <VyoraDotMark size={480} />
      </ThemeContext.Provider>,
    )

    const maskWrapper = container.firstElementChild as HTMLElement
    expect(maskWrapper.style.background).toBe('rgb(13, 13, 13)')
    expect(maskWrapper.style.width).toBe('480px')
  })

  it('renders live DotGrid canvas inside VyoraLogo everywhere', () => {
    const { container } = render(
      <ThemeContext.Provider value={darkThemeValue}>
        <VyoraLogo variant="primary" size="sm" />
      </ThemeContext.Provider>,
    )

    const mark = container.querySelector('[aria-hidden="true"]') as HTMLElement
    expect(mark.style.width).toBe('20px')
    expect(mark.style.background).toBe('rgb(255, 255, 255)')
    expect(mark.querySelector('canvas.dot-grid__canvas')).toBeInTheDocument()
  })
})
