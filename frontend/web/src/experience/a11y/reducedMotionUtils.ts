export type ReducedMotionPreference = 'system' | 'reduce' | 'no-preference'

export const REDUCED_MOTION_STORAGE_KEY = 'vyora_reduced_motion'
const LEGACY_REDUCED_MOTION_STORAGE_KEY = 'valora_reduced_motion'

export function readStoredReducedMotionPreference(): ReducedMotionPreference {
  if (typeof window === 'undefined') return 'system'
  try {
    const storedValues = [
      localStorage.getItem(REDUCED_MOTION_STORAGE_KEY),
      localStorage.getItem(LEGACY_REDUCED_MOTION_STORAGE_KEY),
    ]
    for (const raw of storedValues) {
      if (raw === 'reduce' || raw === 'no-preference' || raw === 'system') {
        return raw
      }
    }
  } catch {
    // Ignore storage access errors in private contexts
  }
  return 'system'
}

export function getSystemReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function resolveReducedMotion(
  preference: ReducedMotionPreference,
  systemPrefers: boolean,
): boolean {
  if (preference === 'reduce') return true
  if (preference === 'no-preference') return false
  return systemPrefers
}
