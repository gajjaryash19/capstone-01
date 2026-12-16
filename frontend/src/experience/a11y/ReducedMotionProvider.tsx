import { useEffect, useCallback, useMemo, type ReactNode } from 'react'
import { LazyMotion, MotionConfig } from 'motion/react'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { ReducedMotionContext } from './ReducedMotionContext'
import type { ReducedMotionPreference } from './reducedMotionUtils'

const loadMotionFeatures = () => import('./motionFeatures').then((mod) => mod.default)

export interface ReducedMotionProviderProps {
  children: ReactNode
}

export function ReducedMotionProvider({ children }: ReducedMotionProviderProps) {
  const preference = useExperienceStore((s) => s.reducedMotionPreference)
  const reducedMotion = useExperienceStore((s) => s.reducedMotion)
  const systemReducedMotion = useExperienceStore((s) => s.systemReducedMotion)
  const setReducedMotionPreference = useExperienceStore((s) => s.setReducedMotionPreference)
  const setSystemReducedMotion = useExperienceStore((s) => s.setSystemReducedMotion)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    setSystemReducedMotion(mediaQuery.matches)

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemReducedMotion(event.matches)
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [setSystemReducedMotion])

  useEffect(() => {
    if (typeof document === 'undefined') return
    document.documentElement.setAttribute('data-reduced-motion', reducedMotion ? 'true' : 'false')
  }, [reducedMotion])

  const setPreference = useCallback(
    (next: ReducedMotionPreference) => {
      setReducedMotionPreference(next)
    },
    [setReducedMotionPreference],
  )

  const toggleReducedMotion = useCallback(() => {
    setReducedMotionPreference(reducedMotion ? 'no-preference' : 'reduce')
  }, [reducedMotion, setReducedMotionPreference])

  const contextValue = useMemo(
    () => ({
      preference,
      reducedMotion,
      systemReducedMotion,
      setPreference,
      toggleReducedMotion,
    }),
    [preference, reducedMotion, systemReducedMotion, setPreference, toggleReducedMotion],
  )

  return (
    <ReducedMotionContext.Provider value={contextValue}>
      <LazyMotion features={loadMotionFeatures}>
        <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>{children}</MotionConfig>
      </LazyMotion>
    </ReducedMotionContext.Provider>
  )
}

export default ReducedMotionProvider
