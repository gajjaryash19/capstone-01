import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { NavigateOptions, To } from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { VyoraLogo } from '@/components/brand/VyoraLogo'
import { cn } from '@/lib/utils'
import { SCENE_STATUS, resolveSceneForPath } from './SceneTransitionContext'
import type { ActiveScene } from './store/useExperienceStore'

export interface SceneTransitionCurtainHandle {
  transitionTo: (to: To, options?: NavigateOptions) => void
}

export interface SceneTransitionCurtainProps {
  scene: ActiveScene
  pathname: string
}

/**
 * Continuous two-phase cross-scene transition curtain.
 * Phase 1 glides the veil upward smoothly to cover the departing scene, executes
 * the route transition while veiled, and Phase 2 glides upward off-screen to
 * reveal the newly rendered destination cleanly.
 */
export const SceneTransitionCurtain = forwardRef<
  SceneTransitionCurtainHandle,
  SceneTransitionCurtainProps
>(function SceneTransitionCurtain({ scene, pathname }, ref) {
  const navigate = useNavigate()
  const prevSceneRef = useRef<ActiveScene>(scene)
  const mountedRef = useRef(false)
  const navigatingViaCurtainRef = useRef(false)
  const curtainRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const coverTimelineRef = useRef<gsap.core.Timeline | null>(null)
  const revealTimelineRef = useRef<gsap.core.Timeline | null>(null)

  const [curtainPhase, setCurtainPhase] = useState<'idle' | 'covering' | 'revealing'>('idle')
  const [targetScene, setTargetScene] = useState<ActiveScene>(scene)
  const [transitionRun, setTransitionRun] = useState(0)
  const pendingNavRef = useRef<{ to: To; options?: NavigateOptions } | null>(null)

  useImperativeHandle(
    ref,
    () => ({
      transitionTo: (to: To, options?: NavigateOptions) => {
        const destPath =
          typeof to === 'string' ? to.split('?')[0].split('#')[0] || '/' : to.pathname || pathname
        const nextScene = resolveSceneForPath(destPath)

        // Intra-scene transitions stay instant/in-layout rather than wiping full-screen
        if (nextScene === prevSceneRef.current || prefersReducedMotion()) {
          navigate(to, options)
          return
        }

        coverTimelineRef.current?.kill()
        revealTimelineRef.current?.kill()
        navigatingViaCurtainRef.current = true
        pendingNavRef.current = { to, options }
        setTargetScene(nextScene)
        setCurtainPhase('covering')
        setTransitionRun((n) => n + 1)
      },
    }),
    [navigate, pathname],
  )

  // Fallback for browser Back/Forward or direct unintercepted route shifts across scenes
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      prevSceneRef.current = scene
      return
    }

    if (prevSceneRef.current === scene) {
      return
    }

    prevSceneRef.current = scene
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    }

    if (prefersReducedMotion()) {
      setCurtainPhase('idle')
      return
    }

    if (navigatingViaCurtainRef.current) {
      navigatingViaCurtainRef.current = false
      setTargetScene(scene)
      setCurtainPhase('revealing')
      setTransitionRun((n) => n + 1)
      return
    }

    setTargetScene(scene)
    setCurtainPhase('revealing')
    setTransitionRun((n) => n + 1)
  }, [scene, pathname])

  useLayoutEffect(() => {
    const curtain = curtainRef.current
    if (curtainPhase === 'idle' || !curtain) return

    coverTimelineRef.current?.kill()
    revealTimelineRef.current?.kill()

    if (curtainPhase === 'covering') {
      if (prefersReducedMotion()) {
        const pending = pendingNavRef.current
        pendingNavRef.current = null
        if (pending) navigate(pending.to, pending.options)
        setCurtainPhase('idle')
        return
      }

      gsap.set(curtain, { yPercent: 100, opacity: 1 })
      if (barRef.current) {
        gsap.set(barRef.current, { scaleX: 0 })
      }

      const tl = gsap.timeline({
        onComplete: () => {
          const pending = pendingNavRef.current
          pendingNavRef.current = null
          if (pending) {
            navigate(pending.to, pending.options)
          }
          // Wait one animation frame before opening veil in case scene stays identical
          requestAnimationFrame(() => {
            if (!pendingNavRef.current) {
              setCurtainPhase((current) => (current === 'covering' ? 'revealing' : current))
            }
          })
        },
      })

      tl.to(
        curtain,
        {
          yPercent: 0,
          duration: 0.42,
          ease: 'power3.inOut',
        },
        0,
      )
      if (barRef.current) {
        tl.to(
          barRef.current,
          {
            scaleX: 0.65,
            duration: 0.42,
            ease: 'power2.inOut',
          },
          0,
        )
      }

      coverTimelineRef.current = tl
      return () => {
        tl.kill()
      }
    }

    if (curtainPhase === 'revealing') {
      if (prefersReducedMotion()) {
        gsap.set(curtain, { yPercent: 0, opacity: 1 })
        const tween = gsap.to(curtain, {
          opacity: 0,
          duration: 0.18,
          ease: 'power2.out',
          onComplete: () => setCurtainPhase('idle'),
        })
        return () => {
          tween.kill()
        }
      }

      gsap.set(curtain, { yPercent: 0, opacity: 1 })
      if (barRef.current) {
        gsap.set(barRef.current, { scaleX: 0.65 })
      }

      const tl = gsap.timeline({
        onComplete: () => {
          setCurtainPhase('idle')
        },
      })

      if (barRef.current) {
        tl.to(
          barRef.current,
          {
            scaleX: 1,
            duration: 0.3,
            ease: 'power2.out',
          },
          0,
        )
      }

      tl.to(
        curtain,
        {
          yPercent: -102,
          duration: 0.78,
          ease: 'power4.inOut',
        },
        0.1,
      )

      revealTimelineRef.current = tl
      return () => {
        tl.kill()
      }
    }
  }, [curtainPhase, transitionRun, navigate])

  if (curtainPhase === 'idle') {
    return null
  }

  return (
    <div
      ref={curtainRef}
      aria-hidden="true"
      className={cn(
        'pointer-events-none fixed inset-0 z-[9980] overflow-hidden bg-background text-foreground select-none will-change-transform',
      )}
    >
      {/* Top-Left Brand Anchor matching VyoraLoader */}
      <div className="pointer-events-none absolute top-9 left-8 sm:top-13 sm:left-14 lg:top-14 lg:left-16 flex items-center gap-3">
        <VyoraLogo variant="primary" size="sm" />
      </div>

      {/* Inset Bottom-Left Continuity Label */}
      <div className="pointer-events-none absolute bottom-10 left-8 sm:bottom-14 sm:left-14 lg:bottom-16 lg:left-16 space-y-1">
        <div className="font-display text-sm font-medium text-foreground">
          Customer Spend Intelligence
        </div>
        <div className="font-mono text-xs text-foreground-muted">{SCENE_STATUS[targetScene]}</div>
      </div>

      {/* Bottom Edge Sweep Rule */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-border">
        <div ref={barRef} className="h-full w-full origin-left bg-accent will-change-transform" />
      </div>
    </div>
  )
})

export default SceneTransitionCurtain
