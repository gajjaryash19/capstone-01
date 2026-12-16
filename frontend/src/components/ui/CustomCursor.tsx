import { useEffect, useRef, useState } from 'react'
import { useTheme } from '@/hooks/useTheme'
import { prefersReducedMotion } from '@/lib/motion/device'

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], [role="menuitem"], [role="tab"], summary, select, label[for], [data-cursor="pointer"]'
const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]'

const TONE_COLOR = {
  paper: '#121215',
  obsidian: '#f2f2f5',
} as const

/**
 * Theme-aware custom circular cursor for fine-pointer devices.
 * Renders a white circle in dark mode and a black circle in light mode,
 * updating transform, opacity, and tone color directly via refs (0 React re-renders).
 */
export function CustomCursor() {
  const { resolvedTheme } = useTheme()
  const isLight = resolvedTheme === 'light'

  const [enabled, setEnabled] = useState(false)
  const cursorRef = useRef<HTMLDivElement>(null)
  const isLightRef = useRef(isLight)

  useEffect(() => {
    isLightRef.current = isLight
    const el = cursorRef.current
    if (el) {
      el.style.backgroundColor = isLight ? TONE_COLOR.paper : TONE_COLOR.obsidian
    }
  }, [isLight])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return

    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const sync = () => setEnabled(mq.matches)
    sync()

    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('has-custom-cursor')
      return
    }

    const el = cursorRef.current
    if (!el) return

    document.documentElement.classList.add('has-custom-cursor')

    let currentTone: 'paper' | 'obsidian' = isLightRef.current ? 'paper' : 'obsidian'
    el.style.backgroundColor = TONE_COLOR[currentTone]
    el.style.opacity = '0'
    el.style.transform = 'translate3d(-100px, -100px, 0) translate(-50%, -50%) scale(1)'

    let reducedMotion = prefersReducedMotion()
    let targetX = -100
    let targetY = -100
    let currentX = -100
    let currentY = -100
    let currentScale = 1
    let targetScale = 1
    let isVisible = false
    let isHiddenZone = false
    let isPressed = false
    let hoverMode: 'default' | 'interactive' | 'text' = 'default'
    let rafId: number | null = null

    const updateTargetScale = () => {
      if (isPressed) {
        targetScale = hoverMode === 'interactive' ? 1.15 : 0.78
      } else if (hoverMode === 'interactive') {
        targetScale = 1.45
      } else if (hoverMode === 'text') {
        targetScale = 0.65
      } else {
        targetScale = 1
      }
    }

    const applyTransform = () => {
      el.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%) scale(${currentScale})`
    }

    const tick = () => {
      if (reducedMotion) {
        currentX = targetX
        currentY = targetY
        currentScale = targetScale
        applyTransform()
        rafId = null
        return
      }

      const ease = 0.28
      const scaleEase = 0.24
      currentX += (targetX - currentX) * ease
      currentY += (targetY - currentY) * ease
      currentScale += (targetScale - currentScale) * scaleEase

      applyTransform()

      const settled =
        Math.abs(targetX - currentX) < 0.08 &&
        Math.abs(targetY - currentY) < 0.08 &&
        Math.abs(targetScale - currentScale) < 0.005

      if (settled) {
        currentX = targetX
        currentY = targetY
        currentScale = targetScale
        applyTransform()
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
        el.style.opacity = '0'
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
      if (nextTone !== currentTone) {
        currentTone = nextTone
        el.style.backgroundColor = TONE_COLOR[nextTone]
      }

      const hiddenZone = Boolean(target?.closest('[data-cursor="hidden"]'))
      if (hiddenZone !== isHiddenZone) {
        isHiddenZone = hiddenZone
      }

      if (!isVisible) {
        isVisible = true
        currentX = targetX
        currentY = targetY
      }

      const nextMode: 'default' | 'interactive' | 'text' = target?.closest(TEXT_INPUT_SELECTOR)
        ? 'text'
        : target?.closest(INTERACTIVE_SELECTOR)
          ? 'interactive'
          : 'default'

      if (nextMode !== hoverMode) {
        hoverMode = nextMode
        updateTargetScale()
      }

      el.style.opacity = isHiddenZone ? '0' : hoverMode === 'text' ? '0.45' : '1'
      scheduleTick()
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      isPressed = true
      updateTargetScale()
      scheduleTick()
    }

    const handlePointerUp = () => {
      if (!isPressed) return
      isPressed = false
      updateTargetScale()
      scheduleTick()
    }

    const handlePointerLeave = () => {
      isVisible = false
      el.style.opacity = '0'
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
    <div
      ref={cursorRef}
      aria-hidden="true"
      data-custom-cursor="true"
      className="pointer-events-none fixed top-0 left-0 z-[99999] h-3.5 w-3.5 rounded-full transition-[background-color,opacity] duration-150 ease-out will-change-transform"
      style={{
        backgroundColor: isLight ? TONE_COLOR.paper : TONE_COLOR.obsidian,
      }}
    />
  )
}

export default CustomCursor
