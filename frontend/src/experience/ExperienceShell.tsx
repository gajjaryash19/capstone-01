import { useCallback, useEffect, useMemo, useRef, type MouseEvent, type ReactNode } from 'react'
import { useLocation, useNavigate, type NavigateOptions, type To } from 'react-router-dom'
import { RouteAnnouncer } from './a11y/RouteAnnouncer'
import { SceneTransitionCurtain, type SceneTransitionCurtainHandle } from './SceneTransitionCurtain'
import { SceneTransitionContext, resolveSceneForPath } from './SceneTransitionContext'
import { useExperienceStore } from './store/useExperienceStore'

export interface ExperienceShellProps {
  children: ReactNode
}

export function ExperienceShell({ children }: ExperienceShellProps) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const setActiveScene = useExperienceStore((s) => s.setActiveScene)
  const curtainRef = useRef<SceneTransitionCurtainHandle>(null)
  const scene = resolveSceneForPath(pathname)

  useEffect(() => {
    setActiveScene(scene)
  }, [scene, setActiveScene])

  const smoothNavigate = useCallback(
    (to: To, options?: NavigateOptions) => {
      if (curtainRef.current) {
        curtainRef.current.transitionTo(to, options)
      } else {
        navigate(to, options)
      }
    },
    [navigate],
  )

  const handleLinkCapture = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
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
    },
    [scene, smoothNavigate],
  )

  const contextValue = useMemo(() => ({ smoothNavigate }), [smoothNavigate])

  return (
    <SceneTransitionContext.Provider value={contextValue}>
      {/* Routed DOM Content */}
      <div
        data-experience-layer="content"
        className="relative min-h-full"
        onClickCapture={handleLinkCapture}
      >
        {children}
      </div>

      {/* Continuous Two-Phase Cross-Scene Curtain */}
      <SceneTransitionCurtain ref={curtainRef} scene={scene} pathname={pathname} />

      {/* Persistent Accessibility & Route Announcements */}
      <RouteAnnouncer />
    </SceneTransitionContext.Provider>
  )
}

export default ExperienceShell
