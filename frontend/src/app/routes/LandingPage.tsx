import { useState, useCallback, useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { LandingView } from '@/features/landing/LandingView'
import { SmoothScrollProvider } from '@/lib/motion/SmoothScrollProvider'
import { VyoraLoader } from '@/components/brand/VyoraLoader'
import { shouldRenderInitialLoader } from '@/components/brand/loaderState'
import { LoadingState } from '@/components/feedback/LoadingState'
import { prefetchEntryRoutes } from '@/lib/router/prefetch'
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

  // Start revealed only if loader won't render (session already loaded or reduced motion enabled)
  const [isRevealed, setIsRevealed] = useState<boolean>(() => !shouldRenderInitialLoader())

  useEffect(() => {
    prefetchEntryRoutes()
  }, [])

  const handleReveal = useCallback(() => {
    setIsRevealed(true)
  }, [])

  if (isAuthCallback) {
    if (isLoading) {
      return <LoadingState message="Completing authentication…" fullPage branded />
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
      <div className="min-h-screen bg-background text-foreground">
        <VyoraLoader onReveal={handleReveal} />
        <LandingView isRevealed={isRevealed} />
      </div>
    </SmoothScrollProvider>
  )
}

export default LandingPage
