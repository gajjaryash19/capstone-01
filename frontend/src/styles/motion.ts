/**
 * Vyora Motion Design System
 *
 * Centralized motion tokens: 3 core easing curves and 5 core timing tiers.
 * Follows an editorial, restrained motion language: snappy in the workspace,
 * calm and deliberate in storytelling views.
 */

import type { Variants } from 'motion/react'

/** Unified easing vocabulary (3 core CSS/Motion curves + GSAP counterparts) */
export const EASINGS = {
  /** Snappy ease-out for entrances, popovers, and interactive UI feedback */
  out: [0.23, 1, 0.32, 1] as const,
  /** Symmetrical ease-in-out for on-screen shifts and state morphs */
  inOut: [0.77, 0, 0.175, 1] as const,
  /** Weighted iOS-like curve for drawers, sidebars, and sheets */
  drawer: [0.32, 0.72, 0, 1] as const,
  /** Semantic aliases keeping existing consumers uniform */
  sharp: [0.23, 1, 0.32, 1] as const,
  cinemaOut: [0.23, 1, 0.32, 1] as const,
  cinemaInOut: [0.77, 0, 0.175, 1] as const,
  /** GSAP-equivalent easing strings */
  gsap: {
    out: 'power3.out',
    editorial: 'power3.out',
    reveal: 'power4.out',
    inOut: 'power3.inOut',
    sharp: 'power3.out',
    cinemaOut: 'expo.out',
    cinemaInOut: 'power4.inOut',
    aperture: 'power4.inOut',
    scrub: 'none',
  },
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
  /** Semantic aliases mapped strictly to the 5 core steps */
  moderate: 0.24,
  aperture: 0.6,
  revealSlow: 0.6,
  cinema: 0.6,
  cinemaSlow: 0.6,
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

/**
 * Generates coordinated parent container variants for staggered children.
 */
export function getStaggerContainer(
  shouldReduceMotion: boolean | null | undefined = false,
  staggerDelay = 0.04,
): Variants {
  const isReduced = Boolean(shouldReduceMotion)
  return {
    hidden: {
      opacity: 0,
    },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: isReduced ? 0 : staggerDelay,
        delayChildren: isReduced ? 0 : 0.02,
      },
    },
  }
}

/**
 * Generates coordinated child item variants.
 */
export function getItemVariants(shouldReduceMotion: boolean | null | undefined = false): Variants {
  const isReduced = Boolean(shouldReduceMotion)
  return {
    hidden: {
      opacity: 0,
      y: isReduced ? 0 : 6,
    },
    show: {
      opacity: 1,
      y: 0,
      transition: {
        duration: isReduced ? 0.01 : DURATION.fast,
        ease: EASINGS.out,
      },
    },
  }
}
