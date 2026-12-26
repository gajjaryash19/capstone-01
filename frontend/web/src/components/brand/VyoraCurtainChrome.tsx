import type { RefObject } from 'react'
import { VYORA_MARK_PATH } from '@/components/brand/vyora-logo-tokens'
import { cn } from '@/lib/utils'

export interface VyoraCurtainChromeProps {
  containerRef: RefObject<HTMLDivElement | null>
  scrimRef?: RefObject<HTMLDivElement | null>
  stageRef?: RefObject<HTMLDivElement | null>
  edgeRuleRef?: RefObject<HTMLDivElement | null>
  markWrapRef?: RefObject<HTMLDivElement | null>
  markGlowRef?: RefObject<HTMLDivElement | null>
  topBrandRef: RefObject<HTMLDivElement | null>
  markStrokeRef?: RefObject<SVGPathElement | null>
  markFillRef?: RefObject<SVGPathElement | null>
  cornerMetaRef: RefObject<HTMLDivElement | null>
  cornerCounterRef: RefObject<HTMLDivElement | null>
  percentTextRef: RefObject<HTMLSpanElement | null>
  progressLeadRef?: RefObject<HTMLDivElement | null>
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
  scrimRef,
  stageRef,
  edgeRuleRef,
  markWrapRef,
  markGlowRef,
  topBrandRef,
  markStrokeRef,
  markFillRef,
  cornerMetaRef,
  cornerCounterRef,
  percentTextRef,
  progressLeadRef,
  progressBarRef,
  statusText,
  zIndexClass = 'z-9980',
  ariaHidden,
  ariaLabel,
}: VyoraCurtainChromeProps) {
  return (
    <>
      {scrimRef && (
        <div
          ref={scrimRef}
          data-curtain-layer="scrim"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-9979 bg-black/30 dark:bg-black/72 will-change-opacity"
          style={{ opacity: 0 }}
        />
      )}

      <div
        ref={containerRef}
        role={ariaHidden ? undefined : 'status'}
        aria-live={ariaHidden ? undefined : 'polite'}
        aria-hidden={ariaHidden || undefined}
        aria-label={ariaLabel}
        className={cn(
          'fixed inset-0 overflow-hidden bg-background bg-linear-to-b from-surface/55 via-background to-background text-foreground select-none will-change-transform border-y border-border/75 shadow-[0_-24px_64px_-16px_rgba(9,9,11,0.18),0_24px_64px_-16px_rgba(9,9,11,0.18)] dark:shadow-[0_-32px_90px_-16px_rgba(0,0,0,0.72),0_32px_90px_-16px_rgba(0,0,0,0.72)]',
          zIndexClass,
        )}
      >
        {/* Optical leading hairline shimmer along top veil edge */}
        <div
          ref={edgeRuleRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-accent/60 to-transparent will-change-opacity"
          style={{ opacity: 0 }}
        />

        {/* Counter-parallax inner aperture stage */}
        <div
          ref={stageRef}
          data-curtain-layer="stage"
          className="pointer-events-none absolute inset-0 will-change-transform"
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

          {/* Centered unboxed emblem stroke draw with whisper accent glow on lock */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div
              ref={markWrapRef}
              className="relative flex items-center justify-center will-change-transform"
            >
              <div
                ref={markGlowRef}
                aria-hidden="true"
                className="pointer-events-none absolute -inset-10 rounded-full bg-[radial-gradient(circle,var(--accent)_0%,transparent_68%)] will-change-[opacity,transform]"
                style={{ opacity: 0 }}
              />
              <svg
                viewBox="200 200 624 624"
                className="relative h-16 w-16 sm:h-20 sm:w-20 overflow-visible"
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
              className="block min-w-[2ch] text-right font-display text-[clamp(3.25rem,8vw,6.5rem)] leading-[0.85] tracking--0.05em tabular-nums text-foreground"
            >
              00
            </span>
          </div>
        </div>

        {/* Minimal 1px dual-pass hairline bottom rule */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border"
        >
          <div
            ref={progressLeadRef}
            className="absolute inset-0 h-full w-full origin-left bg-accent/65 will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
          <div
            ref={progressBarRef}
            className="absolute inset-0 h-full w-full origin-left bg-foreground will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>
    </>
  )
}
