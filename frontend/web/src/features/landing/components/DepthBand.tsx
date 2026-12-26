import { useRef, type ReactNode } from 'react'
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { cn } from '@/lib/utils'

interface DepthBandProps {
  id: string
  ariaLabel: string
  zClass: string
  surfaceClass: string
  className?: string
  recedeOnExit?: boolean
  mode?: 'recede' | 'folio' | 'gallery'
  children: ReactNode
}

/**
 * Full-bleed architectural section band with varied editorial transition pacing:
 * - `recede`: gentle depth scale-back + dim scrim (showcase plinth / dramatic transitions)
 * - `folio`: crisp flat sheet parallax cut without scale distortion (ledgers)
 * - `gallery`: completely steady frame with zero exit transform (sticky narrative spines)
 */
export function DepthBand({
  id,
  ariaLabel,
  zClass,
  surfaceClass,
  className,
  recedeOnExit = true,
  mode = 'recede',
  children,
}: DepthBandProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const shouldReduceMotion = Boolean(useReducedMotion())
  const effectiveMode = !recedeOnExit || shouldReduceMotion ? 'gallery' : mode
  const activeMotion = effectiveMode !== 'gallery'

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['end end', 'end start'],
  })

  const scale = useTransform(scrollYProgress, [0, 1], [1, effectiveMode === 'recede' ? 0.96 : 1])
  const y = useTransform(
    scrollYProgress,
    [0, 1],
    ['0%', effectiveMode === 'recede' ? '10%' : effectiveMode === 'folio' ? '4%' : '0%'],
  )
  const scrimOpacity = useTransform(
    scrollYProgress,
    [0, 1],
    [0, effectiveMode === 'recede' ? 1 : effectiveMode === 'folio' ? 0.55 : 0],
  )

  return (
    <section
      id={id}
      ref={sectionRef}
      aria-label={ariaLabel}
      className={cn(
        'relative scroll-mt-16 border-t border-border bg-background overflow-x-clip',
        zClass,
      )}
    >
      <m.div
        style={activeMotion ? { scale, y, transformOrigin: 'center bottom' } : undefined}
        className={cn(
          'relative w-full text-foreground py-24 sm:py-32 lg:py-40',
          activeMotion && 'will-change-transform',
          surfaceClass,
          className,
        )}
      >
        {children}

        {activeMotion && (
          <m.div
            aria-hidden="true"
            style={{ opacity: scrimOpacity }}
            className="pointer-events-none absolute inset-0 z-20 bg-black/14 dark:bg-black/38 will-change-opacity"
          />
        )}
      </m.div>
    </section>
  )
}
