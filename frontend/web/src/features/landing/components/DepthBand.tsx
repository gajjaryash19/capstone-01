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
  children: ReactNode
}

/**
 * Full-bleed architectural section band with cohesive exit depth-recede physics.
 * While reading, the section rests completely solid and flush edge-to-edge. Once its
 * bottom passes the viewport edge, it gently scales back and dims underneath a subtle
 * scrim as the next crisp square-edged band glides smoothly over it.
 */
export function DepthBand({
  id,
  ariaLabel,
  zClass,
  surfaceClass,
  className,
  recedeOnExit = true,
  children,
}: DepthBandProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const shouldReduceMotion = Boolean(useReducedMotion())
  const activeRecede = recedeOnExit && !shouldReduceMotion

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['end end', 'end start'],
  })

  const scale = useTransform(scrollYProgress, [0, 1], [1, activeRecede ? 0.96 : 1])
  const y = useTransform(scrollYProgress, [0, 1], ['0%', activeRecede ? '10%' : '0%'])
  const scrimOpacity = useTransform(scrollYProgress, [0, 1], [0, activeRecede ? 1 : 0])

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
        style={activeRecede ? { scale, y, transformOrigin: 'center bottom' } : undefined}
        className={cn(
          'relative w-full text-foreground py-24 sm:py-32 lg:py-40 will-change-transform',
          surfaceClass,
          className,
        )}
      >
        {children}

        {activeRecede && (
          <m.div
            aria-hidden="true"
            style={{ opacity: scrimOpacity }}
            className="pointer-events-none absolute inset-0 z-20 bg-black/14 dark:bg-black/42 will-change-opacity"
          />
        )}
      </m.div>
    </section>
  )
}
