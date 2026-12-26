import { useEffect, useRef, useState } from 'react'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { prefersReducedMotion } from '@/lib/motion/device'

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], [role="menuitem"], [role="tab"], summary, select, label[for], [data-cursor="pointer"], [data-cursor-label]'
const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]), textarea, [contenteditable="true"]'

interface CursorPalette {
  ink: string
  surface: string
  accent: string
  tagBorder: string
}

function readIslandPalette(island: Element | null): CursorPalette {
  if (island && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(island)
    const ink = style.getPropertyValue('--foreground').trim()
    const surface = style.getPropertyValue('--background').trim()
    const accent = style.getPropertyValue('--accent').trim()
    if (ink && surface && accent) {
      return {
        ink,
        surface,
        accent,
        tagBorder: `color-mix(in srgb, ${ink} 18%, transparent)`,
      }
    }
  }
  return {
    ink: 'var(--foreground)',
    surface: 'var(--background)',
    accent: 'var(--accent)',
    tagBorder: 'color-mix(in srgb, var(--foreground) 18%, transparent)',
  }
}

/**
 * Architectural drafting-blade cursor for Stage routes only (`activeScene !== 'ambient'`).
 * Zero circles, rings, or trailing dots: a single razor-sharp asymmetric nib pinned at its
 * exact `(2, 2)` tip hotspot, a subtle velocity-weighted tail bank, a hairline text caret,
 * and a sharp contextual tag that appears only on `[data-cursor-label]` targets.
 * Disabled automatically inside `/app/*` so workspace tables, charts, and inputs keep native cursors.
 */
