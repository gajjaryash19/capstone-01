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
import { preloadRouteForPath } from '@/lib/router/prefetch'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'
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

const waitTwoFrames = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })

const waitMs = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })

/**
 * Continuous two-phase cross-scene transition curtain.
 * Preloads the destination chunk behind the veil before gliding upward so redirects
 * and scene shifts never flash unstyled fallback preloaders.
 */
export const SceneTransitionCurtain = forwardRef<
  SceneTransitionCurtainHandle,
  SceneTransitionCurtainProps
>(function SceneTransitionCurtain({ scene, pathname }, ref) {
  const navigate = useNavigate()
  const prevSceneRef = useRef<ActiveScene>(scene)
  const mountedRef = useRef(false)
  const curtainPhaseRef = useRef<'idle' | 'covering' | 'revealing'>('idle')
  const revealModeRef = useRef<'wipe' | 'dissolve'>('wipe')
  const preloadPromiseRef = useRef<Promise<void>>(Promise.resolve())

  const curtainRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const coverTimelineRef = useRef<gsap.core.Timeline | null>(null)
  const revealTimelineRef = useRef<gsap.core.Timeline | null>(null)

  const [curtainPhase, setCurtainPhase] = useState<'idle' | 'covering' | 'revealing'>('idle')
  const [targetScene, setTargetScene] = useState<ActiveScene>(scene)
  const [transitionRun, setTransitionRun] = useState(0)
  const pendingNavRef = useRef<{ to: To; options?: NavigateOptions; destPath: string } | null>(
    null,
  )

  useEffect(() => {
    curtainPhaseRef.current = curtainPhase
  }, [curtainPhase])

  useImperativeHandle(
    ref,
    () => ({
      transitionTo: (to: To, options?: NavigateOptions) => {
        const destPath =
          typeof to === 'string' ? to.split('?')[0].split('#')[0] || '/' : to.pathname || pathname
        const nextScene = resolveSceneForPath(destPath)

        if (nextScene === prevSceneRef.current || prefersReducedMotion()) {
          navigate(to, options)
          return
        }

        coverTimelineRef.current?.kill()
        revealTimelineRef.current?.kill()
        revealModeRef.current = 'wipe'
        preloadPromiseRef.current = preloadRouteForPath(destPath)
        pendingNavRef.current = { to, options, destPath }
        setTargetScene(nextScene)
        setCurtainPhase('covering')
        setTransitionRun((n) => n + 1)
      },
    }),
    [navigate, pathname],
  )

  // Fallback for browser Back/Forward or direct unintercepted route shifts / redirects across scenes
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

    // If an active cover transition was redirected mid-flight (e.g. /app -> /login guard),
    // keep the veil smoothly covering and update copy + chunk preload instead of snapping.
    if (curtainPhaseRef.current === 'covering') {
      setTargetScene(scene)
      preloadPromiseRef.current = Promise.allSettled([
        preloadPromiseRef.current,
        preloadRouteForPath(pathname),
      ]).then(() => undefined)
      return
    }

    if (prefersReducedMotion()) {
      setCurtainPhase('idle')
      return
    }

    revealModeRef.current = 'dissolve'
    setTargetScene(scene)
    setCurtainPhase('revealing')
    setTransitionRun((n) => n + 1)
  }, [scene, pathname])

  useLayoutEffect(() => {
    const curtain = curtainRef.current
    if (curtainPhase === 'idle' || !curtain) return

    let cancelled = false
    const contentLayer =
      typeof document !== 'undefined'
        ? document.querySelector<HTMLElement>('[data-experience-layer="content"]')
        : null
    const interiorNodes = [brandRef.current, metaRef.current].filter(Boolean)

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
      gsap.set(interiorNodes, { opacity: 0, y: 12 })
      if (barRef.current) {
        gsap.set(barRef.current, { scaleX: 0 })
      }

      const tl = gsap.timeline({
        onComplete: () => {
          void (async () => {
            const pending = pendingNavRef.current
            pendingNavRef.current = null
            if (pending) {
              navigate(pending.to, pending.options)
            }
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }
            // Wait for lazy destination chunk + brief calm beat so reveal never hits Suspense fallback
            await Promise.all([preloadPromiseRef.current, waitMs(110)])
            await waitTwoFrames()
            if (cancelled) return
            setCurtainPhase((current) => (current === 'covering' ? 'revealing' : current))
          })()
        },
      })

      tl.to(
        curtain,
        {
          yPercent: 0,
          duration: 0.56,
          ease: 'vyoraCurtain',
        },
        0,
      )
      if (contentLayer) {
        tl.to(
          contentLayer,
          {
            opacity: 0.3,
            duration: 0.42,
            ease: 'vyoraEditorial',
          },
          0,
        )
      }
      if (interiorNodes.length > 0) {
        tl.to(
          interiorNodes,
          {
            opacity: 1,
            y: 0,
            stagger: 0.06,
            duration: 0.4,
            ease: 'vyoraEditorial',
          },
          0.14,
        )
      }
      if (barRef.current) {
        tl.to(
          barRef.current,
          {
            scaleX: 0.72,
            duration: 0.56,
            ease: 'vyoraExpo',
          },
          0,
        )
      }

      coverTimelineRef.current = tl
      return () => {
        cancelled = true
        tl.kill()
      }
    }

    if (curtainPhase === 'revealing') {
      if (prefersReducedMotion()) {
        if (contentLayer) gsap.set(contentLayer, { clearProps: 'opacity' })
        gsap.set(curtain, { yPercent: 0, opacity: 1 })
        const tween = gsap.to(curtain, {
          opacity: 0,
          duration: 0.18,
          ease: 'power2.out',
          onComplete: () => setCurtainPhase('idle'),
        })
        return () => {
          cancelled = true
          tween.kill()
        }
      }

      // Browser Back/Forward or direct unintercepted redirect: soft dissolve (never an abrupt slab flash)
      if (revealModeRef.current === 'dissolve') {
        gsap.set(curtain, { yPercent: 0, opacity: 0.86 })
        gsap.set(interiorNodes, { opacity: 0.82, y: 0 })
        if (barRef.current) {
          gsap.set(barRef.current, { scaleX: 1 })
        }
        if (contentLayer) {
          gsap.set(contentLayer, { opacity: 0.75 })
        }

        const tl = gsap.timeline({
          onComplete: () => {
            if (contentLayer) gsap.set(contentLayer, { clearProps: 'opacity' })
            setCurtainPhase('idle')
          },
        })

        tl.to(
          curtain,
          {
            opacity: 0,
            yPercent: -4,
            duration: 0.46,
            ease: 'vyoraEditorial',
          },
          0,
        )
        if (contentLayer) {
          tl.to(
            contentLayer,
            {
              opacity: 1,
              duration: 0.46,
              ease: 'vyoraEditorial',
              clearProps: 'opacity',
            },
            0.04,
          )
        }

        revealTimelineRef.current = tl
        return () => {
          cancelled = true
          if (contentLayer) gsap.set(contentLayer, { clearProps: 'opacity' })
          tl.kill()
        }
      }

      // Smooth upward velvet reveal after covering + chunk preload completed
      gsap.set(curtain, { yPercent: 0, opacity: 1 })
      gsap.set(interiorNodes, { opacity: 1, y: 0 })
      if (barRef.current) {
        gsap.set(barRef.current, { scaleX: 0.72 })
      }
      if (contentLayer) {
        gsap.set(contentLayer, { opacity: 0.65 })
      }

      const tl = gsap.timeline({
        onComplete: () => {
          if (contentLayer) gsap.set(contentLayer, { clearProps: 'opacity' })
          setCurtainPhase('idle')
        },
      })

      if (barRef.current) {
        tl.to(
          barRef.current,
          {
            scaleX: 1,
            duration: 0.3,
            ease: 'vyoraExpo',
          },
          0,
        )
      }
      if (interiorNodes.length > 0) {
        tl.to(
          interiorNodes,
          {
            opacity: 0,
            y: -12,
            duration: 0.34,
            ease: 'vyoraEditorial',
          },
          0.06,
        )
      }
      tl.to(
        curtain,
        {
          yPercent: -102,
          duration: 0.86,
          ease: 'vyoraCurtain',
        },
        0.14,
      )
      if (contentLayer) {
        tl.to(
          contentLayer,
          {
            opacity: 1,
            duration: 0.62,
            ease: 'vyoraEditorial',
            clearProps: 'opacity',
          },
          0.26,
        )
      }

      revealTimelineRef.current = tl
      return () => {
        cancelled = true
        if (contentLayer) gsap.set(contentLayer, { clearProps: 'opacity' })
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
      <div
        ref={brandRef}
        className="pointer-events-none absolute top-9 left-8 sm:top-13 sm:left-14 lg:top-14 lg:left-16 flex items-center gap-3 will-change-transform"
      >
        <VyoraStaticLogo variant="primary" size="sm" />
      </div>

      {/* Inset Bottom-Left Continuity Label */}
      <div
        ref={metaRef}
        className="pointer-events-none absolute bottom-10 left-8 sm:bottom-14 sm:left-14 lg:bottom-16 lg:left-16 space-y-1 will-change-transform"
      >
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
