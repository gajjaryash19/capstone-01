import { useEffect, useRef, useState } from 'react'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { prefersReducedMotion } from '@/lib/motion/device'

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], [role="menuitem"], [role="tab"], summary, select, label[for], [data-cursor="pointer"], [data-cursor-label]'
const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]'

/**
 * Minimal Stage-only custom cursor built purely on theme tokens (`--foreground`, `--background`, `--accent`).
 * Strictly disabled inside `/app/*` (`activeScene === 'ambient'`) so workspace tables, charts, and inputs
 * keep crisp native OS cursors.
 * Features a zero-lag 6px pointer dot, a weighted (0.16 lerp) translucent halo ring that expands into
 * a soft focus lens on interactive controls, and a clean Satoshi contextual label capsule.
 */
export function CustomCursor() {
  const activeScene = useExperienceStore((s) => s.activeScene)
  const isStageScene = activeScene !== 'ambient'

  const [finePointer, setFinePointer] = useState(false)
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)

  const enabled = finePointer && isStageScene

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return

    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const sync = () => setFinePointer(mq.matches)
    sync()

    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('has-custom-cursor')
      return
    }

    const dot = dotRef.current
    const ring = ringRef.current
    const labelBadge = labelRef.current
    if (!dot || !ring) return

    document.documentElement.classList.add('has-custom-cursor')

    let hoverMode: 'default' | 'interactive' | 'text' = 'default'
    let activeLabel = ''
    let inDarkIsland = false
    let reducedMotion = prefersReducedMotion()
    let targetX = -100
    let targetY = -100
    let ringX = -100
    let ringY = -100
    let currentRingScale = 1
    let targetRingScale = 1
    let isVisible = false
    let isHiddenZone = false
    let isPressed = false
    let rafId: number | null = null

    const applyTokens = () => {
      const ink = inDarkIsland ? '#fafafa' : 'var(--foreground)'
      const surface = inDarkIsland ? '#040405' : 'var(--background)'
      const accent = inDarkIsland ? '#a4b7ff' : 'var(--accent)'

      dot.style.backgroundColor = hoverMode === 'interactive' ? accent : ink
      if (hoverMode === 'interactive' || activeLabel) {
        ring.style.borderColor = inDarkIsland
          ? 'rgba(164, 183, 255, 0.55)'
          : 'color-mix(in srgb, var(--accent) 55%, transparent)'
        ring.style.backgroundColor = inDarkIsland
          ? 'rgba(164, 183, 255, 0.08)'
          : 'color-mix(in srgb, var(--accent) 8%, transparent)'
      } else {
        ring.style.borderColor = inDarkIsland
          ? 'rgba(250, 250, 250, 0.24)'
          : 'color-mix(in srgb, var(--foreground) 24%, transparent)'
        ring.style.backgroundColor = 'transparent'
      }

      if (labelBadge) {
        labelBadge.style.backgroundColor = ink
        labelBadge.style.color = surface
      }
    }

    applyTokens()
    dot.style.opacity = '0'
    ring.style.opacity = '0'
    dot.style.transform = 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(1)'
    ring.style.transform = 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(1)'
    if (labelBadge) {
      labelBadge.style.opacity = '0'
      labelBadge.style.transform =
        'translate3d(-100px, -100px, 0) translate(16px, -50%) scale(0.92)'
    }

    const updateTargetRingScale = () => {
      if (isPressed) {
        targetRingScale = hoverMode === 'interactive' ? 1.1 : 0.78
      } else if (activeLabel) {
        targetRingScale = 1.45
      } else if (hoverMode === 'interactive') {
        targetRingScale = 1.38
      } else if (hoverMode === 'text') {
        targetRingScale = 0.45
      } else {
        targetRingScale = 1
      }
    }

    const applyDotImmediate = () => {
      const dotScale = isPressed
        ? 0.75
        : hoverMode === 'interactive'
          ? 0.65
          : hoverMode === 'text'
            ? 0.6
            : 1
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(${dotScale})`
    }

    const applyRingTransform = () => {
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${currentRingScale})`
      if (labelBadge && activeLabel) {
        labelBadge.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(22px, -50%) scale(1)`
      }
    }

    const syncVisibility = () => {
      if (!isVisible || isHiddenZone) {
        dot.style.opacity = '0'
        ring.style.opacity = '0'
        if (labelBadge) labelBadge.style.opacity = '0'
        return
      }
      dot.style.opacity = hoverMode === 'text' ? '0.35' : '1'
      ring.style.opacity = hoverMode === 'text' ? '0.28' : '1'
      if (labelBadge) {
        labelBadge.style.opacity = activeLabel ? '1' : '0'
      }
    }

    const tick = () => {
      if (reducedMotion) {
        ringX = targetX
        ringY = targetY
        currentRingScale = targetRingScale
        applyRingTransform()
        rafId = null
        return
      }

      ringX += (targetX - ringX) * 0.16
      ringY += (targetY - ringY) * 0.16
      currentRingScale += (targetRingScale - currentRingScale) * 0.18

      applyRingTransform()

      const settled =
        Math.abs(targetX - ringX) < 0.08 &&
        Math.abs(targetY - ringY) < 0.08 &&
        Math.abs(targetRingScale - currentRingScale) < 0.005

      if (settled) {
        ringX = targetX
        ringY = targetY
        currentRingScale = targetRingScale
        applyRingTransform()
        rafId = null
      } else {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const scheduleTick = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        document.documentElement.classList.remove('has-custom-cursor')
        isVisible = false
        syncVisibility()
        return
      }
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      document.documentElement.classList.add('has-custom-cursor')

      targetX = e.clientX
      targetY = e.clientY

      const target = e.target instanceof Element ? e.target : null
      const nextDarkIsland = Boolean(target?.closest('[data-contrast="dark"]'))
      isHiddenZone = Boolean(target?.closest('[data-cursor="hidden"]'))

      const labelHost = target?.closest<HTMLElement>('[data-cursor-label]')
      const nextLabel = labelHost?.getAttribute('data-cursor-label')?.trim() ?? ''
      const labelChanged = nextLabel !== activeLabel
      if (labelChanged) {
        activeLabel = nextLabel
        if (labelBadge) {
          labelBadge.textContent = nextLabel
        }
      }

      const nextMode: 'default' | 'interactive' | 'text' = target?.closest(TEXT_INPUT_SELECTOR)
        ? 'text'
        : target?.closest(INTERACTIVE_SELECTOR)
          ? 'interactive'
          : 'default'

      if (nextDarkIsland !== inDarkIsland || nextMode !== hoverMode || labelChanged) {
        inDarkIsland = nextDarkIsland
        hoverMode = nextMode
        applyTokens()
      }

      if (!isVisible) {
        isVisible = true
        ringX = targetX
        ringY = targetY
      }

      updateTargetRingScale()
      applyDotImmediate()
      syncVisibility()
      scheduleTick()
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      isPressed = true
      applyDotImmediate()
      updateTargetRingScale()
      scheduleTick()
    }

    const handlePointerUp = () => {
      if (!isPressed) return
      isPressed = false
      applyDotImmediate()
      updateTargetRingScale()
      scheduleTick()
    }

    const handlePointerLeave = () => {
      isVisible = false
      syncVisibility()
    }

    const syncReducedMotion = () => {
      reducedMotion = prefersReducedMotion()
    }
    const motionAttrObserver =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(syncReducedMotion) : null
    motionAttrObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduced-motion'],
    })

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    window.addEventListener('pointerup', handlePointerUp, { passive: true })
    document.documentElement.addEventListener('mouseleave', handlePointerLeave)
    window.addEventListener('blur', handlePointerLeave)

    return () => {
      document.documentElement.classList.remove('has-custom-cursor')
      motionAttrObserver?.disconnect()
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointerup', handlePointerUp)
      document.documentElement.removeEventListener('mouseleave', handlePointerLeave)
      window.removeEventListener('blur', handlePointerLeave)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden="true"
        data-custom-cursor="ring"
        className="pointer-events-none fixed top-0 left-0 z-99998 h-8 w-8 rounded-full border backdrop-blur-[1.5px] transition-[border-color,background-color,opacity] duration-180 ease-out will-change-transform"
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        data-custom-cursor="dot"
        className="pointer-events-none fixed top-0 left-0 z-99999 h-1.5 w-1.5 rounded-full transition-[background-color,opacity] duration-150 ease-out will-change-transform"
      />
      <div
        ref={labelRef}
        aria-hidden="true"
        data-custom-cursor="label"
        className="pointer-events-none fixed top-0 left-0 z-99999 rounded-full px-3 py-1 text-xs font-medium tracking-[0.02em] shadow-sm transition-opacity duration-150 ease-out will-change-transform"
      />
    </>
  )
}

export default CustomCursor