export function CustomCursor() {
  const activeScene = useExperienceStore((s) => s.activeScene)
  const isStageScene = activeScene !== 'ambient'

  const [finePointer, setFinePointer] = useState(false)
  const bladeRef = useRef<HTMLDivElement>(null)
  const bladeShapeRef = useRef<SVGPathElement>(null)
  const caretRef = useRef<HTMLDivElement>(null)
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

    const blade = bladeRef.current
    const bladeShape = bladeShapeRef.current
    const caret = caretRef.current
    const labelTag = labelRef.current
    if (!blade || !bladeShape || !caret) return

    document.documentElement.classList.add('has-custom-cursor')

    let hoverMode: 'default' | 'interactive' | 'text' = 'default'
    let activeLabel = ''
    let activeIsland: Element | null = null
    let palette: CursorPalette = readIslandPalette(null)
    let reducedMotion = prefersReducedMotion()

    let targetX = -100
    let targetY = -100
    let prevX = -100
    let tagX = -100
    let tagY = -100
    let currentAngle = 0
    let targetAngle = 0
    let currentScale = 1
    let targetScale = 1
    let isVisible = false
    let isHiddenZone = false
    let isPressed = false
    let rafId: number | null = null

    const applyPalette = () => {
      bladeShape.setAttribute('fill', hoverMode === 'interactive' ? palette.accent : palette.ink)
      bladeShape.setAttribute('stroke', palette.surface)
      caret.style.backgroundColor = palette.ink
      caret.style.boxShadow = `0 0 0 1px ${palette.surface}`

      if (labelTag) {
        labelTag.style.backgroundColor = palette.ink
        labelTag.style.color = palette.surface
        labelTag.style.borderColor = palette.tagBorder
      }
    }

    const updateTargetScale = () => {
      if (isPressed) {
        targetScale = 0.84
      } else if (hoverMode === 'interactive' || activeLabel) {
        targetScale = 1.08
      } else {
        targetScale = 1
      }
    }

    const applyTransforms = () => {
      blade.style.transform = `translate3d(${targetX - 2}px, ${targetY - 2}px, 0) rotate(${currentAngle.toFixed(2)}deg) scale(${currentScale.toFixed(3)})`
      caret.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%) scaleY(${isPressed ? 0.86 : 1})`
      if (labelTag) {
        labelTag.style.transform = `translate3d(${tagX + 18}px, ${tagY + 18}px, 0) scale(${activeLabel ? 1 : 0.94})`
      }
    }

    const syncVisibility = () => {
      if (!isVisible || isHiddenZone) {
        blade.style.opacity = '0'
        caret.style.opacity = '0'
        if (labelTag) labelTag.style.opacity = '0'
        return
      }
      if (hoverMode === 'text') {
        blade.style.opacity = '0'
        caret.style.opacity = '1'
        if (labelTag) labelTag.style.opacity = '0'
      } else {
        blade.style.opacity = '1'
        caret.style.opacity = '0'
        if (labelTag) {
          labelTag.style.opacity = activeLabel ? '1' : '0'
        }
      }
    }

    applyPalette()
    blade.style.opacity = '0'
    caret.style.opacity = '0'
    if (labelTag) labelTag.style.opacity = '0'
    applyTransforms()

    const tick = () => {
      if (reducedMotion) {
        currentAngle = 0
        currentScale = targetScale
        tagX = targetX
        tagY = targetY
        applyTransforms()
        rafId = null
        return
      }

      targetAngle *= 0.78
      if (Math.abs(targetAngle) < 0.08) targetAngle = 0

      currentAngle += (targetAngle - currentAngle) * 0.22
      currentScale += (targetScale - currentScale) * 0.26
      tagX += (targetX - tagX) * 0.2
      tagY += (targetY - tagY) * 0.2

      applyTransforms()

      const settled =
        Math.abs(targetAngle) < 0.08 &&
        Math.abs(currentAngle) < 0.08 &&
        Math.abs(targetScale - currentScale) < 0.004 &&
        Math.abs(targetX - tagX) < 0.1 &&
        Math.abs(targetY - tagY) < 0.1

      if (settled) {
        currentAngle = 0
        currentScale = targetScale
        tagX = targetX
        tagY = targetY
        applyTransforms()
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
      if (!document.documentElement.classList.contains('has-custom-cursor')) {
        document.documentElement.classList.add('has-custom-cursor')
      }

      const nextX = e.clientX
      const nextY = e.clientY

      if (isVisible && !reducedMotion) {
        const dx = nextX - prevX
        targetAngle = Math.max(-9, Math.min(9, dx * 0.32))
      }
      prevX = nextX
      targetX = nextX
      targetY = nextY

      const target = e.target instanceof Element ? e.target : null
      const nextIsland = target?.closest('[data-contrast="dark"]') ?? null
      isHiddenZone = Boolean(target?.closest('[data-cursor="hidden"]'))

      const labelHost = target?.closest<HTMLElement>('[data-cursor-label]')
      const nextLabel = labelHost?.getAttribute('data-cursor-label')?.trim() ?? ''
      const labelChanged = nextLabel !== activeLabel
      if (labelChanged) {
        activeLabel = nextLabel
        if (labelTag) {
          labelTag.textContent = nextLabel
        }
      }

      const nextMode: 'default' | 'interactive' | 'text' = target?.closest(TEXT_INPUT_SELECTOR)
        ? 'text'
        : target?.closest(INTERACTIVE_SELECTOR)
          ? 'interactive'
          : 'default'

      const islandChanged = nextIsland !== activeIsland
      if (islandChanged) {
        activeIsland = nextIsland
        palette = readIslandPalette(nextIsland)
      }

      if (islandChanged || nextMode !== hoverMode || labelChanged) {
        hoverMode = nextMode
        applyPalette()
      }

      if (!isVisible) {
        isVisible = true
        tagX = targetX
        tagY = targetY
      }

      updateTargetScale()
      applyTransforms()
      syncVisibility()
      scheduleTick()
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      isPressed = true
      updateTargetScale()
      applyTransforms()
      scheduleTick()
    }

    const handlePointerUp = () => {
      if (!isPressed) return
      isPressed = false
      updateTargetScale()
      applyTransforms()
      scheduleTick()
    }

    const handlePointerLeave = () => {
      isVisible = false
      syncVisibility()
    }

    const syncReducedMotion = () => {
      reducedMotion = prefersReducedMotion()
      if (reducedMotion) {
        targetAngle = 0
        currentAngle = 0
      }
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
        ref={bladeRef}
        aria-hidden="true"
        data-custom-cursor="blade"
        style={{ transformOrigin: '2px 2px' }}
        className="pointer-events-none fixed top-0 left-0 z-99999 h-5.5 w-5.5 transition-opacity duration-120 ease-out will-change-transform drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]"
      >
        <svg viewBox="0 0 22 22" width="22" height="22" fill="none" className="block">
          <path
            ref={bladeShapeRef}
            d="M2 2 L19.2 8.9 L10.9 11.1 L8.6 19.4 Z"
            strokeWidth="1.15"
            strokeLinejoin="miter"
            className="transition-[fill,stroke] duration-150 ease-out"
          />
        </svg>
      </div>

      <div
        ref={caretRef}
        aria-hidden="true"
        data-custom-cursor="caret"
        className="pointer-events-none fixed top-0 left-0 z-99999 h-5 w-0.5 rounded-full transition-opacity duration-100 ease-out will-change-transform"
      />

      <div
        ref={labelRef}
        aria-hidden="true"
        data-custom-cursor="label"
        className="pointer-events-none fixed top-0 left-0 z-99998 rounded-xs border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-0.1em whitespace-nowrap transition-opacity duration-120 ease-out will-change-transform"
      />
    </>
  )
}

export default CustomCursor
