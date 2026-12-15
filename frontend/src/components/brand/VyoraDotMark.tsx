import { useContext, type CSSProperties } from 'react'
import DotGrid, { type DotGridProps } from '@/components/ui/DotGrid'
import { ThemeContext } from '@/context/ThemeContext'
import { cn } from '@/lib/utils'
import vyoraMarkSvg from '@/assets/vyora-mark.svg'

export interface VyoraDotMarkProps {
  /** Square width/height of the masked emblem container in pixels or CSS units. Defaults to 360. */
  size?: number | string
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
 */
export function VyoraDotMark({
  size = 360,
  backgroundColor,
  tone = 'auto',
  dotSize = 4,
  gap = 13,
  proximity = 140,
  strength = 1,
  bounce = 0.6,
  tension = 0.4,
  returnDuration = 0.8,
  shockRadius = 260,
  shockStrength = 4.5,
  swell = 0.8,
  stretch = 0.5,
  glow = 0.6,
  fade = 0,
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

  // Dark surfaces render the #dedede white silhouette mark with #3a3446 -> #ffffff dots;
  // Light surfaces invert cleanly to the #0c0b10 obsidian silhouette mark.
  const surfaceBg = backgroundColor ?? (isLight ? '#0c0b10' : '#dedede')
  const baseColor = dotGridProps?.baseColor ?? (isLight ? '#4a4663' : '#3a3446')
  const activeColor = dotGridProps?.activeColor ?? '#ffffff'

  return (
    <div
      aria-hidden="true"
      className={cn('relative shrink-0 select-none overflow-hidden', className)}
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
        dotSize={dotSize}
        gap={gap}
        baseColor={baseColor}
        activeColor={activeColor}
        proximity={proximity}
        strength={strength}
        bounce={bounce}
        tension={tension}
        returnDuration={returnDuration}
        shockRadius={shockRadius}
        shockStrength={shockStrength}
        swell={swell}
        stretch={stretch}
        glow={glow}
        fade={fade}
        opacity={opacity}
        intro={intro}
        mouseInteraction={mouseInteraction}
        clickShock={clickShock}
        paused={paused}
        {...dotGridProps}
      />
    </div>
  )
}

export default VyoraDotMark
