import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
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
  contentLayerRef?: RefObject<HTMLDivElement | null>
}

type CurtainPhase = 'idle' | 'covering' | 'holding' | 'revealing'

interface PendingNavRequest {
  to: To
  options?: SceneNavigateOptions
  destPath: string
}

interface SavedInlineStyles {
  el: HTMLElement
  transform: string
  transformOrigin: string
  opacity: string
  willChange: string
}

interface InterruptedPose {
  curtainTransform: string
  stageTransform: string
  scrimOpacity: string
  brandOpacity: string
  brandTransform: string
  metaOpacity: string
  metaTransform: string
  counterOpacity: string
  counterTransform: string
}

const EASE_CURTAIN_IN = 'cubic-bezier(0.76, 0, 0.24, 1)'
const EASE_CURTAIN_OUT = 'cubic-bezier(0.78, 0, 0.14, 1)'
const EASE_SCENE_RECESS = 'cubic-bezier(0.22, 0.61, 0.36, 1)'
const EASE_SCENE_SETTLE = 'cubic-bezier(0.16, 1, 0.3, 1)'
const EASE_EDITORIAL = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_SCRIM = 'cubic-bezier(0.32, 0.72, 0, 1)'
const EASE_OUT_QUAD = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'

const easeOutQuadFn = (t: number) => 1 - (1 - t) * (1 - t)
const easeOutExpoFn = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

interface ElementPose {
  yPercent?: number
  yPx?: number
  scale?: number
  opacity?: number
}

function setElementPose(el: Element | null, pose: ElementPose) {
  if (!el || !('style' in el)) return
  const styled = el as HTMLElement | SVGElement
  if (pose.yPercent !== undefined && pose.scale !== undefined) {
    styled.style.transform = `translate3d(0, ${pose.yPercent}%, 0) scale(${pose.scale})`
  } else if (pose.yPx !== undefined && pose.scale !== undefined) {
    styled.style.transform = `translate3d(0, ${pose.yPx}px, 0) scale(${pose.scale})`
  } else if (pose.yPercent !== undefined) {
    styled.style.transform = `translate3d(0, ${pose.yPercent}%, 0)`
  } else if (pose.yPx !== undefined) {
    styled.style.transform = `translate3d(0, ${pose.yPx}px, 0)`
  } else if (pose.scale !== undefined) {
    styled.style.transform = `scale(${pose.scale})`
  }
  if (pose.opacity !== undefined) {
    styled.style.opacity = String(pose.opacity)
  }
}

function applyKeyframeToElement(el: Element, frame: Keyframe) {
  if (!('style' in el)) return
  const styled = el as HTMLElement | SVGElement
  if (frame.transform !== undefined) {
    styled.style.transform = String(frame.transform)
  }
  if (frame.opacity !== undefined) {
    styled.style.opacity = String(frame.opacity)
  }
}

function readComputedTransform(el: Element | null, fallback: string): string {
  if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return fallback
  }
  const value = window.getComputedStyle(el).transform
  if (value && value !== 'none') return value
  return (el as HTMLElement).style.transform || fallback
}

function readComputedOpacity(el: Element | null, fallback: string): string {
  if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return fallback
  }
  const value = window.getComputedStyle(el).opacity
  return value || (el as HTMLElement).style.opacity || fallback
}

