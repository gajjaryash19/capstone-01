import { createContext, useContext } from 'react'
import type { NavigateOptions, To } from 'react-router-dom'
import type { ActiveScene } from './store/useExperienceStore'

export const SCENE_STATUS: Record<ActiveScene, string> = {
  landing: 'Returning to overview',
  auth: 'Opening authentication',
  ambient: 'Entering workspace',
  '404': 'Resolving route',
}

export function resolveSceneForPath(pathname: string): ActiveScene {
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

export interface SceneTransitionContextValue {
  smoothNavigate: (to: To, options?: NavigateOptions) => void
}

export const SceneTransitionContext = createContext<SceneTransitionContextValue | null>(null)

/**
 * Returns a navigation helper that glides through the continuous scene veil
 * when transitioning between top-level product surfaces.
 */
export function useSmoothNavigate() {
  return useContext(SceneTransitionContext)
}
