import * as React from 'react'
import { cn } from '@/lib/utils'

export type VyoraLogoVariant = 'primary' | 'symbol' | 'wordmark'
export type VyoraLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type VyoraLogoTone = 'auto' | 'dark' | 'light' | 'monochrome'

export interface VyoraSymbolProps {
  /** Pixel size preset matching UI context (xs=16, sm=20, md=24, lg=28, xl=40). */
  size?: VyoraLogoSize
  /** Contrast & color mode. Monochrome renders every geometric facet in currentColor. */
  tone?: VyoraLogoTone
  className?: string
  svgRef?: React.Ref<SVGSVGElement>
}

export interface VyoraLogoProps {
  /** 'primary' renders Symbol + Wordmark, 'symbol' renders the mark alone, 'wordmark' renders typography only. */
  variant?: VyoraLogoVariant
  size?: VyoraLogoSize
  tone?: VyoraLogoTone
  className?: string
  wordmarkClassName?: string
  svgRef?: React.Ref<SVGSVGElement>
}

const SYMBOL_PX: Record<VyoraLogoSize, number> = {
  xs: 15,
  sm: 17,
  md: 21,
  lg: 26,
  xl: 36,
}

const LAYOUT_STYLES: Record<VyoraLogoSize, { gap: string; text: string }> = {
  xs: { gap: 'gap-2', text: 'text-xs tracking-[0.24em]' },
  sm: { gap: 'gap-2', text: 'text-[13px] tracking-[0.24em]' },
  md: { gap: 'gap-2.5', text: 'text-[15px] tracking-[0.26em]' },
  lg: { gap: 'gap-3', text: 'text-lg tracking-[0.28em]' },
  xl: { gap: 'gap-4', text: 'text-2xl tracking-[0.32em]' },
}

const TONE_INK: Record<VyoraLogoTone, { ink: string; accent: string }> = {
  auto: { ink: 'text-foreground', accent: 'text-accent' },
  dark: { ink: 'text-[#f4f5f7]', accent: 'text-[#a4b7ff]' },
  light: { ink: 'text-[#111318]', accent: 'text-[#4460d6]' },
  monochrome: { ink: 'text-current', accent: 'text-current' },
}

/**
 * Geometric V brand emblem for Vyora, derived from the canonical favicon.svg mark.
 */
export function VyoraSymbol({ size = 'md', tone = 'auto', className, svgRef }: VyoraSymbolProps) {
  const px = SYMBOL_PX[size]
  const palette = TONE_INK[tone]

  return (
    <svg
      ref={svgRef}
      width={px}
      height={px}
      viewBox="240 240 544 544"
      fill="none"
      shapeRendering="geometricPrecision"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('shrink-0 overflow-visible', palette.ink, className)}
    >
      <path
        data-logo-part="mark"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M275.43 266.93l123.34 .01c8.29 0 10.21 4.26 12.48 11.05c13.23 39.68 23.94 80.1 37.02 119.78c12.57 38.14 23.08 77.17 34.33 115.63c6.71 22.94 12.54 46.06 18.24 69.22c.69 2.77 6.55 26.25 6.55 26.39c-.01-.08 18.81-71.26 20.64-76.89c4.87-15 7.88-30.81 12.83-45.74l58.3-182.29c1.96-5.88 3.38-12.16 5.38-18.17c2.94-8.8 4.12-18.99 15.66-18.99H744.89c9.62 0 14.25 8.26 11.37 16.9L595.07 754.66c-1.83 5.48-6.16 7.85-11.76 7.85L433.1 762.5c-12.25 0-14.38-14.89-17.51-24.27L264.22 285.92c-2.97-8.94 .38-18.99 11.21-18.99Z"
        fill="currentColor"
      />
    </svg>
  )
}

export function VyoraLogo({
  variant = 'primary',
  size = 'sm',
  tone = 'auto',
  className,
  wordmarkClassName,
  svgRef,
}: VyoraLogoProps) {
  const layout = LAYOUT_STYLES[size]
  const palette = TONE_INK[tone]

  if (variant === 'symbol') {
    return <VyoraSymbol size={size} tone={tone} className={className} svgRef={svgRef} />
  }

  return (
    <span
      className={cn('inline-flex items-center select-none', layout.gap, palette.ink, className)}
    >
      {variant === 'primary' && <VyoraSymbol size={size} tone={tone} svgRef={svgRef} />}
      <span
        className={cn(
          'font-display font-semibold uppercase leading-none',
          layout.text,
          wordmarkClassName,
        )}
      >
        Vyora
      </span>
    </span>
  )
}

export default VyoraLogo