function resolveSceneTargets(
  contentEl: HTMLDivElement | null | undefined,
  phase: 'covering' | 'revealing',
): Array<{ el: HTMLElement; origin: string }> {
  if (!contentEl || typeof window === 'undefined') return []
  if (phase === 'revealing' || window.scrollY <= 2) {
    return [{ el: contentEl, origin: '50% 50%' }]
  }

  // Avoid creating a transform containing block above position:fixed headers while scrolled.
  const candidates = Array.from(contentEl.querySelectorAll<HTMLElement>('main, footer'))
  const topLevel = candidates.filter(
    (node) => !candidates.some((other) => other !== node && other.contains(node)),
  )
  return topLevel.map((el) => {
    const originY = window.innerHeight * 0.5 - el.getBoundingClientRect().top
    return { el, origin: `50% ${originY.toFixed(1)}px` }
  })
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
 * Minimal cross-scene transition veil matching the exact quiet luxury visual language
 * of `VyoraLoader`: bare 00–100 counter, drawn V emblem, dual-pass 1px hairline rule,
 * counter-parallax aperture stage, and depth-scaled outgoing/incoming scenes.
 * Uses native WAAPI + requestAnimationFrame so GSAP/Lenis remain isolated to the landing bundle.
 */
export const SceneTransitionCurtain = forwardRef<
  SceneTransitionCurtainHandle,
  SceneTransitionCurtainProps
>(function SceneTransitionCurtain({ scene, pathname, contentLayerRef }, ref) {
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
  const interruptedPoseRef = useRef<InterruptedPose | null>(null)
  const hasNavigatedInCoverRef = useRef(false)
  const handledTargetSceneRef = useRef<ActiveScene | null>(null)
  const progressStateRef = useRef({ value: 0 })
  const savedSceneStylesRef = useRef<SavedInlineStyles[]>([])

  const scrimRef = useRef<HTMLDivElement>(null)
  const curtainRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const edgeRuleRef = useRef<HTMLDivElement>(null)
  const markWrapRef = useRef<HTMLDivElement>(null)
  const markGlowRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const markStrokeRef = useRef<SVGPathElement>(null)
  const markFillRef = useRef<SVGPathElement>(null)
  const metaRef = useRef<HTMLDivElement>(null)
  const counterRef = useRef<HTMLDivElement>(null)
  const percentTextRef = useRef<HTMLSpanElement>(null)
  const progressLeadRef = useRef<HTMLDivElement>(null)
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
    setCustomStatus(next)
  }, [])

  const restoreSceneTargets = useCallback(() => {
    const saved = savedSceneStylesRef.current.splice(0)
    for (const item of saved) {
      item.el.style.transform = item.transform
      item.el.style.transformOrigin = item.transformOrigin
      item.el.style.opacity = item.opacity
      item.el.style.willChange = item.willChange
    }
  }, [])

  const captureSceneTargets = useCallback(
    (phase: 'covering' | 'revealing'): HTMLElement[] => {
      restoreSceneTargets()
      const targets = resolveSceneTargets(contentLayerRef?.current, phase)
      const elements: HTMLElement[] = []
      for (const { el, origin } of targets) {
        savedSceneStylesRef.current.push({
          el,
          transform: el.style.transform,
          transformOrigin: el.style.transformOrigin,
          opacity: el.style.opacity,
          willChange: el.style.willChange,
        })
        el.style.transformOrigin = origin
        el.style.willChange = 'transform, opacity'
        elements.push(el)
      }
      return elements
    },
    [contentLayerRef, restoreSceneTargets],
  )

  const syncProgressDom = useCallback((pct: number) => {
    const clamped = Math.min(100, Math.max(0, pct))
    const ratio = clamped / 100
    const leadPct = clamped <= 0 ? 0 : clamped >= 100 ? 100 : Math.min(100, clamped + 8)
    const leadRatio = leadPct / 100
    progressStateRef.current.value = clamped
    if (percentTextRef.current) {
      percentTextRef.current.textContent = String(Math.round(clamped)).padStart(2, '0')
    }
    if (progressLeadRef.current) {
      progressLeadRef.current.style.transform = `scaleX(${leadRatio.toFixed(4)})`
    }
    if (barRef.current) {
      barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`
    }
    if (markStrokeRef.current) {
      const strokeRatio = Math.min(1, ratio / 0.88)
      markStrokeRef.current.style.strokeDashoffset = (1 - strokeRatio).toFixed(4)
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
      let startTime: number | null = null
      const step = (now: number) => {
        if (startTime === null) startTime = now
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
      el: Element | null,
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
      restoreSceneTargets()
    }
  }, [restoreSceneTargets])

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
        if (wasClosedBeforeCoverRef.current) {
          // Snapshot live compositor transforms before cancelling active WAAPI animations.
          interruptedPoseRef.current = {
            curtainTransform: readComputedTransform(curtainRef.current, 'translate3d(0, 0%, 0)'),
            stageTransform: readComputedTransform(stageRef.current, 'translate3d(0, 0%, 0)'),
            scrimOpacity: readComputedOpacity(scrimRef.current, '0'),
            brandOpacity: readComputedOpacity(brandRef.current, '0'),
            brandTransform: readComputedTransform(brandRef.current, 'translate3d(0, 0px, 0)'),
            metaOpacity: readComputedOpacity(metaRef.current, '0'),
            metaTransform: readComputedTransform(metaRef.current, 'translate3d(0, 0px, 0)'),
            counterOpacity: readComputedOpacity(counterRef.current, '0'),
            counterTransform: readComputedTransform(counterRef.current, 'translate3d(0, 0px, 0)'),
          }
        } else {
          interruptedPoseRef.current = null
        }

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
          interruptedPoseRef.current = null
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
      restoreSceneTargets()
      setPhase('idle')
      return
    }

    interruptedPoseRef.current = null
    revealEntryModeRef.current = 'from-external'
    setTargetScene(scene)
    updateCustomStatus(null)
    preloadPromiseRef.current = preloadRouteForPath(pathname)
    setPhase('revealing')
    setTransitionRun((n) => n + 1)
  }, [scene, pathname, restoreSceneTargets, setPhase, updateCustomStatus])

  useLayoutEffect(() => {
    const curtain = curtainRef.current
    if (curtainPhase === 'idle' || !curtain) return

    let cancelled = false
    const isCancelled = () => cancelled
    const scrim = scrimRef.current
    const stage = stageRef.current
    const edgeRule = edgeRuleRef.current
    const markWrap = markWrapRef.current
    const markGlow = markGlowRef.current
    const interiorNodes = [brandRef.current, metaRef.current, counterRef.current].filter(
      (node): node is HTMLDivElement => Boolean(node),
    )

    stopActiveMotion()

    if (curtainPhase === 'holding') {
      restoreSceneTargets()
      if (progressStateRef.current.value < 15) {
        syncProgressDom(18)
      }
      curtain.style.pointerEvents = 'auto'
      setElementPose(scrim, { opacity: 1 })
      setElementPose(curtain, { yPercent: 0, opacity: 1 })
      setElementPose(stage, { yPercent: 0, opacity: 1 })
      setElementPose(edgeRule, { opacity: 0.25 })
      setElementPose(markWrap, { scale: 1, opacity: 1 })
      setElementPose(markGlow, { opacity: 0, scale: 0.84 })
      setElementPose(markStrokeRef.current, { opacity: 1 })
      setElementPose(markFillRef.current, { opacity: 0, scale: 0.96 })
      for (const node of interiorNodes) {
        setElementPose(node, { yPx: 0, opacity: 1 })
      }
      startProgressTween(
        progressStateRef.current.value,
        Math.max(progressStateRef.current.value, 84),
        1100,
        easeOutQuadFn,
      )
      return () => {
        cancelled = true
        stopActiveMotion()
      }
    }

    if (curtainPhase === 'covering') {
      if (prefersReducedMotion()) {
        restoreSceneTargets()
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

      const interrupted = interruptedPoseRef.current
      interruptedPoseRef.current = null
      wasClosedBeforeCoverRef.current = false

      curtain.style.pointerEvents = 'auto'
      curtain.style.opacity = '1'

      if (!interrupted) {
        syncProgressDom(0)
        setElementPose(scrim, { opacity: 0 })
        setElementPose(curtain, { yPercent: 100, opacity: 1 })
        setElementPose(stage, { yPercent: -24, opacity: 1 })
        setElementPose(edgeRule, { opacity: 0.9 })
        setElementPose(markWrap, { scale: 0.92, opacity: 1 })
        setElementPose(markGlow, { opacity: 0, scale: 0.84 })
        setElementPose(markStrokeRef.current, { opacity: 1 })
        setElementPose(markFillRef.current, { opacity: 0, scale: 0.96 })
        setElementPose(brandRef.current, { opacity: 0, yPx: 10 })
        setElementPose(metaRef.current, { opacity: 0, yPx: 10 })
        setElementPose(counterRef.current, { opacity: 0, yPx: 12 })
      } else {
        setElementPose(markStrokeRef.current, { opacity: 1 })
        setElementPose(markFillRef.current, { opacity: 0, scale: 0.96 })
        setElementPose(markGlowRef.current, { opacity: 0, scale: 0.84 })
      }

      const startCurtainTransform = interrupted?.curtainTransform || 'translate3d(0, 100%, 0)'
      const startStageTransform = interrupted?.stageTransform || 'translate3d(0, -24%, 0)'
      const startScrimOpacity = interrupted?.scrimOpacity || '0'

      animateNode(
        scrim,
        [{ opacity: startScrimOpacity }, { opacity: '1' }],
        { durationMs: 420, easing: EASE_SCRIM },
        isCancelled,
      )

      animateNode(
        edgeRule,
        [{ opacity: '0.9' }, { opacity: '0.28' }],
        { durationMs: 480, easing: EASE_CURTAIN_IN },
        isCancelled,
      )

      // Subtle architectural recess on the outgoing scene behind the rising veil
      if (!interrupted) {
        const outgoingTargets = captureSceneTargets('covering')
        for (const el of outgoingTargets) {
          animateNode(
            el,
            [
              { transform: 'translate3d(0, 0px, 0) scale(1)', opacity: '1' },
              { transform: 'translate3d(0, -34px, 0) scale(0.968)', opacity: '0.55' },
            ],
            { durationMs: 480, easing: EASE_SCENE_RECESS },
            isCancelled,
          )
        }
      }

      // Inner editorial stage counter-drifts inside the moving veil like an optical aperture
      animateNode(
        stage,
        [{ transform: startStageTransform }, { transform: 'translate3d(0, 0%, 0)' }],
        { durationMs: 480, easing: EASE_CURTAIN_IN },
        isCancelled,
      )

      animateNode(
        markWrap,
        [{ transform: 'scale(0.92)' }, { transform: 'scale(1)' }],
        { durationMs: 520, delayMs: 60, easing: EASE_SCENE_SETTLE },
        isCancelled,
      )

      animateNode(
        curtain,
        [{ transform: startCurtainTransform }, { transform: 'translate3d(0, 0%, 0)' }],
        { durationMs: 480, easing: EASE_CURTAIN_IN },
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
            // Clear outgoing transform styles under the opaque curtain so the incoming scene mounts clean
            restoreSceneTargets()
            if (!(await awaitSettledDestination())) return
            if (cancelled) return
            revealEntryModeRef.current = 'from-cover'
            if (curtainPhaseRef.current === 'covering') {
              setPhase('revealing')
            }
          })()
        },
      )

      startProgressTween(progressStateRef.current.value, 78, 480, easeOutQuadFn)

      const interruptedInterior = interrupted
        ? [
            { opacity: interrupted.brandOpacity, transform: interrupted.brandTransform },
            { opacity: interrupted.metaOpacity, transform: interrupted.metaTransform },
            { opacity: interrupted.counterOpacity, transform: interrupted.counterTransform },
          ]
        : null

      interiorNodes.forEach((node, idx) => {
        const fromPose = interruptedInterior?.[idx]
        const fromOpacity = fromPose?.opacity || node.style.opacity || '0'
        const fromTransform =
          fromPose?.transform || node.style.transform || 'translate3d(0, 10px, 0)'
        animateNode(
          node,
          [
            { opacity: fromOpacity, transform: fromTransform },
            { opacity: '1', transform: 'translate3d(0, 0px, 0)' },
          ],
          { durationMs: 340, delayMs: 95 + idx * 40, easing: EASE_EDITORIAL },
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
      setElementPose(curtain, { yPercent: 0, opacity: 1 })
      setElementPose(stage, { yPercent: 0, opacity: 1 })
      setElementPose(markWrap, { scale: 1, opacity: 1 })
      setElementPose(markStrokeRef.current, { opacity: 1 })

      if (prefersReducedMotion()) {
        restoreSceneTargets()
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
        setElementPose(scrim, { opacity: 0 })
      } else {
        curtain.style.opacity = '1'
        setElementPose(scrim, { opacity: 1 })
      }

      for (const node of interiorNodes) {
        setElementPose(node, { yPx: 0, opacity: 1 })
      }

      const liftStartMs = isExternal ? 200 : 130
      if (isExternal) {
        animateNode(
          scrim,
          [{ opacity: '0' }, { opacity: '1' }],
          { durationMs: 120, easing: EASE_OUT_QUAD },
          isCancelled,
        )
        animateNode(
          curtain,
          [{ opacity: '0' }, { opacity: '1' }],
          { durationMs: 120, easing: EASE_OUT_QUAD },
          isCancelled,
        )
      }

      startProgressTween(progressStateRef.current.value, 100, liftStartMs + 160, easeOutExpoFn)

      // Signature subtle fill beat matching VyoraLoader with whisper accent halo bloom
      animateNode(
        markFillRef.current,
        [
          { opacity: '0', transform: 'scale(0.95)' },
          { opacity: '1', transform: 'scale(1)', offset: 0.48 },
          { opacity: '0', transform: 'scale(0.98)' },
        ],
        { durationMs: Math.max(320, liftStartMs + 200), easing: EASE_EDITORIAL },
        isCancelled,
      )

      animateNode(
        markGlow,
        [
          { opacity: '0', transform: 'scale(0.84)' },
          { opacity: '0.24', transform: 'scale(1.04)', offset: 0.45 },
          { opacity: '0', transform: 'scale(1.16)' },
        ],
        { durationMs: 420, easing: EASE_EDITORIAL },
        isCancelled,
      )

      animateNode(
        edgeRule,
        [{ opacity: '0.25' }, { opacity: '0.85' }],
        { durationMs: 240, delayMs: liftStartMs, easing: EASE_EDITORIAL },
        isCancelled,
      )

      interiorNodes.forEach((node) => {
        animateNode(
          node,
          [
            { opacity: '1', transform: 'translate3d(0, 0px, 0)' },
            { opacity: '0', transform: 'translate3d(0, -12px, 0)' },
          ],
          {
            durationMs: 210,
            delayMs: Math.max(0, liftStartMs - 10),
            easing: EASE_EDITORIAL,
          },
          isCancelled,
        )
      })

      animateNode(
        markStrokeRef.current,
        [{ opacity: '1' }, { opacity: '0' }],
        { durationMs: 210, delayMs: Math.max(0, liftStartMs - 10), easing: EASE_EDITORIAL },
        isCancelled,
      )

      // Incoming scene glides smoothly forward underneath the peeling veil (scrollY is 0 here)
      const incomingTargets = captureSceneTargets('revealing')
      const incomingOffsetY = isExternal ? 32 : 42
      const incomingScale = isExternal ? 1.018 : 1.022
      const incomingOpacity = isExternal ? '0.88' : '0.82'

      let pendingCompletions = 1 + incomingTargets.length
      const finishReveal = () => {
        if (cancelled) return
        pendingCompletions -= 1
        if (pendingCompletions > 0) return
        restoreSceneTargets()
        syncProgressDom(0)
        updateCustomStatus(null)
        hasNavigatedInCoverRef.current = false
        setPhase('idle')
      }

      for (const el of incomingTargets) {
        setElementPose(el, { yPx: incomingOffsetY, scale: incomingScale })
        el.style.opacity = incomingOpacity
        animateNode(
          el,
          [
            {
              transform: `translate3d(0, ${incomingOffsetY}px, 0) scale(${incomingScale})`,
              opacity: incomingOpacity,
            },
            { transform: 'translate3d(0, 0px, 0) scale(1)', opacity: '1' },
          ],
          { durationMs: 660, delayMs: liftStartMs + 75, easing: EASE_SCENE_SETTLE },
          isCancelled,
          finishReveal,
        )
      }

      // Fade scrim softly beneath the rising veil
      animateNode(
        scrim,
        [{ opacity: '1' }, { opacity: '0' }],
        { durationMs: 560, delayMs: liftStartMs + 100, easing: EASE_SCRIM },
        isCancelled,
      )

      // Counter-drift editorial stage downward inside the lifting veil for aperture parallax
      animateNode(
        stage,
        [{ transform: 'translate3d(0, 0%, 0)' }, { transform: 'translate3d(0, 22%, 0)' }],
        { durationMs: 620, delayMs: liftStartMs + 40, easing: EASE_CURTAIN_OUT },
        isCancelled,
      )

      // Glide single full-screen veil cleanly upward off the destination scene
      animateNode(
        curtain,
        [{ transform: 'translate3d(0, 0%, 0)' }, { transform: 'translate3d(0, -100%, 0)' }],
        { durationMs: 620, delayMs: liftStartMs + 40, easing: EASE_CURTAIN_OUT },
        isCancelled,
        finishReveal,
      )

      return () => {
        cancelled = true
        stopActiveMotion()
      }
    }
  }, [
    animateNode,
    awaitSettledDestination,
    captureSceneTargets,
    curtainPhase,
    restoreSceneTargets,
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
      containerRef={curtainRef}
      scrimRef={scrimRef}
      stageRef={stageRef}
      edgeRuleRef={edgeRuleRef}
      markWrapRef={markWrapRef}
      markGlowRef={markGlowRef}
      topBrandRef={brandRef}
      markStrokeRef={markStrokeRef}
      markFillRef={markFillRef}
      cornerMetaRef={metaRef}
      cornerCounterRef={counterRef}
      percentTextRef={percentTextRef}
      progressLeadRef={progressLeadRef}
      progressBarRef={barRef}
      statusText={customStatus || SCENE_STATUS[targetScene]}
      zIndexClass="z-9980 pointer-events-auto"
      ariaHidden={true}
    />
  )
})

export default SceneTransitionCurtain
