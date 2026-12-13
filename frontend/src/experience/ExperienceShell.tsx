import { useEffect, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ExperienceCanvas } from './canvas/ExperienceCanvas'
import { RouteAnnouncer } from './a11y/RouteAnnouncer'
import { useExperienceStore, type ActiveScene } from './store/useExperienceStore'

function resolveSceneForPath(pathname: string): ActiveScene {
  if (pathname === '/' || pathname === '') {
    return 'landing'
  }
  if (
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password' ||
    pathname === '/auth/callback'
  ) {
    return 'auth'
  }
  if (pathname === '/app/galaxy') {
    return 'galaxy'
  }
  if (
    pathname === '/app' ||
    pathname.startsWith('/app/') ||
    pathname === '/overview' ||
    pathname === '/customers' ||
    pathname.startsWith('/customers/') ||
    pathname === '/evaluation' ||
    pathname === '/segments' ||
    pathname === '/predictions' ||
    pathname === '/insights' ||
    pathname === '/upload' ||
    pathname === '/settings'
  ) {
    return 'ambient'
  }
  return '404'
}

export interface ExperienceShellProps {
  children: ReactNode
}

export function ExperienceShell({ children }: ExperienceShellProps) {
  const { pathname } = useLocation()
  const setActiveScene = useExperienceStore((s) => s.setActiveScene)
  const setPointer = useExperienceStore((s) => s.setPointer)
  const activeScene = useExperienceStore((s) => s.activeScene)
  const qualityTier = useExperienceStore((s) => s.qualityTier)

  useEffect(() => {
    setActiveScene(resolveSceneForPath(pathname))
  }, [pathname, setActiveScene])

  useEffect(() => {
    if (qualityTier === 'C' || (activeScene !== 'landing' && activeScene !== 'galaxy')) {
      return
    }

    let rafId: number | null = null
    let latestX = 0
    let latestY = 0

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      latestX = (event.clientX / window.innerWidth) * 2 - 1
      latestY = -(event.clientY / window.innerHeight) * 2 + 1
      if (rafId === null) {
        rafId = requestAnimationFrame(() => {
          rafId = null
          setPointer(latestX, latestY)
        })
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [activeScene, qualityTier, setPointer])

  return (
    <>
      {/* Layer 0: Persistent WebGL Canvas */}
      <ExperienceCanvas />

      {/* Layer 1: Routed DOM Content */}
      <div data-experience-layer="content" className="relative min-h-full">
        {children}
      </div>

      {/* Layer 2: Transition Veils Mount Point */}
      <div
        data-experience-layer="veils"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40"
      />

      {/* Layer 3: Persistent Accessibility & Route Announcements */}
      <RouteAnnouncer />
    </>
  )
}

export default ExperienceShell
