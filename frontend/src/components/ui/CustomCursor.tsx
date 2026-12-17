import { useEffect, useRef, useState } from 'react'
import { useTheme } from '@/hooks/useTheme'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { prefersReducedMotion } from '@/lib/motion/device'

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], [role="menuitem"], [role="tab"], summary, select, label[for], [data-cursor="pointer"], [data-cursor-label]'
const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]'

const TONE_PALETTE = {
  paper: {
    dot: '#09090b',
    ring: 'rgba(9, 9, 11, 0.36)',
    ringActive: '#3350c4',
    badgeBg: '#09090b',
    badgeInk: '#f8f8f6',
  },
  obsidian: {
    dot: '#fafafa',
    ring: 'rgba(250, 250, 250, 0.42)',
    ringActive: '#a4b7ff',
    badgeBg: '#fafafa',
    badgeInk: '#040405',
  },
} as const

/**
 * Stage-only precision cursor reticle for fine-pointer desktop screens.
 * Strictly disabled inside `/app/*` (`activeScene === 'ambient'`) so workspace
 * financial tables, charts, inputs, and scroll controls retain crisp native OS cursors.
 * Combines a zero-lag 8px inner dot, a 0.22-lerped 28px outer ring, and contextual [data-cursor-label] pills.
 */
export function CustomCursor() {
  const { resolvedTheme } = useTheme()
  const activeScene = useExperienceStore((s) => s.activeScene)
  const isLight = resolvedTheme === 'light'
  const isStageScene = activeScene !== 'ambient'

  const [finePointer, setFinePointer] = useState(false)
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const isLightRef = useRef(isLight)

  const enabled = finePointer && isStageScene

  useEffect(() => {
    isLightRef.current = isLight
    const palette = isLight ? TONE_PALETTE.paper : TONE_PALETTE.obsidian
    if (dotRef.current) {
      dotRef.current.style.backgroundColor = palette.dot
    }
    if (ringRef.current) {
      ringRef.current.style.borderColor = palette.ring
    }
    if (labelRef.current) {
      labelRef.current.style.backgroundColor = palette.badgeBg
      labelRef.current.style.color = palette.badgeInk
    }
  }, [isLight])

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

    let currentTone: 'paper' | 'obsidian' = isLightRef.current ? 'paper' : 'obsidian'
    let hoverMode: 'default' | 'interactive' | 'text' = 'default'
    let activeLabel = ''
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

    const applyToneColors = () => {
      const palette = TONE_PALETTE[currentTone]
      dot.style.backgroundColor = palette.dot
      ring.style.borderColor =
        hoverMode === 'interactive' || activeLabel ? palette.ringActive : palette.ring
      if (labelBadge) {
        labelBadge.style.backgroundColor = palette.badgeBg
        labelBadge.style.color = palette.badgeInk
      }
    }

    applyToneColors()
    dot.style.opacity = '0'
    ring.style.opacity = '0'
    dot.style.transform = 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(1)'
    ring.style.transform = 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(1)'
    if (labelBadge) {
      labelBadge.style.opacity = '0'
      labelBadge.style.transform =
        'translate3d(-100px, -100px, 0) translate(16px, 16px) scale(0.92)'
    }

    const updateTargetRingScale = () => {
      if (isPressed) {
        targetRingScale = hoverMode === 'interactive' ? 1.12 : 0.82
      } else if (activeLabel) {
        targetRingScale = 1.55
      } else if (hoverMode === 'interactive') {
        targetRingScale = 1.42
      } else if (hoverMode === 'text') {
        targetRingScale = 0.58
      } else {
        targetRingScale = 1
      }
    }

    const applyDotImmediate = () => {
      const dotScale = isPressed ? 0.82 : hoverMode === 'text' ? 0.7 : 1
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scale(${dotScale})`
    }

    const applyRingTransform = () => {
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${currentRingScale})`
      if (labelBadge && activeLabel) {
        labelBadge.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(18px, -50%) scale(1)`
      }
    }

    const syncVisibility = () => {
      if (!isVisible || isHiddenZone) {
        dot.style.opacity = '0'
        ring.style.opacity = '0'
        if (labelBadge) labelBadge.style.opacity = '0'
        return
      }
      dot.style.opacity = hoverMode === 'text' ? '0.45' : '1'
      ring.style.opacity = hoverMode === 'text' ? '0.35' : '1'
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

      const ringEase = 0.22
      const scaleEase = 0.24
      ringX += (targetX - ringX) * ringEase
      ringY += (targetY - ringY) * ringEase
      currentRingScale += (targetRingScale - currentRingScale) * scaleEase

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
      const nextTone: 'paper' | 'obsidian' = target?.closest('[data-contrast="dark"]')
        ? 'obsidian'
        : isLightRef.current
          ? 'paper'
          : 'obsidian'

      const hiddenZone = Boolean(target?.closest('[data-cursor="hidden"]'))
      isHiddenZone = hiddenZone

      const labelHost = target?.closest<HTMLElement>('[data-cursor-label]')
      const nextLabel = labelHost?.getAttribute('data-cursor-label')?.trim() ?? ''
      if (nextLabel !== activeLabel) {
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

      if (nextTone !== currentTone || nextMode !== hoverMode) {
        currentTone = nextTone
        hoverMode = nextMode
        applyToneColors()
      } else if (nextLabel) {
        applyToneColors()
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
        className="pointer-events-none fixed top-0 left-0 z-[99998] h-7 w-7 rounded-full border transition-[border-color,opacity] duration-150 ease-out will-change-transform"
      />
      <div
        ref={dotRef}
        aria-hidden="true"
        data-custom-cursor="dot"
        className="pointer-events-none fixed top-0 left-0 z-[99999] h-2 w-2 rounded-full transition-[background-color,opacity] duration-150 ease-out will-change-transform"
      />
      <div
        ref={labelRef}
        aria-hidden="true"
        data-custom-cursor="label"
        className="pointer-events-none fixed top-0 left-0 z-[99999] rounded-full px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] shadow-xs transition-opacity duration-150 ease-out will-change-transform"
      />
    </>
  )
}

export default CustomCursor
