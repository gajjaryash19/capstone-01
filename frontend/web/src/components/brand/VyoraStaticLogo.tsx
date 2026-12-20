import * as React from 'react'
import {
  VYORA_LAYOUT_STYLES,
  VYORA_MARK_PATH,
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
