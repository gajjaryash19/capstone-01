/**
 * Vyora Motion Design System
 *
 * Centralized motion tokens, easing curves, transition durations, and animation standards.
 * Follows an editorial, restrained motion language: fluid, calm, responsive, and precise.
 */

import type { Variants } from 'motion/react'

/** Standard cubic-bezier & GSAP easing vocabulary across Cinema and Instrument modes */
export const EASINGS = {
  /** Instrument mode: fast, natural decelerating curve for entrances and micro-interactions */
  out: [0.16, 1, 0.3, 1] as const,
  /** Symmetrical curve for state switches and size morphing */
  inOut: [0.65, 0, 0.35, 1] as const,
  /** Weighted, continuous deceleration curve for drawer open/close glides */
  drawer: [0.22, 1, 0.36, 1] as const,
  /** Precise, crisp curve for exits and dismissals */
  sharp: [0.4, 0, 0.2, 1] as const,
  /** Cinema mode: expressive aperture / story reveal curves */
  cinemaOut: [0.19, 1, 0.22, 1] as const,
  cinemaInOut: [0.76, 0, 0.24, 1] as const,
  /** GSAP-equivalent easing strings */
  gsap: {
    out: 'power2.out',
    editorial: 'power3.out',
    reveal: 'power4.out',
    inOut: 'power2.inOut',
    sharp: 'power3.in',
    cinemaOut: 'expo.out',
    cinemaInOut: 'power4.inOut',
    aperture: 'power4.inOut',
    scrub: 'none',
  },
} as const

/** Durations in seconds for Motion & GSAP */
export const DURATION = {
  /** 120ms - Instant button presses, icon state flips */
  micro: 0.12,
  /** 180ms - Fast micro-interactions, tooltips, check toggles */
  fast: 0.18,
  /** 220ms - Instrument mode route swaps and standard UI transitions */
  normal: 0.22,
  /** 320ms - Modal openings, drawer slide-overs, theme reveals */
  moderate: 0.32,
  /** 440ms - Fluid weighted drawer open and collapse motion */
  drawer: 0.44,
  /** 600ms - Section reveals, major entrances */
  reveal: 0.6,
  /** 720ms - Preloader aperture expansion */
  aperture: 0.72,
  /** 750ms - Cinematic / hero scroll reveals */
  revealSlow: 0.75,
  /** 900ms - Cinema mode full transitions */
  cinema: 0.9,
  /** 1200ms - Extended scroll-linked / scene transitions */
  cinemaSlow: 1.2,
  /** 600ms - Data visualization and chart series morphs */
  chart: 0.6,
} as const

/** Durations in milliseconds for CSS / Web Animations API */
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
