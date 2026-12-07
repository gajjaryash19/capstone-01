import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import { DURATION, EASINGS } from '@/styles/motion'

export interface AnimatedMetricValueProps {
  /** Authoritative backend metric value; null/undefined passes straight through without fabrication. */
  value: number | null | undefined
  /** Formatter receiving the authoritative or interpolated value. */
  formatter: (value: number | null | undefined) => string
  /** Optional className applied to rendered readout span. */
  className?: string
  /** Optional override for transition duration in seconds (default 0.48s). */
  duration?: number
}

/**
 * Smoothly settles real numeric metrics across data loads or filter changes
 * while always ending on the exact backend value and bypassing animation
 * when prefers-reduced-motion is enabled.
 */
export function AnimatedMetricValue({
  value,
  formatter,
  className,
  duration = DURATION.chart * 0.8,
}: AnimatedMetricValueProps) {
  const shouldReduceMotion = useReducedMotion()
  const isValid = typeof value === 'number' && Number.isFinite(value)
  const [displayValue, setDisplayValue] = useState<number | null>(() => (isValid ? value : null))
  const settledValueRef = useRef<number | null>(isValid ? value : null)

  useEffect(() => {
    if (!isValid || shouldReduceMotion) {
      settledValueRef.current = isValid ? value : null
      return
    }

    if (settledValueRef.current === value) {
      return
    }

    const fromValue = settledValueRef.current ?? value * 0.86
    const controls = animate(fromValue, value, {
      duration,
      ease: EASINGS.out,
      onUpdate: (latest) => {
        setDisplayValue(latest)
      },
      onComplete: () => {
        settledValueRef.current = value
        setDisplayValue(value)
      },
    })

    return () => {
      controls.stop()
      settledValueRef.current = value
    }
  }, [value, isValid, shouldReduceMotion, duration])

  const resolvedValue = !isValid || shouldReduceMotion ? value : (displayValue ?? value)

  return <span className={className}>{formatter(resolvedValue)}</span>
}
