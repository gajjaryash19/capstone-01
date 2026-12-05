/**
 * Valora Protected Route & Auth Callback Components
 *
 * Ensures unauthenticated requests to the `/app` workspace are cleanly redirected to `/login`
 * with location state preserved for post-login return.
 * Shows branded loading state while session restoration is in-flight.
 */

import { Navigate, useLocation, Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { LoadingState } from '@/components/feedback/LoadingState'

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
    return <LoadingState message="Authenticating session..." fullPage branded />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <Outlet />
}

export function PublicAuthRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <LoadingState message="Resolving session..." fullPage branded />
  }

  if (user) {
    const state = location.state as {
      from?: { pathname: string; search?: string; hash?: string }
    } | null
    return <Navigate to={resolvePostAuthDestination(state)} replace />
  }

  return <>{children}</>
}

export function AuthCallbackRoute() {
  const { user, isLoading, authEvent } = useAuth()

  if (isLoading) {
    return <LoadingState message="Completing authentication..." fullPage branded />
  }

  if (authEvent === 'PASSWORD_RECOVERY') {
    return <Navigate to="/reset-password" replace />
  }

  if (user) {
    return <Navigate to="/app" replace />
  }

  return <Navigate to="/login" replace />
}
