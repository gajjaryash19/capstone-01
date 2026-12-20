/**
 * Vyora Client Motion & Device Detection Utilities
 *
 * Lightweight detection helpers that execute without dragging
 * GSAP, ScrollTrigger, or Lenis animation runtimes into bundles.
 */

import { readStoredReducedMotionPreference } from '@/experience/a11y/reducedMotionUtils'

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
 * Returns true when wheel smoothing should run (non-phone viewport with a fine pointer
 * such as a mouse or trackpad), including touchscreen laptops while touch stays native.
 */
export function canUseSmoothWheelScroll(): boolean {
  if (typeof window === 'undefined') return false
  if (window.matchMedia('(max-width: 768px)').matches) return false
  if (window.matchMedia('(any-pointer: fine)').matches) return true
  return !isTouchOrMobileDevice()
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

  const stored = readStoredReducedMotionPreference()
  if (stored === 'reduce') return true
  if (stored === 'no-preference') return false

  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
