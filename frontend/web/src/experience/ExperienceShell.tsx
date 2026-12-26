import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate, type To } from 'react-router-dom'
import { RouteAnnouncer } from './a11y/RouteAnnouncer'
import { markSpaNavigated } from '@/components/brand/loaderState'
import { applyRouteMeta } from '@/lib/seo/routeMeta'
import { SceneTransitionCurtain, type SceneTransitionCurtainHandle } from './SceneTransitionCurtain'
import {
  SceneTransitionContext,
  resolveSceneForPath,
  type SceneNavigateOptions,
} from './SceneTransitionContext'
import { useExperienceStore } from './store/useExperienceStore'

export interface ExperienceShellProps {
  children: ReactNode
}

export function ExperienceShell({ children }: ExperienceShellProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const setActiveScene = useExperienceStore((s) => s.setActiveScene)
  const curtainRef = useRef<SceneTransitionCurtainHandle>(null)
  const contentLayerRef = useRef<HTMLDivElement>(null)
  const scene = resolveSceneForPath(pathname)

  useEffect(() => {
    setActiveScene(scene)
    applyRouteMeta(pathname)
    if (pathname !== '/' && pathname !== '') {
      markSpaNavigated()
    }
  }, [pathname, scene, setActiveScene])

  const smoothNavigate = useCallback(
    (to: To, options?: SceneNavigateOptions) => {
      if (curtainRef.current) {
        curtainRef.current.transitionTo(to, options)
        return
      }
      const beforeNavigate = options?.beforeNavigate
      if (beforeNavigate) {
        void Promise.resolve(beforeNavigate()).finally(() => navigate(to, options))
      } else {
        navigate(to, options)
      }
    },
    [navigate],
  )

  const acquireHold = useCallback((key: string, statusText?: string) => {
    curtainRef.current?.acquireHold(key, statusText)
  }, [])

  const releaseHold = useCallback((key: string) => {
    curtainRef.current?.releaseHold(key)
  }, [])

  useEffect(() => {
    const handleDocumentLinkCapture = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return
      }

      const target = e.target as HTMLElement | null
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null
      if (!anchor) return
      if (anchor.hasAttribute('data-no-scene-transition')) return
      if (anchor.target && anchor.target !== '_self') return
      if (anchor.hasAttribute('download')) return

      const rawHref = anchor.getAttribute('href') || ''
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:')) return

      let parsed: URL
      try {
        parsed = new URL(anchor.href, window.location.href)
      } catch {
        return
      }

      if (parsed.origin !== window.location.origin) return

      const destScene = resolveSceneForPath(parsed.pathname)
      if (destScene === scene) {
        return
      }

      e.preventDefault()
      e.stopPropagation()
      smoothNavigate(`${parsed.pathname}${parsed.search}${parsed.hash}`)
    }

    window.addEventListener('click', handleDocumentLinkCapture, { capture: true })
    return () => window.removeEventListener('click', handleDocumentLinkCapture, { capture: true })
  }, [scene, smoothNavigate])

  const contextValue = useMemo(
    () => ({ smoothNavigate, acquireHold, releaseHold }),
    [smoothNavigate, acquireHold, releaseHold],
  )

  return (
    <SceneTransitionContext.Provider value={contextValue}>
      {/* Routed DOM Content */}
      <div ref={contentLayerRef} data-experience-layer="content" className="relative min-h-full">
        {children}
      </div>

      {/* Continuous Two-Phase Cross-Scene Curtain */}
      <SceneTransitionCurtain
        ref={curtainRef}
        scene={scene}
        pathname={pathname}
        contentLayerRef={contentLayerRef}
      />

      {/* Persistent Accessibility & Route Announcements */}
      <RouteAnnouncer />
    </SceneTransitionContext.Provider>
  )
}

export default ExperienceShell
