import * as React from 'react'
import {
  VYORA_LAYOUT_STYLES,
  VYORA_SYMBOL_PX,
  VYORA_TONE_INK,
  type VyoraLogoSize,
  type VyoraLogoTone,
  type VyoraLogoVariant,
} from '@/components/brand/vyora-logo-tokens'
import { cn } from '@/lib/utils'

export interface VyoraStaticSymbolProps {
  /** Pixel size preset matching UI context (xs=18, sm=20, md=24, lg=28, xl=40). */
  size?: VyoraLogoSize
  tone?: VyoraLogoTone
  className?: string
  svgRef?: React.Ref<SVGSVGElement>
}

export interface VyoraStaticLogoProps {
  variant?: VyoraLogoVariant
  size?: VyoraLogoSize
  tone?: VyoraLogoTone
  className?: string
  wordmarkClassName?: string
  svgRef?: React.Ref<SVGSVGElement>
}

const VYORA_MARK_PATH =
  'M266.41 244H376.63c15.13 0 19.8 10.85 23.9 23.2c1.59 4.78 3.73 9.47 5.29 14.13L457.5 430.29c.88 2.61 2.91 6.73 4.01 10.02c3.24 9.75 6.38 20.83 10.34 30.18c9.57 22.64 16.01 50.21 25.56 72.72c4.82 11.37 8.27 28.24 13.95 38.26c2.33-11.01 7.28-21.04 10.8-31.61c4.47-13.4 9.43-26.62 13.89-39.94l62.6-179.8c.86-2.57 2.87-6.6 3.95-9.85c3.77-11.34 8.14-22.44 11.9-33.72c5.53-16.58 9.06-42.55 30.86-42.55H753.99c13.3 0 21.1 9.6 21.1 22.39c0 11.02-10.12 33.24-13.91 44.59c-7.25 21.77-16.31 43-23.54 64.75c-7.92 23.87-17.65 47.19-25.63 71c-7.28 21.76-16.29 42.97-23.53 64.72c-7.91 23.75-17.63 46.97-25.54 70.7c-7.24 21.71-16.27 42.88-23.48 64.58c-7.94 23.89-17.68 47.16-25.64 71c-4.83 14.47-10.83 28.57-15.64 43.02c-4.27 12.83-8.68 25.15-25.04 25.15H447.02c-21.99 0-23.87-26.33-30.44-41.87c-5.93-14.06-9.75-29.15-15.7-43.19c-6.61-15.59-11.02-33.43-17.68-49.12c-1.26-2.95-2.32-5.86-3.34-8.91c-7.89-23.78-17.62-46.92-25.51-70.66c-5.5-16.56-12.22-32.65-17.7-49.16c-7.92-23.84-17.65-47.03-25.57-70.82c-5.49-16.47-12.15-32.5-17.62-48.93c-7.92-23.82-17.66-46.99-25.55-70.76c-3.1-9.34-6.79-18.37-9.88-27.65c-2.86-8.59-13.01-33.11-13.01-40.35c0-12.07 9.64-20.48 21.39-20.48Z'

/**
 * Lightweight vector Vyora V mark used by monochrome contexts and initial entry fallbacks
 * without pulling the lazy WebGL2/Canvas DotGrid chunk into the entry bundle.
 */
export function VyoraStaticSymbol({
  size = 'md',
  tone = 'auto',
  className,
  svgRef,
}: VyoraStaticSymbolProps) {
  const px = VYORA_SYMBOL_PX[size]
  const palette = VYORA_TONE_INK[tone]

  return (
    <svg
      ref={svgRef}
      width={px}
      height={px}
      viewBox="236 236 552 552"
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
        d={VYORA_MARK_PATH}
        fill="currentColor"
      />
    </svg>
  )
}

/** Lightweight vector Vyora logo lockup safe for entry-bundle Suspense fallbacks. */
export function VyoraStaticLogo({
  variant = 'primary',
  size = 'sm',
  tone = 'auto',
  className,
  wordmarkClassName,
  svgRef,
}: VyoraStaticLogoProps) {
  const layout = VYORA_LAYOUT_STYLES[size]
  const palette = VYORA_TONE_INK[tone]

  if (variant === 'symbol') {
    return <VyoraStaticSymbol size={size} tone={tone} className={className} svgRef={svgRef} />
  }

  return (
    <span
      className={cn('inline-flex items-center select-none', layout.gap, palette.ink, className)}
    >
      {variant === 'primary' && <VyoraStaticSymbol size={size} tone={tone} svgRef={svgRef} />}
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
