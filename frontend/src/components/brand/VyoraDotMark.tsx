import { useContext, type CSSProperties } from 'react'
import DotGrid, { type DotGridProps } from '@/components/ui/DotGrid'
import { ThemeContext } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'
import vyoraMarkSvg from '@/assets/vyora-mark.svg'

export interface VyoraDotMarkProps {
  /** Square width/height of the masked emblem container in pixels or CSS units. Defaults to 360. */
  size?: number | string
  /** HTML element tag for the masked container ('div' for block containers, 'span' inside inline elements). */
  as?: 'div' | 'span'
  /** Optional explicit background fill inside the masked silhouette. */
  backgroundColor?: string
  /** Override theme detection when embedded on a fixed dark/light stage. */
  tone?: 'auto' | 'dark' | 'light'
  dotSize?: number
  gap?: number
  proximity?: number
  strength?: number
  bounce?: number
  tension?: number
  returnDuration?: number
  shockRadius?: number
  shockStrength?: number
  swell?: number
  stretch?: number
  glow?: number
  fade?: number
  opacity?: number
  intro?: boolean
  mouseInteraction?: boolean
  clickShock?: boolean
  paused?: boolean
  dotGridProps?: Partial<DotGridProps>
  className?: string
  style?: CSSProperties
}

/**
 * Interactive DotGrid emblem clipped through the geometric Vyora V silhouette mask.
 * Automatically scales dot density and interaction radii for compact icon sizes.
 */
export function VyoraDotMark({
  size = 360,
  as = 'div',
  backgroundColor,
  tone = 'auto',
  dotSize,
  gap,
  proximity,
  strength = 1,
  bounce = 0.6,
  tension = 0.4,
  returnDuration = 0.8,
  shockRadius,
  shockStrength = 4.5,
  swell = 0.8,
  stretch,
  glow = 0.6,
  fade = 0.3,
  opacity = 1,
  intro = true,
  mouseInteraction = true,
  clickShock = true,
  paused = false,
  dotGridProps,
  className,
  style,
}: VyoraDotMarkProps) {
  const themeContext = useContext(ThemeContext)
  const resolvedTheme = themeContext?.resolvedTheme ?? 'dark'
  const isLight = tone === 'light' || (tone === 'auto' && resolvedTheme === 'light')

  // Dark surfaces render the #ffffff silhouette with #3350c4 -> #000000 dots;
  // Light surfaces invert cleanly to the #0d0d0d silhouette with #a4b7ff -> #3350c4 dots.
  const surfaceBg = backgroundColor ?? (isLight ? '#0d0d0d' : '#ffffff')
  const baseColor = dotGridProps?.baseColor ?? (isLight ? '#a4b7ff' : '#3350c4')
  const activeColor = dotGridProps?.activeColor ?? (isLight ? '#3350c4' : '#000000')

  const numericSize = typeof size === 'number' ? size : undefined
  const isCompact = numericSize !== undefined && numericSize <= 48

  const resolvedDotSize =
    dotSize ?? (isCompact ? Math.max(1.2, Number((numericSize * 0.056).toFixed(2))) : 4)
  const resolvedGap =
    gap ?? (isCompact ? Math.max(1.6, Number((numericSize * 0.088).toFixed(2))) : 13)
  const resolvedProximity =
    proximity ?? (isCompact ? Math.max(48, Math.round(numericSize * 2.4)) : 140)
  const resolvedShockRadius =
    shockRadius ?? (isCompact ? Math.max(88, Math.round(numericSize * 4)) : 260)
  const resolvedStretch = stretch ?? (isCompact ? 0.25 : 0.5)
  const resolvedDpr = dotGridProps?.dpr ?? (isCompact ? 2 : undefined)

  const Tag = as

  return (
    <Tag
      aria-hidden="true"
      className={cn(
        'relative shrink-0 select-none overflow-hidden',
        as === 'span' && 'inline-block',
        className,
      )}
      style={{
        width: size,
        aspectRatio: '1 / 1',
        background: surfaceBg,
        WebkitMaskImage: `url("${vyoraMarkSvg}")`,
        maskImage: `url("${vyoraMarkSvg}")`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
        ...style,
      }}
    >
      <DotGrid
        shape="circle"
        dotSize={resolvedDotSize}
        gap={resolvedGap}
        baseColor={baseColor}
        activeColor={activeColor}
        proximity={resolvedProximity}
        strength={strength}
        bounce={bounce}
        tension={tension}
        returnDuration={returnDuration}
        shockRadius={resolvedShockRadius}
        shockStrength={shockStrength}
        swell={swell}
        stretch={resolvedStretch}
        glow={glow}
        fade={fade}
        opacity={opacity}
        intro={intro}
        mouseInteraction={mouseInteraction}
        clickShock={clickShock}
        paused={paused}
        dpr={resolvedDpr}
        {...dotGridProps}
      />
    </Tag>
  )
}

export default VyoraDotMark
