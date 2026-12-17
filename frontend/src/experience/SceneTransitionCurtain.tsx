import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { To } from 'react-router-dom'
import { useNavigate } from 'react-router-dom'
import { gsap } from '@/lib/motion/gsap'
import { prefersReducedMotion } from '@/lib/motion/device'
import { preloadRouteForPath } from '@/lib/router/prefetch'
import { VyoraCurtainChrome } from '@/components/brand/VyoraCurtainChrome'
import {
  SCENE_STATUS,
  resolveSceneForPath,
  type SceneNavigateOptions,
} from './SceneTransitionContext'
import type { ActiveScene } from './store/useExperienceStore'

export interface SceneTransitionCurtainHandle {
  transitionTo: (to: To, options?: SceneNavigateOptions) => void
  acquireHold: (key: string, statusText?: string) => void
  releaseHold: (key: string) => void
}

export interface SceneTransitionCurtainProps {
  scene: ActiveScene
  pathname: string
}

interface PendingNavRequest {
  to: To
  options?: SceneNavigateOptions
  destPath: string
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

function extractPathFromTo(to: To, fallback: string): string {
  if (typeof to === 'string') {
    return to.split('?')[0].split('#')[0] || '/'
  }
  return to.pathname || fallback
}

function splitRouterOptions(options?: SceneNavigateOptions) {
  if (!options) return { routerOptions: undefined, beforeNavigate: undefined, forceCurtain: false }
  const { beforeNavigate, forceCurtain = false, ...routerOptions } = options
  return { routerOptions, beforeNavigate, forceCurtain }
}

/**
 * Continuous cross-scene transition veil built on the identical VyoraCurtainChrome
 * signature as VyoraLoader. Coordinates every navigation, auth guard redirect, sign-out,
 * and Back/Forward history swap through one uniform cover -> settle -> velvet-lift choreography.
 */
export const SceneTransitionCurtain = forwardRef<
  SceneTransitionCurtainHandle,
  SceneTransitionCurtainProps
>(function SceneTransitionCurtain({ scene, pathname }, ref) {
  const navigate = useNavigate()
  const prevSceneRef = useRef<ActiveScene>(scene)
  const mountedRef = useRef(false)
  const curtainPhaseRef = useRef<'idle' | 'covering' | 'holding' | 'revealing'>('idle')
  const revealEntryModeRef = useRef<'from-cover' | 'from-external'>('from-cover')
  const preloadPromiseRef = useRef<Promise<void>>(Promise.resolve())
  const activeHoldsRef = useRef<Map<string, string | undefined>>(new Map())
  const holdReleaseCallbacksRef = useRef<Array<() => void>>([])
  const wasClosedBeforeCoverRef = useRef(false)
  const progressStateRef = useRef({ value: 0 })

  const curtainRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const topMetaRef = useRef<HTMLDivElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const counterRef = useRef<HTMLDivElement>(null)
  const percentTextRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const coverTimelineRef = useRef<gsap.core.Timeline | null>(null)
  const revealTimelineRef = useRef<gsap.core.Timeline | null>(null)

  const [curtainPhase, setCurtainPhase] = useState<'idle' | 'covering' | 'holding' | 'revealing'>(
    'idle',
  )
  const [targetScene, setTargetScene] = useState<ActiveScene>(scene)
  const [customStatus, setCustomStatus] = useState<string | null>(null)
  const [transitionRun, setTransitionRun] = useState(0)
  const pendingNavRef = useRef<PendingNavRequest | null>(null)

  useEffect(() => {
    curtainPhaseRef.current = curtainPhase
  }, [curtainPhase])

  const syncProgressDom = useCallback((pct: number) => {
    const clamped = Math.min(100, Math.max(0, pct))
    progressStateRef.current.value = clamped
    if (percentTextRef.current) {
      percentTextRef.current.textContent = String(Math.round(clamped)).padStart(2, '0')
    }
    if (barRef.current) {
      barRef.current.style.transform = `scaleX(${(clamped / 100).toFixed(4)})`
    }
  }, [])

  const waitForActiveHolds = useCallback((): Promise<void> => {
    if (activeHoldsRef.current.size === 0) {
      return Promise.resolve()
    }
    return new Promise((resolve) => {
      const failsafe = window.setTimeout(resolve, 4500)
      holdReleaseCallbacksRef.current.push(() => {
        window.clearTimeout(failsafe)
        resolve()
      })
    })
  }, [])

  const notifyHoldWaiters = useCallback(() => {
    if (activeHoldsRef.current.size > 0) return
    const waiters = holdReleaseCallbacksRef.current.splice(0)
    waiters.forEach((cb) => cb())
  }, [])

  const awaitSettledDestination = useCallback(async () => {
    for (let pass = 0; pass < 4; pass++) {
      const capturedPromise = preloadPromiseRef.current
      await Promise.all([capturedPromise, waitForActiveHolds()])
      if (capturedPromise === preloadPromiseRef.current && activeHoldsRef.current.size === 0) {
        break
      }
    }
    await waitTwoFrames()
  }, [waitForActiveHolds])

  useImperativeHandle(
    ref,
    () => ({
      transitionTo: (to: To, options?: SceneNavigateOptions) => {
        const destPath = extractPathFromTo(to, pathname)
        const nextScene = resolveSceneForPath(destPath)
        const { routerOptions, beforeNavigate, forceCurtain } = splitRouterOptions(options)
        const currentlyHeld = activeHoldsRef.current.size > 0

        if (curtainPhaseRef.current === 'holding' || curtainPhaseRef.current === 'covering') {
          const sameDestPending =
            curtainPhaseRef.current === 'covering' && pendingNavRef.current?.destPath === destPath
          if (sameDestPending && !beforeNavigate) {
            return
          }

          setCustomStatus(null)
          setTargetScene(nextScene)
          const nextPreload = preloadRouteForPath(destPath)
          preloadPromiseRef.current = Promise.allSettled([
            preloadPromiseRef.current,
            nextPreload,
          ]).then(() => undefined)

          if (curtainPhaseRef.current === 'holding') {
            void (async () => {
              if (beforeNavigate) {
                try {
                  await beforeNavigate()
                } catch {
                  // Ensure transition recovers cleanly
                }
              }
              navigate(to, routerOptions)
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
              }
            })()
          } else {
            pendingNavRef.current = { to, options, destPath }
          }
          return
        }

        const isSameScene = nextScene === prevSceneRef.current && !forceCurtain && !currentlyHeld
        if (isSameScene || prefersReducedMotion()) {
          void (async () => {
            if (beforeNavigate) {
              try {
                await beforeNavigate()
              } catch {
                // Continue navigation cleanly
              }
            }
            navigate(to, routerOptions)
          })()
          return
        }

        wasClosedBeforeCoverRef.current = curtainPhaseRef.current === 'revealing'
        coverTimelineRef.current?.kill()
        revealTimelineRef.current?.kill()
        revealEntryModeRef.current = 'from-cover'
        setCustomStatus(null)
        preloadPromiseRef.current = preloadRouteForPath(destPath)
        pendingNavRef.current = { to, options, destPath }
        setTargetScene(nextScene)
        setCurtainPhase('covering')
        setTransitionRun((n) => n + 1)
      },

      acquireHold: (key: string, statusText?: string) => {
        activeHoldsRef.current.set(key, statusText)
        if (statusText) {
          setCustomStatus(statusText)
        }
        if (curtainPhaseRef.current === 'idle' || curtainPhaseRef.current === 'revealing') {
          revealTimelineRef.current?.kill()
          revealEntryModeRef.current = 'from-cover'
          setCurtainPhase('holding')
          setTransitionRun((n) => n + 1)
        }
      },

      releaseHold: (key: string) => {
        if (!activeHoldsRef.current.has(key)) return
        activeHoldsRef.current.delete(key)

        const remainingStatus = Array.from(activeHoldsRef.current.values()).find(Boolean) ?? null
        setCustomStatus(remainingStatus)
        notifyHoldWaiters()

        if (activeHoldsRef.current.size === 0 && curtainPhaseRef.current === 'holding') {
          void (async () => {
            await awaitSettledDestination()
            if (activeHoldsRef.current.size === 0 && curtainPhaseRef.current === 'holding') {
              revealEntryModeRef.current = 'from-cover'
              setCurtainPhase('revealing')
              setTransitionRun((n) => n + 1)
            }
          })()
        }
      },
    }),
    [awaitSettledDestination, navigate, notifyHoldWaiters, pathname],
  )

  // Unintercepted cross-scene history navigation (Back/Forward buttons or external router jumps)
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

    if (curtainPhaseRef.current === 'covering' || curtainPhaseRef.current === 'holding') {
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

    revealEntryModeRef.current = 'from-external'
    setTargetScene(scene)
    setCustomStatus(null)
    preloadPromiseRef.current = preloadRouteForPath(pathname)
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
    const interiorNodes = [
      brandRef.current,
      topMetaRef.current,
      metaRef.current,
      counterRef.current,
    ].filter(Boolean)

    coverTimelineRef.current?.kill()
    revealTimelineRef.current?.kill()

    if (curtainPhase === 'holding') {
      const progressTweenTarget = progressStateRef.current
      if (progressTweenTarget.value < 15) {
        syncProgressDom(18)
      }
      gsap.set(curtain, { yPercent: 0, opacity: 1 })
      gsap.set(interiorNodes, { opacity: 1, y: 0 })
      const holdProgressTween = gsap.to(progressTweenTarget, {
        value: Math.max(progressTweenTarget.value, 78),
        duration: 0.9,
        ease: 'power2.out',
        onUpdate: () => {
          if (!cancelled) syncProgressDom(progressTweenTarget.value)
        },
      })
      if (contentLayer) {
        gsap.set(contentLayer, { opacity: 0.35 })
      }
      return () => {
        cancelled = true
        holdProgressTween.kill()
      }
    }

    if (curtainPhase === 'covering') {
      if (prefersReducedMotion()) {
        const pending = pendingNavRef.current
        pendingNavRef.current = null
        void (async () => {
          if (pending) {
            const { routerOptions, beforeNavigate } = splitRouterOptions(pending.options)
            if (beforeNavigate) {
              try {
                await beforeNavigate()
              } catch {
                // Keep route responsive
              }
            }
            navigate(pending.to, routerOptions)
          }
          if (!cancelled) setCurtainPhase('idle')
        })()
        return () => {
          cancelled = true
        }
      }

      if (!wasClosedBeforeCoverRef.current) {
        syncProgressDom(0)
        gsap.set(curtain, { yPercent: 100, opacity: 1 })
        gsap.set([brandRef.current, topMetaRef.current], { opacity: 0, y: -8 })
        gsap.set([metaRef.current, counterRef.current], { opacity: 0, y: 10 })
      } else {
        wasClosedBeforeCoverRef.current = false
        gsap.set(curtain, { opacity: 1 })
      }

      const tl = gsap.timeline({
        onComplete: () => {
          void (async () => {
            const pending = pendingNavRef.current
            pendingNavRef.current = null
            if (pending) {
              const { routerOptions, beforeNavigate } = splitRouterOptions(pending.options)
              if (beforeNavigate) {
                try {
                  await beforeNavigate()
                } catch {
                  // Ensure curtain never stalls on signOut/hook errors
                }
              }
              navigate(pending.to, routerOptions)
            }
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }
            await Promise.all([awaitSettledDestination(), waitMs(90)])
            if (cancelled) return
            revealEntryModeRef.current = 'from-cover'
            setCurtainPhase((current) => (current === 'covering' ? 'revealing' : current))
          })()
        },
      })

      const progressObj = progressStateRef.current
      tl.to(
        curtain,
        {
          yPercent: 0,
          duration: 0.48,
          ease: 'vyoraCurtain',
        },
        0,
      )
      tl.to(
        progressObj,
        {
          value: 76,
          duration: 0.48,
          ease: 'power2.out',
          onUpdate: () => {
            if (!cancelled) syncProgressDom(progressObj.value)
          },
        },
        0,
      )
      if (contentLayer) {
        tl.to(
          contentLayer,
          {
            opacity: 0.3,
            duration: 0.36,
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
            stagger: 0.04,
            duration: 0.34,
            ease: 'vyoraEditorial',
          },
          0.1,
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
          duration: 0.16,
          ease: 'power2.out',
          onComplete: () => setCurtainPhase('idle'),
        })
        return () => {
          cancelled = true
          tween.kill()
        }
      }

      const progressObj = progressStateRef.current
      if (revealEntryModeRef.current === 'from-external') {
        syncProgressDom(64)
        gsap.set(curtain, { yPercent: 0, opacity: 0 })
        gsap.set(interiorNodes, { opacity: 1, y: 0 })
      } else {
        gsap.set(curtain, { yPercent: 0, opacity: 1 })
        gsap.set(interiorNodes, { opacity: 1, y: 0 })
      }

      if (contentLayer) {
        gsap.set(contentLayer, { opacity: 0.65 })
      }

      const tl = gsap.timeline({
        onComplete: () => {
          if (contentLayer) gsap.set(contentLayer, { clearProps: 'opacity' })
          syncProgressDom(0)
          setCustomStatus(null)
          setCurtainPhase('idle')
        },
      })

      let liftStart = 0.12
      if (revealEntryModeRef.current === 'from-external') {
        tl.to(
          curtain,
          {
            opacity: 1,
            duration: 0.14,
            ease: 'power2.out',
          },
          0,
        )
        liftStart = 0.24
      }

      tl.to(
        progressObj,
        {
          value: 100,
          duration: liftStart + 0.12,
          ease: 'vyoraExpo',
          onUpdate: () => {
            if (!cancelled) syncProgressDom(progressObj.value)
          },
        },
        0,
      )

      if (interiorNodes.length > 0) {
        tl.to(
          interiorNodes,
          {
            opacity: 0,
            y: -10,
            duration: 0.26,
            ease: 'vyoraEditorial',
          },
          liftStart - 0.04,
        )
      }

      tl.to(
        curtain,
        {
          yPercent: -102,
          duration: 0.68,
          ease: 'vyoraCurtain',
        },
        liftStart,
      )

      if (contentLayer) {
        tl.to(
          contentLayer,
          {
            opacity: 1,
            duration: 0.5,
            ease: 'vyoraEditorial',
            clearProps: 'opacity',
          },
          liftStart + 0.14,
        )
      }

      revealTimelineRef.current = tl
      return () => {
        cancelled = true
        if (contentLayer) gsap.set(contentLayer, { clearProps: 'opacity' })
        tl.kill()
      }
    }
  }, [awaitSettledDestination, curtainPhase, navigate, syncProgressDom, transitionRun])

  if (curtainPhase === 'idle') {
    return null
  }

  return (
    <VyoraCurtainChrome
      containerRef={curtainRef}
      topBrandRef={brandRef}
      topMetaRef={topMetaRef}
      cornerMetaRef={metaRef}
      cornerCounterRef={counterRef}
      percentTextRef={percentTextRef}
      progressBarRef={barRef}
      statusText={customStatus || SCENE_STATUS[targetScene]}
      zIndexClass="z-[9980] pointer-events-auto"
      ariaHidden={true}
    />
  )
})

export default SceneTransitionCurtain
