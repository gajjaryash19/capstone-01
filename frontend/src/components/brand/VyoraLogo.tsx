import * as React from 'react'
import { VyoraDotMark } from '@/components/brand/VyoraDotMark'
import { VyoraStaticSymbol } from '@/components/brand/VyoraStaticLogo'
import {
  VYORA_LAYOUT_STYLES,
  VYORA_SYMBOL_PX,
  VYORA_TONE_INK,
  type VyoraLogoSize,
  type VyoraLogoTone,
  type VyoraLogoVariant,
} from '@/components/brand/vyora-logo-tokens'
import { cn } from '@/lib/utils'

export type { VyoraLogoVariant, VyoraLogoSize, VyoraLogoTone }

export interface VyoraSymbolProps {
  /** Pixel size preset matching UI context (xs=18, sm=20, md=24, lg=28, xl=40). */
  size?: VyoraLogoSize
  /** Contrast & color mode. Monochrome renders a static currentColor silhouette. */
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

/**
 * Live interactive DotGrid V brand emblem for Vyora (falls back to currentColor SVG only for monochrome tone).
 */
export function VyoraSymbol({ size = 'md', tone = 'auto', className, svgRef }: VyoraSymbolProps) {
  if (tone === 'monochrome') {
    return <VyoraStaticSymbol size={size} tone={tone} className={className} svgRef={svgRef} />
  }

  return <VyoraDotMark as="span" size={VYORA_SYMBOL_PX[size]} tone={tone} className={className} />
}

export function VyoraLogo({
  variant = 'primary',
  size = 'sm',
  tone = 'auto',
  className,
  wordmarkClassName,
  svgRef,
}: VyoraLogoProps) {
  const layout = VYORA_LAYOUT_STYLES[size]
  const palette = VYORA_TONE_INK[tone]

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
