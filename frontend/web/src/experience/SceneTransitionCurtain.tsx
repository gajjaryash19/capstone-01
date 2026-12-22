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

type CurtainPhase = 'idle' | 'covering' | 'holding' | 'revealing'

interface PendingNavRequest {
  to: To
  options?: SceneNavigateOptions
  destPath: string
}

const EASE_CURTAIN = 'cubic-bezier(0.76, 0, 0.24, 1)'
const EASE_EDITORIAL = 'cubic-bezier(0.22, 0.61, 0.36, 1)'
const EASE_OUT_QUAD = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'

const easeOutQuadFn = (t: number) => 1 - (1 - t) * (1 - t)
const easeOutExpoFn = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

interface ElementPose {
  yPercent?: number
  yPx?: number
  scaleX?: number
  opacity?: number
}

function setElementPose(el: HTMLElement | null, pose: ElementPose) {
  if (!el) return
  if (pose.scaleX !== undefined) {
    el.style.transform = `scaleX(${pose.scaleX})`
  } else if (pose.yPercent !== undefined) {
    el.style.transform = `translate3d(0, ${pose.yPercent}%, 0)`
  } else if (pose.yPx !== undefined) {
    el.style.transform = `translate3d(0, ${pose.yPx}px, 0)`
  }
  if (pose.opacity !== undefined) {
    el.style.opacity = String(pose.opacity)
  }
}

function applyKeyframeToElement(el: HTMLElement, frame: Keyframe) {
  if (frame.transform !== undefined) {
    el.style.transform = String(frame.transform)
  }
  if (frame.opacity !== undefined) {
    el.style.opacity = String(frame.opacity)
  }
}

const waitTwoFrames = (signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      if (signal.aborted) return resolve()
      requestAnimationFrame(() => resolve())
    })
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
 * Continuous cross-scene transition veil built on the identical split-aperture
 * VyoraCurtainChrome signature as VyoraLoader. Uses native WAAPI + requestAnimationFrame
 * so GSAP/Lenis remain strictly isolated to the public landing route bundle.
 */
export const SceneTransitionCurtain = forwardRef<
  SceneTransitionCurtainHandle,
  SceneTransitionCurtainProps
