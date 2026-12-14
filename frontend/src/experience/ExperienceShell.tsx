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
    pathname === '/profile' ||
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

  useEffect(() => {
    setActiveScene(resolveSceneForPath(pathname))
  }, [pathname, setActiveScene])

  return (
    <>
      {/* Layer 0: Persistent WebGL Canvas */}
      <ExperienceCanvas />

      {/* Layer 1: Routed DOM Content */}
      <div data-experience-layer="content" className="relative min-h-full">
        {children}
      </div>

      {/* Layer 2: Persistent Accessibility & Route Announcements */}
      <RouteAnnouncer />
    </>
  )
}

export default ExperienceShell
