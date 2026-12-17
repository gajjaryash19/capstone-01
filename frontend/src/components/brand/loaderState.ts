import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'

export const LOADER_SESSION_KEY = 'vyora_has_loaded_session'

if (typeof window !== 'undefined') {
  try {
    const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    if (navEntries.length > 0 && navEntries[0].type === 'reload') {
      sessionStorage.removeItem(LOADER_SESSION_KEY)
    }
  } catch {
    // Ignore restricted navigation timing access
  }

  window.addEventListener('beforeunload', () => {
    try {
      sessionStorage.removeItem(LOADER_SESSION_KEY)
    } catch {
      // Ignore storage failures
    }
  })
}

export function markSpaNavigated(): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(LOADER_SESSION_KEY, '1')
  } catch {
    // Ignore storage failures
  }
}

export function shouldRenderInitialLoader(force = false): boolean {
  if (force) return true
  if (typeof window === 'undefined') return false
  if (prefersReducedMotion()) return false
  // Bypass full-viewport loader occlusion on touch/mobile screens to preserve mobile LCP
  if (isTouchOrMobileDevice() || window.innerWidth < 768) return false

  try {
    return !sessionStorage.getItem(LOADER_SESSION_KEY)
  } catch {
    return true
  }
}
