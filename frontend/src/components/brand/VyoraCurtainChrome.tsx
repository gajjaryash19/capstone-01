import type { RefObject } from 'react'
import { VyoraStaticSymbol } from '@/components/brand/VyoraStaticLogo'
import { cn } from '@/lib/utils'

export interface VyoraCurtainChromeProps {
  containerRef: RefObject<HTMLDivElement | null>
  topPanelRef?: RefObject<HTMLDivElement | null>
  bottomPanelRef?: RefObject<HTMLDivElement | null>
  centerSeamRef?: RefObject<HTMLDivElement | null>
  topBrandRef: RefObject<HTMLDivElement | null>
  topMetaRef: RefObject<HTMLDivElement | null>
  cornerMetaRef: RefObject<HTMLDivElement | null>
  cornerCounterRef: RefObject<HTMLDivElement | null>
  percentTextRef: RefObject<HTMLSpanElement | null>
  progressBarRef: RefObject<HTMLDivElement | null>
  statusText: string
  splitMode?: boolean
  zIndexClass?: string
  ariaHidden?: boolean
  ariaLabel?: string
}

/**
 * Unified 4-corner architectural veil shared identically by initial app boot
 * (`VyoraLoader`) and every cross-scene redirect (`SceneTransitionCurtain`).
 * Supports both single-panel WAAPI curtain lifts (`splitMode=false`) and opposing
 * horizontal center-split aperture reveals (`splitMode=true`) with direct DOM refs.
 */
export function VyoraCurtainChrome({
  containerRef,
  topPanelRef,
  bottomPanelRef,
  centerSeamRef,
  topBrandRef,
  topMetaRef,
  cornerMetaRef,
  cornerCounterRef,
  percentTextRef,
  progressBarRef,
  statusText,
  splitMode = false,
  zIndexClass = 'z-[9980]',
  ariaHidden,
  ariaLabel,
}: VyoraCurtainChromeProps) {
  const topChrome = (
    <>
      {/* Top-Left Signature Brand Lockup */}
      <div
        ref={topBrandRef}
        className="pointer-events-none absolute top-9 left-8 sm:top-13 sm:left-14 lg:top-14 lg:left-16 flex items-center gap-3.5 will-change-transform"
      >
        <VyoraStaticSymbol size="lg" className="h-10 w-10 sm:h-11 sm:w-11 text-accent shrink-0" />
        <div className="space-y-0.5">
          <div className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.26em] text-foreground leading-none">
            Vyora
          </div>
          <div className="font-mono text-[11px] text-foreground-subtle">90D Revenue Engine</div>
        </div>
      </div>

      {/* Top-Right Telemetry Tag */}
      <div
        ref={topMetaRef}
        className="pointer-events-none hidden sm:block absolute top-11 right-8 sm:top-14 sm:right-14 lg:top-15 lg:right-16 font-mono text-[11px] tracking-[0.04em] text-foreground-subtle will-change-transform"
      >
        Signed Net Cohort Telemetry
      </div>
    </>
  )

  const bottomChrome = (
    <>
      {/* Bottom-Left Continuity Readout */}
      <div
        ref={cornerMetaRef}
        className="pointer-events-none absolute bottom-10 left-8 sm:bottom-14 sm:left-14 lg:bottom-16 lg:left-16 space-y-1 will-change-transform"
      >
        <div className="font-display text-sm font-medium text-foreground">
          Customer Spend Intelligence
        </div>
        <div className="font-mono text-xs text-foreground-muted">{statusText}</div>
      </div>

      {/* Bottom-Right Tabular Progress Readout */}
      <div
        ref={cornerCounterRef}
        className="pointer-events-none absolute bottom-9 right-8 sm:bottom-13 sm:right-14 lg:bottom-14 lg:right-16 flex items-baseline gap-1 will-change-transform [contain:layout_style]"
      >
        <span
          ref={percentTextRef}
          className="min-w-[2.1ch] text-right font-display text-[clamp(2.75rem,5.5vw,4.5rem)] font-medium tracking-[-0.045em] leading-[0.88] tabular-nums"
        >
          00
        </span>
        <span className="font-mono text-base sm:text-xl font-medium text-accent">%</span>
      </div>

      {/* Full-Width Hairline Accent Rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-border"
      >
        <div
          ref={progressBarRef}
          className="h-full w-full origin-left bg-accent will-change-transform"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </>
  )

  if (splitMode) {
    return (
      <div
        ref={containerRef}
        role={ariaHidden ? undefined : 'status'}
        aria-live={ariaHidden ? undefined : 'polite'}
        aria-hidden={ariaHidden || undefined}
        aria-label={ariaLabel}
        className={cn('fixed inset-0 overflow-hidden text-foreground select-none', zIndexClass)}
      >
        <div
          ref={topPanelRef}
          className="absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-background border-b border-border/75 will-change-transform [contain:layout_paint]"
        >
          {topChrome}
        </div>
        <div
          ref={bottomPanelRef}
          className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden bg-background border-t border-border/75 will-change-transform [contain:layout_paint]"
        >
          {bottomChrome}
        </div>
        <div
          ref={centerSeamRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center will-change-transform"
        >
          <span className="h-px w-20 sm:w-32 bg-border-strong" />
          <span className="mx-2.5 h-2 w-2 rotate-45 border border-accent/70 bg-background" />
          <span className="h-px w-20 sm:w-32 bg-border-strong" />
        </div>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      role={ariaHidden ? undefined : 'status'}
      aria-live={ariaHidden ? undefined : 'polite'}
      aria-hidden={ariaHidden || undefined}
      aria-label={ariaLabel}
      className={cn(
        'fixed inset-0 overflow-hidden bg-background text-foreground select-none will-change-transform border-b border-border/80',
        zIndexClass,
      )}
    >
      {topChrome}
      {bottomChrome}
    </div>
  )
}
