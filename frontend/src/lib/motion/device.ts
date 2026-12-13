/**
 * Valora Client Motion & Device Detection Utilities
 *
 * Lightweight detection helpers that execute without dragging
 * GSAP, ScrollTrigger, or Lenis animation runtimes into bundles.
 */

const REDUCED_MOTION_STORAGE_KEY = 'vyora_reduced_motion'
const LEGACY_REDUCED_MOTION_STORAGE_KEY = 'valora_reduced_motion'

/**
 * Check if the current user agent is on a mobile/tablet screen or touch device.
 */
export function isTouchOrMobileDevice(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(max-width: 768px)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  )
}

/**
 * Check if user prefers reduced motion (honors persisted user preference or OS setting).
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false

  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-reduced-motion')
    if (attr === 'true') return true
    if (attr === 'false') return false
  }

  try {
    const stored =
      localStorage.getItem(REDUCED_MOTION_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_REDUCED_MOTION_STORAGE_KEY)
    if (stored === 'reduce') return true
    if (stored === 'no-preference') return false
  } catch {
    // Ignore storage read blocks
  }

  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
