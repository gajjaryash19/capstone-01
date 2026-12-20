import { createContext, useContext } from 'react'
import type { NavigateOptions, To } from 'react-router-dom'
import type { ActiveScene } from './store/useExperienceStore'

export const SCENE_STATUS: Record<ActiveScene, string> = {
  landing: 'Returning to overview',
  auth: 'Opening authentication',
  ambient: 'Entering workspace',
  legal: 'Opening document',
  '404': 'Resolving route',
}

export function resolveSceneForPath(pathname: string): ActiveScene {
  if (pathname === '/' || pathname === '') {
    return 'landing'
  }
  if (pathname === '/privacy' || pathname === '/terms') {
    return 'legal'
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

export interface SceneNavigateOptions extends NavigateOptions {
  /** Async hook executed while the veil completely covers the viewport, before navigating. */
  beforeNavigate?: () => Promise<void> | void
  /** Force the curtain veil even if source and destination share the same scene. */
  forceCurtain?: boolean
}

export interface SceneTransitionContextValue {
  smoothNavigate: (to: To, options?: SceneNavigateOptions) => void
  acquireHold: (key: string, statusText?: string) => void
  releaseHold: (key: string) => void
}

export const SceneTransitionContext = createContext<SceneTransitionContextValue | null>(null)

/**
 * Returns navigation and curtain-hold controls that glide through the continuous
 * scene veil across every route transition, auth redirect, and async guard.
 */
export function useSmoothNavigate() {
  return useContext(SceneTransitionContext)
}
