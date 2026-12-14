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
  xs: 16,
  sm: 20,
  md: 24,
  lg: 28,
  xl: 40,
}

const LAYOUT_STYLES: Record<VyoraLogoSize, { gap: string; text: string }> = {
  xs: { gap: 'gap-2', text: 'text-xs tracking-[0.26em]' },
  sm: { gap: 'gap-2.5', text: 'text-sm tracking-[0.28em]' },
  md: { gap: 'gap-3', text: 'text-[15px] tracking-[0.28em]' },
  lg: { gap: 'gap-3.5', text: 'text-lg sm:text-xl tracking-[0.32em]' },
  xl: { gap: 'gap-4', text: 'text-2xl tracking-[0.34em]' },
}

const TONE_INK: Record<VyoraLogoTone, { ink: string; accent: string }> = {
  auto: { ink: 'text-foreground', accent: 'text-[#3d7ce8]' },
  dark: { ink: 'text-[#f4f5f7]', accent: 'text-[#3d7ce8]' },
  light: { ink: 'text-[#111318]', accent: 'text-[#3d7ce8]' },
  monochrome: { ink: 'text-current', accent: 'text-current' },
}

/**
 * Architectural geometric V emblem for Vyora:
 * Dual folded ribbon rails frame a vertical cobalt signal bar.
 */
export function VyoraSymbol({ size = 'md', tone = 'auto', className, svgRef }: VyoraSymbolProps) {
  const px = SYMBOL_PX[size]
  const palette = TONE_INK[tone]

  return (
    <svg
      ref={svgRef}
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      shapeRendering="geometricPrecision"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('shrink-0 overflow-visible', palette.ink, className)}
    >
      {/* Left interlocking V rail */}
      <path
        data-logo-part="left-wing"
        d="M1.5 5.75H5.95L11.42 15.48L10.79 16.59L5.3 6.81H3.35L10.47 19.5H12.05V20.59H9.84L1.5 5.75Z"
        fill="currentColor"
      />
      {/* Right folded V ribbon */}
      <path
        data-logo-part="right-wing"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M22.5 5.75L14.16 20.59H11.95V19.5H10.33L18.05 5.75H22.5ZM20.65 6.81H18.7L11.57 19.5H13.53L20.65 6.81Z"
        fill="currentColor"
      />
      {/* Vertical cobalt signal bar */}
      <rect
        data-logo-part="core"
        x="11.48"
        y="3.4"
        width="1.04"
        height="8.35"
        className={palette.accent}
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
          'font-sans font-medium uppercase leading-none',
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
