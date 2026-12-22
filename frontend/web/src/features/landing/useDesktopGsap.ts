import { useEffect, useState } from 'react'

// Mobile uses native scrolling and skips the desktop reveal choreography.
export function useDesktopGsap() {
  const [motion, setMotion] = useState<typeof import('@/lib/motion/gsap')>()

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)')
    let disposed = false
    const load = () => {
      if (!desktop.matches) return
      void import('@/lib/motion/gsap').then((module) => {
        if (!disposed) setMotion(module)
      })
    }
    load()
    desktop.addEventListener('change', load)
    return () => {
      disposed = true
      desktop.removeEventListener('change', load)
    }
  }, [])

  return motion?.gsap
}