>(function SceneTransitionCurtain({ scene, pathname }, ref) {
  const navigate = useNavigate()
  const navigateRef = useRef(navigate)

  useLayoutEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  const prevSceneRef = useRef<ActiveScene>(scene)
  const mountedRef = useRef(false)
  const curtainPhaseRef = useRef<CurtainPhase>('idle')
  const revealEntryModeRef = useRef<'from-cover' | 'from-external'>('from-cover')
  const preloadPromiseRef = useRef<Promise<void>>(Promise.resolve())
  const activeHoldsRef = useRef<Map<string, string | undefined>>(new Map())
  const holdReleaseCallbacksRef = useRef<Array<() => void>>([])
  const wasClosedBeforeCoverRef = useRef(false)
  const hasNavigatedInCoverRef = useRef(false)
  const handledTargetSceneRef = useRef<ActiveScene | null>(null)
  const customStatusRef = useRef<string | null>(null)
  const progressStateRef = useRef({ value: 0 })

  const curtainRef = useRef<HTMLDivElement>(null)
  const topPanelRef = useRef<HTMLDivElement>(null)
  const bottomPanelRef = useRef<HTMLDivElement>(null)
  const centerSeamRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const topMetaRef = useRef<HTMLDivElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const counterRef = useRef<HTMLDivElement>(null)
  const percentTextRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLDivElement>(null)

  const activeAnimationsRef = useRef<Animation[]>([])
  const activeTimersRef = useRef<number[]>([])
  const progressRafRef = useRef<number | null>(null)

  const [curtainPhase, setCurtainPhase] = useState<CurtainPhase>('idle')
  const [targetScene, setTargetScene] = useState<ActiveScene>(scene)
  const [customStatus, setCustomStatus] = useState<string | null>(null)
  const [transitionRun, setTransitionRun] = useState(0)
  const pendingNavRef = useRef<PendingNavRequest | null>(null)

  const setPhase = useCallback((next: CurtainPhase) => {
    curtainPhaseRef.current = next
    setCurtainPhase(next)
  }, [])

  const updateCustomStatus = useCallback((next: string | null) => {
    customStatusRef.current = next
    setCustomStatus(next)
  }, [])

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

  const stopActiveMotion = useCallback(() => {
    for (const anim of activeAnimationsRef.current.splice(0)) {
      anim.onfinish = null
      try {
        anim.cancel()
      } catch {
        // Ignore already-finished animations
      }
    }
    for (const timerId of activeTimersRef.current.splice(0)) {
      window.clearTimeout(timerId)
    }
    if (progressRafRef.current !== null) {
      cancelAnimationFrame(progressRafRef.current)
      progressRafRef.current = null
    }
  }, [])

  const startProgressTween = useCallback(
    (from: number, to: number, durationMs: number, easeFn: (t: number) => number) => {
      if (progressRafRef.current !== null) {
        cancelAnimationFrame(progressRafRef.current)
        progressRafRef.current = null
      }
      if (durationMs <= 0 || from === to) {
        syncProgressDom(to)
        return
      }
      const startTime = performance.now()
      const step = (now: number) => {
        const elapsed = now - startTime
        const t = Math.min(1, Math.max(0, elapsed / durationMs))
        syncProgressDom(from + (to - from) * easeFn(t))
        if (t < 1) {
          progressRafRef.current = requestAnimationFrame(step)
        } else {
          progressRafRef.current = null
        }
      }
      progressRafRef.current = requestAnimationFrame(step)
    },
    [syncProgressDom],
  )

  const animateNode = useCallback(
    (
      el: HTMLElement | null,
      keyframes: Keyframe[],
      options: { durationMs: number; delayMs?: number; easing: string },
      isCancelled: () => boolean,
      onFinish?: () => void,
    ) => {
      if (!el) return
      const lastFrame = keyframes[keyframes.length - 1] ?? {}
      const totalMs = options.durationMs + (options.delayMs ?? 0)

      if (typeof el.animate === 'function') {
        const anim = el.animate(keyframes, {
          duration: options.durationMs,
          delay: options.delayMs ?? 0,
          easing: options.easing,
          fill: 'both',
        })
        anim.onfinish = () => {
          if (isCancelled()) return
          applyKeyframeToElement(el, lastFrame)
          try {
            anim.cancel()
          } catch {
            // Safe ignore
          }
          onFinish?.()
        }
        activeAnimationsRef.current.push(anim)
      } else {
        const timerId = window.setTimeout(() => {
          if (isCancelled()) return
          applyKeyframeToElement(el, lastFrame)
          onFinish?.()
        }, totalMs)
        activeTimersRef.current.push(timerId)
      }
    },
    [],
  )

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

  const lifetime = useRef<AbortController | null>(null)
  useLayoutEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    const holds = activeHoldsRef.current
    const waiters = holdReleaseCallbacksRef.current
    return () => {
      controller.abort()
      holds.clear()
      waiters.splice(0).forEach((release) => release())
    }
  }, [])

  const awaitSettledDestination = useCallback(async () => {
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted) return false
    for (let pass = 0; pass < 4; pass++) {
      const capturedPromise = preloadPromiseRef.current
      await Promise.all([capturedPromise, waitForActiveHolds()])
      if (signal.aborted) return false
      if (capturedPromise === preloadPromiseRef.current && activeHoldsRef.current.size === 0) {
        break
      }
    }
    await waitTwoFrames(signal)
    return !signal.aborted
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
          const isStillPreNavCover =
            curtainPhaseRef.current === 'covering' && !hasNavigatedInCoverRef.current

          if (
            isStillPreNavCover &&
            pendingNavRef.current?.destPath === destPath &&
            !beforeNavigate
          ) {
            return
          }

          if (nextScene !== prevSceneRef.current) {
            handledTargetSceneRef.current = nextScene
          }
          setTargetScene(nextScene)
          const nextPreload = preloadRouteForPath(destPath)
          preloadPromiseRef.current = Promise.allSettled([
            preloadPromiseRef.current,
            nextPreload,
          ]).then(() => undefined)

          if (isStillPreNavCover) {
            updateCustomStatus(null)
            pendingNavRef.current = { to, options, destPath }
            return
          }

          // Already closed (holding or covering past initial navigate): redirect cleanly in place
          void (async () => {
            if (beforeNavigate) {
              try {
                await beforeNavigate()
              } catch {
                // Ensure transition recovers cleanly
              }
            }
            navigateRef.current(to, routerOptions)
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }
          })()
          return
        }

        const isSameScene = nextScene === prevSceneRef.current && !forceCurtain && !currentlyHeld
        if (isSameScene || prefersReducedMotion()) {
          if (nextScene !== prevSceneRef.current) {
            handledTargetSceneRef.current = nextScene
          }
          void (async () => {
            if (beforeNavigate) {
              try {
                await beforeNavigate()
              } catch {
                // Continue navigation cleanly
              }
            }
            navigateRef.current(to, routerOptions)
          })()
          return
        }

        wasClosedBeforeCoverRef.current = curtainPhaseRef.current === 'revealing'
        hasNavigatedInCoverRef.current = false
        handledTargetSceneRef.current = nextScene !== prevSceneRef.current ? nextScene : null
        stopActiveMotion()
        revealEntryModeRef.current = 'from-cover'
        updateCustomStatus(null)
        preloadPromiseRef.current = preloadRouteForPath(destPath)
        pendingNavRef.current = { to, options, destPath }
        setTargetScene(nextScene)
        setPhase('covering')
        setTransitionRun((n) => n + 1)
      },

      acquireHold: (key: string, statusText?: string) => {
        activeHoldsRef.current.set(key, statusText)
        if (statusText) {
          updateCustomStatus(statusText)
        }
        if (curtainPhaseRef.current === 'idle' || curtainPhaseRef.current === 'revealing') {
          stopActiveMotion()
          hasNavigatedInCoverRef.current = false
          revealEntryModeRef.current = 'from-cover'
          setPhase('holding')
          setTransitionRun((n) => n + 1)
        }
      },

      releaseHold: (key: string) => {
        if (!activeHoldsRef.current.has(key)) return
        activeHoldsRef.current.delete(key)

        const remainingStatus = Array.from(activeHoldsRef.current.values()).find(Boolean) ?? null
        if (remainingStatus) {
          updateCustomStatus(remainingStatus)
        }
        notifyHoldWaiters()

        if (activeHoldsRef.current.size === 0 && curtainPhaseRef.current === 'holding') {
          void (async () => {
            if (!(await awaitSettledDestination())) return
            if (activeHoldsRef.current.size === 0 && curtainPhaseRef.current === 'holding') {
              revealEntryModeRef.current = 'from-cover'
              setPhase('revealing')
              setTransitionRun((n) => n + 1)
            }
          })()
        }
      },
    }),
    [
      awaitSettledDestination,
      notifyHoldWaiters,
      pathname,
      setPhase,
      stopActiveMotion,
      updateCustomStatus,
    ],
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

    if (handledTargetSceneRef.current === scene) {
      handledTargetSceneRef.current = null
      return
    }
    handledTargetSceneRef.current = null

    if (curtainPhaseRef.current === 'covering' || curtainPhaseRef.current === 'holding') {
      setTargetScene(scene)
      preloadPromiseRef.current = Promise.allSettled([
        preloadPromiseRef.current,
        preloadRouteForPath(pathname),
      ]).then(() => undefined)
      return
    }

    if (prefersReducedMotion()) {
      setPhase('idle')
      return
    }

    revealEntryModeRef.current = 'from-external'
    setTargetScene(scene)
    updateCustomStatus(null)
    preloadPromiseRef.current = preloadRouteForPath(pathname)
    setPhase('revealing')
    setTransitionRun((n) => n + 1)
  }, [scene, pathname, setPhase, updateCustomStatus])

  useLayoutEffect(() => {
    const curtain = curtainRef.current
    const topPanel = topPanelRef.current
    const bottomPanel = bottomPanelRef.current
    const centerSeam = centerSeamRef.current
    if (curtainPhase === 'idle' || !curtain || !topPanel || !bottomPanel) return

    let cancelled = false
    const isCancelled = () => cancelled
    const interiorNodes = [
      brandRef.current,
      topMetaRef.current,
      metaRef.current,
      counterRef.current,
    ].filter((node): node is HTMLDivElement => Boolean(node))

    stopActiveMotion()

    if (curtainPhase === 'holding') {
      if (progressStateRef.current.value < 15) {
        syncProgressDom(18)
      }
      curtain.style.pointerEvents = 'auto'
      curtain.style.opacity = '1'
      curtain.style.transform = ''
      setElementPose(topPanel, { yPercent: 0, opacity: 1 })
      setElementPose(bottomPanel, { yPercent: 0, opacity: 1 })
      setElementPose(centerSeam, { scaleX: 1, opacity: 1 })
      for (const node of interiorNodes) {
        setElementPose(node, { yPx: 0, opacity: 1 })
      }
      startProgressTween(
        progressStateRef.current.value,
        Math.max(progressStateRef.current.value, 78),
        900,
        easeOutQuadFn,
      )
      return () => {
        cancelled = true
        stopActiveMotion()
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
            hasNavigatedInCoverRef.current = true
            navigateRef.current(pending.to, routerOptions)
          }
          if (!cancelled) setPhase('idle')
        })()
        return () => {
          cancelled = true
        }
      }

      curtain.style.pointerEvents = 'auto'
      curtain.style.opacity = '1'
      curtain.style.transform = ''

      if (!wasClosedBeforeCoverRef.current) {
        syncProgressDom(0)
        setElementPose(topPanel, { yPercent: -102, opacity: 1 })
        setElementPose(bottomPanel, { yPercent: 102, opacity: 1 })
        setElementPose(centerSeam, { scaleX: 0.92, opacity: 0 })
        setElementPose(brandRef.current, { opacity: 0, yPx: -8 })
        setElementPose(topMetaRef.current, { opacity: 0, yPx: -8 })
        setElementPose(metaRef.current, { opacity: 0, yPx: 10 })
        setElementPose(counterRef.current, { opacity: 0, yPx: 10 })
      } else {
        wasClosedBeforeCoverRef.current = false
      }

      const startTop = topPanel.style.transform || 'translate3d(0, -102%, 0)'
      const startBottom = bottomPanel.style.transform || 'translate3d(0, 102%, 0)'

      animateNode(
        topPanel,
        [{ transform: startTop }, { transform: 'translate3d(0, 0%, 0)' }],
        { durationMs: 420, easing: EASE_CURTAIN },
        isCancelled,
        () => {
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
              hasNavigatedInCoverRef.current = true
              navigateRef.current(pending.to, routerOptions)
            }
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
            }
            if (!(await awaitSettledDestination())) return
            if (cancelled) return
            revealEntryModeRef.current = 'from-cover'
            if (curtainPhaseRef.current === 'covering') {
              setPhase('revealing')
            }
          })()
        },
      )

      animateNode(
        bottomPanel,
        [{ transform: startBottom }, { transform: 'translate3d(0, 0%, 0)' }],
        { durationMs: 420, easing: EASE_CURTAIN },
        isCancelled,
      )

      if (centerSeam) {
        animateNode(
          centerSeam,
          [
            {
              opacity: centerSeam.style.opacity || '0',
              transform: centerSeam.style.transform || 'scaleX(0.92)',
            },
            { opacity: '1', transform: 'scaleX(1)' },
          ],
          { durationMs: 280, delayMs: 120, easing: EASE_OUT_QUAD },
          isCancelled,
        )
      }

      startProgressTween(progressStateRef.current.value, 76, 420, easeOutQuadFn)

      interiorNodes.forEach((node, idx) => {
        const fromTransform = node.style.transform || 'translate3d(0, 0px, 0)'
        animateNode(
          node,
          [
            { opacity: node.style.opacity || '0', transform: fromTransform },
            { opacity: '1', transform: 'translate3d(0, 0px, 0)' },
          ],
          { durationMs: 280, delayMs: 85 + idx * 30, easing: EASE_EDITORIAL },
          isCancelled,
        )
      })

      return () => {
        cancelled = true
        stopActiveMotion()
      }
    }

    if (curtainPhase === 'revealing') {
      curtain.style.pointerEvents = 'none'
      setElementPose(topPanel, { yPercent: 0, opacity: 1 })
      setElementPose(bottomPanel, { yPercent: 0, opacity: 1 })
      setElementPose(centerSeam, { scaleX: 1, opacity: 1 })

      if (prefersReducedMotion()) {
        curtain.style.opacity = '1'
        animateNode(
          curtain,
          [{ opacity: '1' }, { opacity: '0' }],
          { durationMs: 160, easing: EASE_OUT_QUAD },
          isCancelled,
          () => setPhase('idle'),
        )
        return () => {
          cancelled = true
          stopActiveMotion()
        }
      }

      const isExternal = revealEntryModeRef.current === 'from-external'
      if (isExternal) {
        syncProgressDom(64)
        curtain.style.opacity = '0'
      } else {
        curtain.style.opacity = '1'
      }
      curtain.style.transform = ''

      for (const node of interiorNodes) {
        setElementPose(node, { yPx: 0, opacity: 1 })
      }

      const liftStartMs = isExternal ? 180 : 60
      if (isExternal) {
        animateNode(
          curtain,
          [{ opacity: '0' }, { opacity: '1' }],
          { durationMs: 120, easing: EASE_OUT_QUAD },
          isCancelled,
        )
      }

      startProgressTween(progressStateRef.current.value, 100, liftStartMs + 130, easeOutExpoFn)

      interiorNodes.forEach((node) => {
        animateNode(
          node,
          [
            { opacity: '1', transform: 'translate3d(0, 0px, 0)' },
            { opacity: '0', transform: 'translate3d(0, -8px, 0)' },
          ],
          {
            durationMs: 180,
            delayMs: Math.max(0, liftStartMs - 20),
            easing: EASE_EDITORIAL,
          },
          isCancelled,
        )
      })

      if (centerSeam) {
        animateNode(
          centerSeam,
          [
            { opacity: '1', transform: 'scaleX(1)' },
            { opacity: '0', transform: 'scaleX(1.35)' },
          ],
          { durationMs: 200, delayMs: Math.max(0, liftStartMs - 10), easing: EASE_EDITORIAL },
          isCancelled,
        )
      }

      animateNode(
        topPanel,
        [{ transform: 'translate3d(0, 0%, 0)' }, { transform: 'translate3d(0, -102%, 0)' }],
        { durationMs: 540, delayMs: liftStartMs, easing: EASE_CURTAIN },
        isCancelled,
        () => {
          syncProgressDom(0)
          updateCustomStatus(null)
          hasNavigatedInCoverRef.current = false
          setPhase('idle')
        },
      )

      animateNode(
        bottomPanel,
        [{ transform: 'translate3d(0, 0%, 0)' }, { transform: 'translate3d(0, 102%, 0)' }],
        { durationMs: 540, delayMs: liftStartMs, easing: EASE_CURTAIN },
        isCancelled,
      )

      return () => {
        cancelled = true
        stopActiveMotion()
      }
    }
  }, [
    animateNode,
    awaitSettledDestination,
    curtainPhase,
    setPhase,
    startProgressTween,
    stopActiveMotion,
    syncProgressDom,
    transitionRun,
    updateCustomStatus,
  ])

  if (curtainPhase === 'idle') {
    return null
  }

  return (
    <VyoraCurtainChrome
      splitMode
      containerRef={curtainRef}
      topPanelRef={topPanelRef}
      bottomPanelRef={bottomPanelRef}
      centerSeamRef={centerSeamRef}
      topBrandRef={brandRef}
      topMetaRef={topMetaRef}
      cornerMetaRef={metaRef}
      cornerCounterRef={counterRef}
      percentTextRef={percentTextRef}
      progressBarRef={barRef}
      statusText={customStatus || SCENE_STATUS[targetScene]}
      zIndexClass="z-9980 pointer-events-auto"
      ariaHidden={true}
    />
  )
})

export default SceneTransitionCurtain
