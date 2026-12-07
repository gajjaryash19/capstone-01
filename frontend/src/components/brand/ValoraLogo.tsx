import * as React from 'react'
import { cn } from '@/lib/utils'

export type ValoraLogoVariant = 'primary' | 'symbol' | 'wordmark'
export type ValoraLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'
export type ValoraLogoTone = 'auto' | 'dark' | 'light' | 'monochrome'

export interface ValoraSymbolProps {
  /** Pixel size preset matching UI context (xs=16, sm=20, md=24, lg=28, xl=40). */
  size?: ValoraLogoSize
  /** Contrast & color mode. Monochrome renders every geometric facet in currentColor. */
  tone?: ValoraLogoTone
  className?: string
  svgRef?: React.Ref<SVGSVGElement>
}

export interface ValoraLogoProps {
  /** 'primary' renders Symbol + Wordmark, 'symbol' renders the mark alone, 'wordmark' renders typography only. */
  variant?: ValoraLogoVariant
  size?: ValoraLogoSize
  tone?: ValoraLogoTone
  className?: string
  wordmarkClassName?: string
  svgRef?: React.Ref<SVGSVGElement>
}

const SYMBOL_PX: Record<ValoraLogoSize, number> = {
  xs: 16,
  sm: 20,
  md: 24,
  lg: 28,
  xl: 40,
}

const LAYOUT_STYLES: Record<ValoraLogoSize, { gap: string; text: string }> = {
  xs: { gap: 'gap-2', text: 'text-xs tracking-[0.26em]' },
  sm: { gap: 'gap-2.5', text: 'text-sm tracking-[0.28em]' },
  md: { gap: 'gap-3', text: 'text-[15px] tracking-[0.28em]' },
  lg: { gap: 'gap-3.5', text: 'text-lg sm:text-xl tracking-[0.32em]' },
  xl: { gap: 'gap-4', text: 'text-2xl tracking-[0.34em]' },
}

const TONE_INK: Record<ValoraLogoTone, { ink: string; accent: string }> = {
  auto: { ink: 'text-foreground', accent: 'text-accent' },
  dark: { ink: 'text-[#f4f5f7]', accent: 'text-[#a4b7ff]' },
  light: { ink: 'text-[#111318]', accent: 'text-[#4460d6]' },
  monochrome: { ink: 'text-current', accent: 'text-current' },
}

/**
 * Architectural geometric emblem for Valora:
 * Dual mitered chevron planes enclose an elevated core prism, symbolizing
 * enduring customer value converging cleanly from relationship data.
 */
export function ValoraSymbol({ size = 'md', tone = 'auto', className, svgRef }: ValoraSymbolProps) {
  const px = SYMBOL_PX[size]
  const palette = TONE_INK[tone]

  return (
    <svg
      ref={svgRef}
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('shrink-0 overflow-visible', palette.ink, className)}
    >
      {/* Left structural ledger blade */}
      <path
        data-logo-part="left-wing"
        d="M2.5 4.2H7.05L11.4 13.6V19.45L2.5 4.2Z"
        fill="currentColor"
      />
      {/* Right forward horizon blade */}
      <path
        data-logo-part="right-wing"
        d="M21.5 4.2H16.95L12.6 13.6V19.45L21.5 4.2Z"
        fill="currentColor"
      />
      {/* Suspended faceted value apex */}
      <path
        data-logo-part="core"
        d="M12 3.1L14.55 6.35L12 9.6L9.45 6.35L12 3.1Z"
        className={cn(tone === 'monochrome' ? 'opacity-85' : palette.accent)}
        fill="currentColor"
      />
    </svg>
  )
}

export function ValoraLogo({
  variant = 'primary',
  size = 'sm',
  tone = 'auto',
  className,
  wordmarkClassName,
  svgRef,
}: ValoraLogoProps) {
  const layout = LAYOUT_STYLES[size]
  const palette = TONE_INK[tone]

  if (variant === 'symbol') {
    return <ValoraSymbol size={size} tone={tone} className={className} svgRef={svgRef} />
  }

  return (
    <span
      className={cn('inline-flex items-center select-none', layout.gap, palette.ink, className)}
    >
      {variant === 'primary' && <ValoraSymbol size={size} tone={tone} svgRef={svgRef} />}
      <span
        className={cn(
          'font-sans font-medium uppercase leading-none',
          layout.text,
          wordmarkClassName,
        )}
      >
        Valora
      </span>
    </span>
  )
}

export default ValoraLogo
