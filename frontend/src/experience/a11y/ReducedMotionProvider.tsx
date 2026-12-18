import { useEffect, type ReactNode } from 'react'
import { LazyMotion, MotionConfig } from 'motion/react'
import { useExperienceStore } from '@/experience/store/useExperienceStore'

const loadMotionFeatures = () => import('./motionFeatures').then((mod) => mod.default)

export interface ReducedMotionProviderProps {
  children: ReactNode
}

export function ReducedMotionProvider({ children }: ReducedMotionProviderProps) {
  const reducedMotion = useExperienceStore((s) => s.reducedMotion)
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

  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>{children}</MotionConfig>
    </LazyMotion>
  )
}

export default ReducedMotionProvider
