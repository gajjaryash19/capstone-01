import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export interface FloatingScrollIndicatorProps {
  /** Optional scroll container ref; omits for root window/document scroll. */
  containerRef?: React.RefObject<HTMLElement | null>
  className?: string
}

export function FloatingScrollIndicator({
  containerRef,
  className,
}: FloatingScrollIndicatorProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)
  const [isScrollable, setIsScrollable] = useState(false)

  useEffect(() => {
    const getScrollTarget = () => containerRef?.current ?? null

    let rafId = 0

    const syncIndicator = () => {
      rafId = 0
      const target = getScrollTarget()

      const scrollTop = target ? target.scrollTop : window.scrollY
      const clientHeight = target ? target.clientHeight : window.innerHeight
      const scrollHeight = target
        ? target.scrollHeight
        : Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)

      const maxScroll = Math.max(0, scrollHeight - clientHeight)
      const scrollable = maxScroll > 8
      setIsScrollable(scrollable)

      if (!scrollable || !trackRef.current || !thumbRef.current) return

      const trackHeight = trackRef.current.clientHeight
      if (trackHeight <= 0) return

      const visibleRatio = Math.min(1, Math.max(0.08, clientHeight / scrollHeight))
      const thumbHeight = Math.round(Math.min(54, Math.max(24, trackHeight * visibleRatio)))
      const maxTravel = Math.max(0, trackHeight - thumbHeight)
      const progress = Math.min(1, Math.max(0, scrollTop / maxScroll))
      const offsetY = progress * maxTravel

      thumbRef.current.style.height = `${thumbHeight}px`
      thumbRef.current.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`
    }

    const scheduleSync = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncIndicator)
      }
    }

    syncIndicator()

    const target = getScrollTarget()
    const scrollSource: Window | HTMLElement = target ?? window
    scrollSource.addEventListener('scroll', scheduleSync, { passive: true })
    window.addEventListener('resize', scheduleSync, { passive: true })

    let resizeObserver: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleSync)
      resizeObserver.observe(target ?? document.documentElement)
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      scrollSource.removeEventListener('scroll', scheduleSync)
      window.removeEventListener('resize', scheduleSync)
      resizeObserver?.disconnect()
    }
  }, [containerRef])

  const scrollToClientY = (clientY: number) => {
    const track = trackRef.current
    const thumb = thumbRef.current
    if (!track || !thumb) return

    const target = containerRef?.current ?? null
    const clientHeight = target ? target.clientHeight : window.innerHeight
    const scrollHeight = target
      ? target.scrollHeight
      : Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
    const maxScroll = Math.max(0, scrollHeight - clientHeight)
    if (maxScroll <= 0) return

    const trackRect = track.getBoundingClientRect()
    const thumbHeight = thumb.getBoundingClientRect().height || 28
    const usableTravel = Math.max(1, trackRect.height - thumbHeight)
    const relativeY = clientY - trackRect.top - thumbHeight * 0.5
    const progress = Math.min(1, Math.max(0, relativeY / usableTravel))
    const nextScrollTop = progress * maxScroll

    if (target) {
      target.scrollTo({ top: nextScrollTop, behavior: 'instant' })
    } else {
      window.scrollTo({ top: nextScrollTop, behavior: 'instant' })
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    draggingRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    scrollToClientY(e.clientY)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    scrollToClientY(e.clientY)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  if (!isScrollable) return null

  return (
    <div
      aria-hidden="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={cn(
        'group pointer-events-none sm:pointer-events-auto fixed right-1 sm:right-2.5 top-1/2 z-40 -translate-y-1/2 select-none touch-none px-1.5 py-2 sm:cursor-grab sm:active:cursor-grabbing',
        className,
      )}
    >
      <div
        ref={trackRef}
        className="relative h-[108px] w-[4px] sm:h-[164px] sm:w-[6px] rounded-full bg-foreground/15 transition-[width,background-color] duration-200 sm:group-hover:w-[7px]"
      >
        <div
          ref={thumbRef}
          className="absolute inset-x-0 top-0 rounded-full bg-foreground will-change-transform transition-colors duration-200"
          style={{ height: '28px', transform: 'translate3d(0, 0, 0)' }}
        />
      </div>
    </div>
  )
}

export default FloatingScrollIndicator
