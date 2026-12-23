import type { RefObject } from 'react'
import { VYORA_MARK_PATH } from '@/components/brand/vyora-logo-tokens'
import { cn } from '@/lib/utils'

export interface VyoraCurtainChromeProps {
  containerRef: RefObject<HTMLDivElement | null>
  topBrandRef: RefObject<HTMLDivElement | null>
  markStrokeRef?: RefObject<SVGPathElement | null>
  markFillRef?: RefObject<SVGPathElement | null>
  cornerMetaRef: RefObject<HTMLDivElement | null>
  cornerCounterRef: RefObject<HTMLDivElement | null>
  percentTextRef: RefObject<HTMLSpanElement | null>
  progressBarRef: RefObject<HTMLDivElement | null>
  statusText: string
  zIndexClass?: string
  ariaHidden?: boolean
  ariaLabel?: string
}

/**
 * Minimal architectural veil shared by cross-scene route transitions to match
 * the quiet luxury aesthetic of `VyoraLoader` (zero split seams, corner clutter, or jargon).
 */
export function VyoraCurtainChrome({
  containerRef,
  topBrandRef,
  markStrokeRef,
  markFillRef,
  cornerMetaRef,
  cornerCounterRef,
  percentTextRef,
  progressBarRef,
  statusText,
  zIndexClass = 'z-9980',
  ariaHidden,
  ariaLabel,
}: VyoraCurtainChromeProps) {
  return (
    <div
      ref={containerRef}
      role={ariaHidden ? undefined : 'status'}
      aria-live={ariaHidden ? undefined : 'polite'}
      aria-hidden={ariaHidden || undefined}
      aria-label={ariaLabel}
      className={cn(
        'fixed inset-0 overflow-hidden bg-background text-foreground select-none will-change-transform border-y border-border/70',
        zIndexClass,
      )}
    >
      {/* Quiet top-left wordmark */}
      <div
        ref={topBrandRef}
        className="pointer-events-none absolute top-8 left-6 sm:top-11 sm:left-12 will-change-transform"
      >
        <span className="font-display text-sm uppercase tracking-[0.22em] text-foreground">
          Vyora
        </span>
      </div>

      {/* Centered unboxed emblem stroke draw */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <svg
          viewBox="200 200 624 624"
          className="h-16 w-16 sm:h-20 sm:w-20 overflow-visible"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            ref={markFillRef}
            fillRule="evenodd"
            clipRule="evenodd"
            d={VYORA_MARK_PATH}
            className="fill-foreground"
            style={{ opacity: 0 }}
          />
          <path
            ref={markStrokeRef}
            fillRule="evenodd"
            clipRule="evenodd"
            d={VYORA_MARK_PATH}
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset="1"
            className="stroke-foreground"
            strokeWidth="12"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Quiet bottom-left transition label */}
      <div
        ref={cornerMetaRef}
        className="pointer-events-none absolute bottom-9 left-6 sm:bottom-12 sm:left-12 will-change-transform"
      >
        <span className="text-xs text-foreground-muted">{statusText}</span>
      </div>

      {/* Bottom-right monumental bare tabular counter */}
      <div
        ref={cornerCounterRef}
        className="pointer-events-none absolute bottom-8 right-6 sm:bottom-11 sm:right-12 will-change-transform contain-[layout_style]"
      >
        <span
          ref={percentTextRef}
          className="block min-w-[2ch] text-right font-display text-[clamp(3.25rem,8vw,6.5rem)] leading-[0.85] tracking-[-0.05em] tabular-nums text-foreground"
        >
          00
        </span>
      </div>

      {/* Minimal 1px hairline bottom rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-foreground will-change-transform"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </div>
  )
}
