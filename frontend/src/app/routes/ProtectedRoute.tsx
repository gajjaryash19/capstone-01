/**
 * Vyora Protected Route & Auth Callback Components
 *
 * Ensures unauthenticated requests to the `/app` workspace are smoothly transitioned to `/login`
 * through SceneTransitionCurtain without snappy un-animated preloader flashes.
 */

import { useEffect, useRef, useState } from 'react'
import { useLocation, Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { useSmoothNavigate } from '@/experience/SceneTransitionContext'
import { SceneCurtainHold, SceneRedirect } from '@/experience/SceneRedirect'

const AUTH_PUBLIC_PATHS = new Set(['/login', '/signup', '/forgot-password', '/auth/callback'])

function resolvePostAuthDestination(
  state: { from?: { pathname: string; search?: string; hash?: string } } | null,
): string {
  const from = state?.from
  if (!from || !from.pathname || AUTH_PUBLIC_PATHS.has(from.pathname)) {
    return '/app'
  }
  return `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
}

export function ProtectedRoute() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <SceneCurtainHold message="Authenticating session…" />
  }

  if (!user) {
    return (
      <SceneRedirect
        to="/login"
        state={{ from: location }}
        replace
        statusText="Opening authentication"
      />
    )
  }

  return <Outlet />
}

export function PublicAuthRoute({ children }: { children?: React.ReactNode }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const sceneTransition = useSmoothNavigate()
  const [wasAlreadySignedIn] = useState(() => Boolean(user && !isLoading))
  const triggeredInPlaceRef = useRef(false)

  const state = location.state as {
    from?: { pathname: string; search?: string; hash?: string }
  } | null
  const destination = resolvePostAuthDestination(state)

  // If the user completes login/signup while viewing /login or /signup, keep children visible
  // beneath the sliding curtain so the viewport never blanks out mid-wipe.
  useEffect(() => {
    if (isLoading || !user || wasAlreadySignedIn || triggeredInPlaceRef.current) return
    triggeredInPlaceRef.current = true
    sceneTransition?.smoothNavigate(destination, { replace: true })
  }, [destination, isLoading, sceneTransition, user, wasAlreadySignedIn])

  if (isLoading) {
    return <SceneCurtainHold message="Resolving session…" />
  }

  if (user && wasAlreadySignedIn) {
    return <SceneRedirect to={destination} replace statusText="Entering workspace" />
  }

  return <>{children ?? <Outlet />}</>
}

export function AuthCallbackRoute() {
  const { user, isLoading, authEvent } = useAuth()

  if (isLoading) {
    return <SceneCurtainHold message="Completing authentication…" />
  }

  if (authEvent === 'PASSWORD_RECOVERY') {
    return <SceneRedirect to="/reset-password" replace statusText="Opening password recovery" />
  }

  if (user) {
    return <SceneRedirect to="/app" replace statusText="Entering workspace" />
  }

  return <SceneRedirect to="/login" replace statusText="Opening authentication" />
}
