import { useState, useCallback, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { LandingView } from '@/features/landing'
import { SmoothScrollProvider } from '@/lib/motion/SmoothScrollProvider'
import { ValoraLoader } from '@/components/brand/ValoraLoader'
import { LoadingState } from '@/components/feedback/LoadingState'
import { prefetchEntryRoutes } from '@/lib/router/prefetch'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'

export function LandingPage() {
  const { user, isLoading, authEvent, authError } = useAuth()
  const [isAuthCallback] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    const url = new URL(window.location.href)
    const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
    return Boolean(
      url.searchParams.has('code') ||
      url.searchParams.has('token_hash') ||
      url.searchParams.has('error') ||
      hash.has('access_token') ||
      hash.has('error'),
    )
  })

  const [isRevealed, setIsRevealed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true
    try {
      return (
        Boolean(sessionStorage.getItem('valora_has_loaded_session')) ||
        isTouchOrMobileDevice() ||
        prefersReducedMotion()
      )
    } catch {
      return false
    }
  })

  // Prefetch dashboard and auth routes in idle time for zero-latency entry
  useEffect(() => {
    prefetchEntryRoutes()
  }, [])

  const handleReveal = useCallback(() => {
    setIsRevealed(true)
  }, [])

  // Handle OAuth / email link redirects that land on Site URL `/`
  if (isAuthCallback) {
    if (isLoading) {
      return <LoadingState message="Completing authentication..." fullPage branded />
    }
    if (authEvent === 'PASSWORD_RECOVERY') {
      return <Navigate to="/reset-password" replace />
    }
    if (user) {
      return <Navigate to="/app" replace />
    }
    if (authError) {
      return <Navigate to="/login" replace />
    }
  }

  return (
    <SmoothScrollProvider enabled={true}>
      <ValoraLoader onReveal={handleReveal} />
      <LandingView isRevealed={isRevealed} />
    </SmoothScrollProvider>
  )
}

export default LandingPage
