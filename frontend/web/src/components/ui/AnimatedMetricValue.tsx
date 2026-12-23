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
  /** Optional override for transition duration in seconds (default 0.65s on first view, 0.48s on update). */
  duration?: number
  /** Count up from zero once when the metric first scrolls into view (default true). */
  countUpOnMount?: boolean
}

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3

/**
 * Smoothly counts up real numeric metrics via direct DOM text updates inside rAF
 * (zero per-frame React state re-renders) while ending cleanly on the exact backend value.
 */
export function AnimatedMetricValue({
  value,
  formatter,
  className,
  duration = DURATION.chart * 1.1,
  countUpOnMount = true,
}: AnimatedMetricValueProps) {
  const isValid = typeof value === 'number' && Number.isFinite(value)
  const initialFormatted = formatter(value)
  const spanRef = useRef<HTMLSpanElement>(null)
  const settledValueRef = useRef<number | null>(null)
  const hasCountedInRef = useRef(false)
  const formatterRef = useRef(formatter)

  useEffect(() => {
    formatterRef.current = formatter
  }, [formatter])

  useEffect(() => {
    const el = spanRef.current
    const shouldReduceMotion = prefersReducedMotion()

    if (!isValid || shouldReduceMotion || duration <= 0) {
      settledValueRef.current = isValid ? value : null
      hasCountedInRef.current = isValid
      if (el) el.textContent = formatterRef.current(value)
      return
    }

    let rafId = 0
    let observer: IntersectionObserver | null = null

    const animate = (fromValue: number, toValue: number, durationSeconds: number) => {
      const delta = toValue - fromValue
      const durationMs = Math.max(16, durationSeconds * 1000)
      let startTime: number | null = null

      const tick = (now: number) => {
        if (startTime === null) startTime = now
        const elapsed = now - startTime
        const t = Math.min(1, Math.max(0, elapsed / durationMs))
        const eased = easeOutCubic(t)
        const current = t >= 1 ? toValue : fromValue + delta * eased

        if (el) {
          el.textContent = formatterRef.current(current)
        }

        if (t < 1) {
          rafId = window.requestAnimationFrame(tick)
        } else {
          settledValueRef.current = toValue
          hasCountedInRef.current = true
        }
      }

      if (el) {
        el.textContent = formatterRef.current(fromValue)
      }
      rafId = window.requestAnimationFrame(tick)
    }

    if (!hasCountedInRef.current) {
      if (!countUpOnMount || value === 0 || !el || typeof IntersectionObserver === 'undefined') {
        settledValueRef.current = value
        hasCountedInRef.current = true
        if (el) el.textContent = formatterRef.current(value)
        return
      }

      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return
          observer?.disconnect()
          observer = null
          hasCountedInRef.current = true
          animate(0, value, duration)
        },
        { threshold: 0.2 },
      )
      observer.observe(el)
    } else if (settledValueRef.current !== value) {
      const fromValue = settledValueRef.current ?? 0
      animate(fromValue, value, Math.min(duration, DURATION.chart * 0.8))
    } else if (el) {
      el.textContent = formatterRef.current(value)
    }

    return () => {
      observer?.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
      if (hasCountedInRef.current) {
        settledValueRef.current = value
      }
    }
  }, [value, isValid, duration, countUpOnMount])

  return (
    <span ref={spanRef} className={className}>
      {initialFormatted}
    </span>
  )
}
