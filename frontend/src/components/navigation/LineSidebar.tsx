import React, { useRef, useEffect, useCallback, useMemo, useContext } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { QueryClientContext } from '@tanstack/react-query'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { cn } from '@/lib/utils'
import { prefersReducedMotion, isTouchOrMobileDevice } from '@/lib/motion/device'
import { prefetchRoute } from '@/lib/router/prefetch'
import {
  prefetchWorkspaceEvaluation,
  prefetchWorkspaceSummary,
} from '@/lib/router/workspacePrefetch'
import './LineSidebar.css'

const pathToKey: Record<
  string,
  | 'overview'
  | 'customers'
  | 'evaluation'
  | 'segments'
  | 'predictions'
  | 'insights'
  | 'upload'
  | 'profile'
> = {
  '/app': 'overview',
  '/app/customers': 'customers',
  '/app/evaluation': 'evaluation',
  '/app/segments': 'segments',
  '/app/predictions': 'predictions',
  '/app/insights': 'insights',
  '/app/upload': 'upload',
  '/app/profile': 'profile',
}

export interface LineSidebarItem {
  label: string
  to: string
  icon?: React.ComponentType<{ className?: string }>
}

export interface LineSidebarProps {
  items: LineSidebarItem[]
  showIndex?: boolean
  showMarker?: boolean
  proximityRadius?: number
  maxShift?: number
  falloff?: 'linear' | 'smooth' | 'sharp'
  markerLength?: number
  markerGap?: number
  tickScale?: number
  scaleTick?: boolean
  itemGap?: number
  fontSize?: number
  smoothing?: number
  onItemClick?: (index: number, item: LineSidebarItem) => void
  className?: string
  isCompact?: boolean
  isMobile?: boolean
  startIndex?: number
  ariaLabel?: string
}

const FALLOFF_CURVES = {
  linear: (p: number) => p,
  smooth: (p: number) => p * p * (3 - 2 * p),
  sharp: (p: number) => p * p * p,
}

