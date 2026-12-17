import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/lib/motion/device'
import { DURATION } from '@/styles/motion'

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

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3

/**
 * Smoothly settles real numeric metrics via direct DOM text updates inside rAF
 * (zero per-frame React state re-renders) while ending cleanly on the exact backend value.
 */
export function AnimatedMetricValue({
  value,
  formatter,
  className,
  duration = DURATION.chart * 0.8,
}: AnimatedMetricValueProps) {
  const isValid = typeof value === 'number' && Number.isFinite(value)
  const initialFormatted = formatter(value)
  const spanRef = useRef<HTMLSpanElement>(null)
  const settledValueRef = useRef<number | null>(isValid ? value : null)
  const formatterRef = useRef(formatter)

  useEffect(() => {
    formatterRef.current = formatter
  }, [formatter])

  useEffect(() => {
    const el = spanRef.current
    const shouldReduceMotion = prefersReducedMotion()

    if (!isValid || shouldReduceMotion || duration <= 0) {
      settledValueRef.current = isValid ? value : null
      if (el) el.textContent = formatterRef.current(value)
      return
    }

    if (settledValueRef.current === value) {
      if (el) el.textContent = formatterRef.current(value)
      return
    }

    const fromValue = settledValueRef.current ?? value * 0.86
    const delta = value - fromValue
    const durationMs = Math.max(16, duration * 1000)
    const startTime = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const elapsed = now - startTime
      const t = Math.min(1, Math.max(0, elapsed / durationMs))
      const eased = easeOutCubic(t)
      const current = t >= 1 ? value : fromValue + delta * eased

      if (el) {
        el.textContent = formatterRef.current(current)
      }

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        settledValueRef.current = value
      }
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      settledValueRef.current = value
    }
  }, [value, isValid, duration])

  return (
    <span ref={spanRef} className={className}>
      {initialFormatted}
    </span>
  )
}
