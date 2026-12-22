import { lazy, useState, useCallback } from 'react'
import { LandingView } from '@/features/landing/LandingView'
import { SmoothScrollProvider } from '@/lib/motion/SmoothScrollProvider'
import { shouldRenderInitialLoader } from '@/components/brand/loaderState'
import { SceneCurtainHold, SceneRedirect } from '@/experience/SceneRedirect'
import { useAuth } from '@/context/AuthContext'

const VyoraLoader = lazy(() =>
  import('@/components/brand/VyoraLoader').then((m) => ({ default: m.VyoraLoader })),
)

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

  // Start revealed only if loader won't render (session already loaded, mobile/touch, or reduced motion)
  const [showLoader] = useState(() => shouldRenderInitialLoader())
  const [isRevealed, setIsRevealed] = useState(!showLoader)
  const [isFieldReady, setIsFieldReady] = useState<boolean>(false)

  const handleReveal = useCallback(() => {
    setIsRevealed(true)
  }, [])

  const handleFieldReady = useCallback(() => {
    setIsFieldReady(true)
  }, [])

  if (isAuthCallback) {
    if (isLoading) {
      return <SceneCurtainHold message="Completing authentication…" />
    }
    if (authEvent === 'PASSWORD_RECOVERY') {
      return <SceneRedirect to="/reset-password" replace statusText="Opening password recovery" />
    }
    if (user) {
      return <SceneRedirect to="/app" replace statusText="Entering workspace" />
    }
    if (authError) {
      return <SceneRedirect to="/login" replace statusText="Opening authentication" />
    }
  }

  return (
    <SmoothScrollProvider enabled={true}>
      <link
        rel="preload"
        href="/fonts/bricolage-grotesque-latin.woff2"
        as="font"
        type="font/woff2"
        crossOrigin="anonymous"
      />
      <div className="min-h-svh bg-background text-foreground">
        {showLoader && <VyoraLoader onReveal={handleReveal} fieldReady={isFieldReady} />}
        <LandingView isRevealed={isRevealed} onHeroFieldReady={handleFieldReady} />
      </div>
    </SmoothScrollProvider>
  )
}

export default LandingPage