export function LineSidebar({
  items,
  showIndex = true,
  showMarker = true,
  proximityRadius = 80,
  maxShift = 8,
  falloff = 'smooth',
  markerLength = 24,
  markerGap = 8,
  tickScale = 0.45,
  scaleTick = true,
  itemGap = 4,
  fontSize = 0.8125, // rem
  smoothing = 100, // ms
  onItemClick,
  className = '',
  isCompact = false,
  isMobile = false,
  startIndex = 1,
  ariaLabel = 'Sidebar main navigation',
}: LineSidebarProps) {
  const location = useLocation()
  const queryClient = useContext(QueryClientContext)
  const listRef = useRef<HTMLUListElement | null>(null)
  const itemRefs = useRef<(HTMLLIElement | null)[]>([])
  const innerRefs = useRef<(HTMLSpanElement | null)[]>([])
  const markerRefs = useRef<(HTMLSpanElement | null)[]>([])
  const tickRefs = useRef<(HTMLSpanElement | null)[]>([])
  const itemCentersRef = useRef<number[]>([])
  const listTopRef = useRef<number>(0)
  const targetsRef = useRef<number[]>([])
  const currentHoverRef = useRef<number[]>([])
  const currentMarkerRef = useRef<number[]>([])
  const rafRef = useRef<number | null>(null)
  const lastRef = useRef<number>(0)
  const smoothingRef = useRef<number>(smoothing)

  // Accurately determine active item based on current route
  const activeIndex = useMemo(() => {
    return items.findIndex((item) => {
      if (item.to === '/app') {
        return (
          location.pathname === '/app' ||
          location.pathname === '/app/' ||
          location.pathname === '/overview'
        )
      }
      return (
        location.pathname === item.to ||
        location.pathname.startsWith(`${item.to}/`) ||
        (item.to.startsWith('/app') && location.pathname.startsWith(item.to.replace('/app', '')))
      )
    })
  }, [items, location.pathname])

  const activeRef = useRef<number>(activeIndex)

  const motionReduced = useReducedMotion()
  const isReduced = Boolean(motionReduced) || prefersReducedMotion()
  const isTouch = useMemo(() => isTouchOrMobileDevice() || isMobile, [isMobile])

  // Ref to hold the recursive animation function without hoisting or render-access issues
  const loopFnRef = useRef<((now: number) => void) | null>(null)

  const measureGeometry = useCallback(() => {
    const list = listRef.current
    if (!list) return
    listTopRef.current = list.getBoundingClientRect().top
    const centers: number[] = []
    for (let i = 0; i < itemRefs.current.length; i++) {
      const el = itemRefs.current[i]
      centers[i] = el ? el.offsetTop + el.offsetHeight / 2 : 0
    }
    itemCentersRef.current = centers
  }, [])

  useEffect(() => {
    measureGeometry()
    const list = listRef.current
    if (!list || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => measureGeometry())
    observer.observe(list)
    return () => observer.disconnect()
  }, [measureGeometry, items.length, isCompact])

  const applyDirectTransforms = useCallback(
    (index: number, hoverVal: number, markerVal: number) => {
      const innerEl = innerRefs.current[index]
      const markerEl = markerRefs.current[index]
      const tickEl = tickRefs.current[index]

      if (isCompact || isReduced || isTouch) {
        if (innerEl) innerEl.style.transform = ''
        if (markerEl) markerEl.style.transform = ''
        if (tickEl) tickEl.style.transform = ''
        return
      }

      if (innerEl) {
        const shiftPx = (hoverVal * maxShift).toFixed(2)
        innerEl.style.transform = hoverVal > 0.001 ? `translate3d(${shiftPx}px, 0, 0)` : ''
      }
      if (markerEl) {
        const scale = (0.58 + markerVal * 0.42).toFixed(3)
        markerEl.style.transform = `translateY(-50%) scaleX(${scale})`
      }
      if (tickEl && scaleTick) {
        const nextHover = currentHoverRef.current[index + 1] || 0
        const pairInfluence = Math.max(hoverVal, nextHover)
        const tickWidthRatio = Math.min(1, tickScale + pairInfluence * (1 - tickScale) * 0.45)
        tickEl.style.transform = `translateY(-50%) scaleX(${tickWidthRatio.toFixed(3)})`
      }
    },
    [isCompact, isReduced, isTouch, maxShift, scaleTick, tickScale],
  )

  useEffect(() => {
    loopFnRef.current = (now: number) => {
      if (isReduced || isTouch || isCompact) return

      const dt = Math.min((now - lastRef.current) / 1000, 0.05)
      lastRef.current = now
      const tau = Math.max(smoothingRef.current, 1) / 1000
      const k = 1 - Math.exp(-dt / tau)

      let moving = false
      const elements = itemRefs.current
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i]
        if (!el) continue
        const hoverTarget = targetsRef.current[i] || 0
        const curHover = currentHoverRef.current[i] || 0
        const nextHover = curHover + (hoverTarget - curHover) * k
        const hoverSettled = Math.abs(hoverTarget - nextHover) < 0.0015
        const finalHover = hoverSettled ? hoverTarget : nextHover
        currentHoverRef.current[i] = finalHover

        const markerTarget = Math.max(hoverTarget, activeRef.current === i ? 1 : 0)
        const curMarker = currentMarkerRef.current[i] || 0
        const nextMarker = curMarker + (markerTarget - curMarker) * k
        const markerSettled = Math.abs(markerTarget - nextMarker) < 0.0015
        const finalMarker = markerSettled ? markerTarget : nextMarker
        currentMarkerRef.current[i] = finalMarker

        applyDirectTransforms(i, finalHover, finalMarker)
        if (!hoverSettled || !markerSettled) moving = true
      }

      if (moving && loopFnRef.current) {
        rafRef.current = requestAnimationFrame(loopFnRef.current)
      } else {
        rafRef.current = null
      }
    }
  }, [applyDirectTransforms, isCompact, isReduced, isTouch])

  const startLoop = useCallback(() => {
    if (isReduced || isTouch || isCompact) return

    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current)
    }

    lastRef.current = performance.now()
    if (loopFnRef.current) {
      rafRef.current = requestAnimationFrame(loopFnRef.current)
    }
  }, [isCompact, isReduced, isTouch])

  // Keep state refs synchronized
  useEffect(() => {
    activeRef.current = activeIndex
    smoothingRef.current = smoothing
  }, [activeIndex, smoothing])

  const handlePointerEnter = useCallback(() => {
    if (isReduced || isTouch || isCompact) return
    measureGeometry()
  }, [isCompact, isReduced, isTouch, measureGeometry])

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLUListElement>) => {
      if (isReduced || isTouch || isCompact) return

      const pointerY = e.clientY - listTopRef.current
      const ease = FALLOFF_CURVES[falloff] ?? FALLOFF_CURVES.smooth
      const centers = itemCentersRef.current

      for (let i = 0; i < itemRefs.current.length; i++) {
        if (!itemRefs.current[i]) continue
        const center = centers[i] ?? 0
        const distance = Math.abs(pointerY - center)
        targetsRef.current[i] = ease(Math.max(0, 1 - distance / proximityRadius))
      }
      startLoop()
    },
    [falloff, proximityRadius, startLoop, isCompact, isReduced, isTouch],
  )

  const handlePointerLeave = useCallback(() => {
    if (isReduced || isTouch || isCompact) return

    targetsRef.current = targetsRef.current.map(() => 0)
    startLoop()
  }, [startLoop, isCompact, isReduced, isTouch])

  // Initialize or update active indicator on route change
  useEffect(() => {
    if (isReduced || isTouch || isCompact) {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      itemRefs.current.forEach((el, i) => {
        if (!el) return
        const val = activeIndex === i ? 1 : 0
        currentHoverRef.current[i] = 0
        currentMarkerRef.current[i] = val
        applyDirectTransforms(i, 0, val)
      })
      return
    }

    startLoop()
  }, [activeIndex, applyDirectTransforms, isCompact, startLoop, isReduced, isTouch])

  // Cleanup rAF on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [])

  return (
    <nav
      className={cn(
        'vyora-line-sidebar',
        isCompact && 'vyora-line-sidebar--compact',
        showMarker && 'vyora-line-sidebar--markers',
        scaleTick && 'vyora-line-sidebar--scale-tick',
        className,
      )}
      style={
        {
          '--line-marker-length': `${markerLength}px`,
          '--line-marker-gap': `${markerGap}px`,
          '--line-tick-scale': tickScale,
          '--line-max-shift': isCompact || isTouch ? '0px' : `${maxShift}px`,
          '--line-item-gap': `${itemGap}px`,
          '--line-font-size': `${fontSize}rem`,
          '--line-smoothing': `${smoothing}ms`,
        } as React.CSSProperties
      }
      aria-label={ariaLabel}
    >
      <ul
        ref={listRef}
        className="vyora-line-sidebar__list"
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {items.map((item, index) => {
          const isActive = activeIndex === index
          const Icon = item.icon
          const displayIndex = String(startIndex + index).padStart(2, '0')
          const hasNextItem = index < items.length - 1

          return (
            <li
              key={item.to}
              ref={(el) => {
                itemRefs.current[index] = el
              }}
              className="vyora-line-sidebar__item"
              data-active={isActive ? 'true' : 'false'}
            >
              {showMarker && (
                <span
                  ref={(el) => {
                    markerRefs.current[index] = el
                  }}
                  className="vyora-line-sidebar__marker"
                  aria-hidden="true"
                />
              )}
              {showMarker && hasNextItem && (
                <span
                  ref={(el) => {
                    tickRefs.current[index] = el
                  }}
                  className="vyora-line-sidebar__tick"
                  aria-hidden="true"
                />
              )}
              <SimpleTooltip content={item.label} side="right" disabled={!isCompact}>
                <NavLink
                  to={item.to}
                  onClick={() => onItemClick?.(index, item)}
                  onPointerEnter={() => {
                    const key = pathToKey[item.to]
                    if (!key) return
                    prefetchRoute(key)
                    if (queryClient) {
                      if (
                        key === 'overview' ||
                        key === 'segments' ||
                        key === 'insights' ||
                        key === 'predictions'
                      ) {
                        prefetchWorkspaceSummary(queryClient)
                      } else if (key === 'evaluation') {
                        prefetchWorkspaceEvaluation(queryClient)
                      }
                    }
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={isCompact ? item.label : undefined}
                  className="vyora-line-sidebar__link"
                >
                  <span
                    ref={(el) => {
                      innerRefs.current[index] = el
                    }}
                    className="vyora-line-sidebar__inner"
                  >
                    {Icon && (
                      <span className="vyora-line-sidebar__icon" aria-hidden="true">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                    {showIndex && (
                      <span className="vyora-line-sidebar__index" aria-hidden="true">
                        {displayIndex}
                      </span>
                    )}
                    <span className="vyora-line-sidebar__text" aria-hidden={isCompact || undefined}>
                      {item.label}
                    </span>
                    {isActive && (
                      <span className="vyora-line-sidebar__active-dot" aria-hidden="true" />
                    )}
                  </span>
                </NavLink>
              </SimpleTooltip>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export default LineSidebar
