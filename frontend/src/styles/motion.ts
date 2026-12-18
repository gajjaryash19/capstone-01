/**
 * Vyora Motion Design System
 *
 * Centralized motion tokens: 3 core easing curves and 5 core timing tiers.
 * Follows an editorial, restrained motion language: snappy in the workspace,
 * calm and deliberate in storytelling views.
 */

/** Unified easing vocabulary (3 core curves) */
export const EASINGS = {
  /** Snappy ease-out for entrances, popovers, and interactive UI feedback */
  out: [0.23, 1, 0.32, 1] as const,
  /** Symmetrical ease-in-out for on-screen shifts and state morphs */
  inOut: [0.77, 0, 0.175, 1] as const,
  /** Weighted curve for drawers, sidebars, and sheets */
  drawer: [0.32, 0.72, 0, 1] as const,
} as const

/** Standardized 5-step duration scale (in seconds) */
export const DURATION = {
  /** 120ms - Instant press feedback, micro-toggles */
  micro: 0.12,
  /** 180ms - Tooltips, dropdowns, route swaps */
  fast: 0.18,
  /** 240ms - Standard UI transitions & inline expansions */
  normal: 0.24,
  /** 360ms - Modals, drawers, sidebar glides */
  drawer: 0.36,
  /** 600ms - Section reveals & chart transitions */
  reveal: 0.6,
  /** Chart animation baseline duration */
  chart: 0.6,
} as const

const DURATION_MS = {
  chart: 600,
} as const

/** Restrained chart animation configuration respecting prefers-reduced-motion */
export function getChartAnimationProps(shouldReduceMotion: boolean | null | undefined = false) {
  const isReduced = Boolean(shouldReduceMotion)
  return {
    isAnimationActive: !isReduced,
    animationDuration: isReduced ? 0 : Math.round(DURATION_MS.chart * 0.85),
    animationEasing: 'ease-out' as const,
  }
}
