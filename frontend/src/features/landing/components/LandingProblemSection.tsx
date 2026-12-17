import { useRef, useState } from 'react'
import { ArrowDown } from 'lucide-react'
import { gsap, DrawSVGPlugin } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'

interface CubicSegment {
  p0: [number, number]
  p1: [number, number]
  p2: [number, number]
  p3: [number, number]
}

const OUTLIER_SEGMENTS: CubicSegment[] = [
  { p0: [12, 96], p1: [60, 88], p2: [108, 16], p3: [150, 22] },
  { p0: [150, 22], p1: [192, 28], p2: [224, 72], p3: [260, 80] },
  { p0: [260, 80], p1: [340, 92], p2: [424, 98], p3: [508, 100] },
]

const STEADY_SEGMENTS: CubicSegment[] = [
  { p0: [12, 100], p1: [96, 88], p2: [178, 72], p3: [260, 56] },
  { p0: [260, 56], p1: [344, 40], p2: [426, 24], p3: [508, 14] },
]

const OUTLIER_PATH_D =
  'M 12 96 C 60 88, 108 16, 150 22 C 192 28, 224 72, 260 80 C 340 92, 424 98, 508 100'
const OUTLIER_AREA_D = `${OUTLIER_PATH_D} L 508 108 L 12 108 Z`
const STEADY_PATH_D = 'M 12 100 C 96 88, 178 72, 260 56 C 344 40, 426 24, 508 14'
const STEADY_AREA_D = `${STEADY_PATH_D} L 508 108 L 12 108 Z`

function evaluateCubic(a: number, b: number, c: number, d: number, t: number): number {
  const mt = 1 - t
  return mt * mt * mt * a + 3 * mt * mt * t * b + 3 * mt * t * t * c + t * t * t * d
}

function sampleTrajectoryY(segments: CubicSegment[], xTarget: number): number {
  const seg =
    segments.find((item) => xTarget >= item.p0[0] && xTarget <= item.p3[0]) ??
    segments[segments.length - 1]
  let low = 0
  let high = 1
  for (let i = 0; i < 8; i += 1) {
    const mid = (low + high) / 2
    const midX = evaluateCubic(seg.p0[0], seg.p1[0], seg.p2[0], seg.p3[0], mid)
    if (midX < xTarget) low = mid
    else high = mid
  }
  return evaluateCubic(seg.p0[1], seg.p1[1], seg.p2[1], seg.p3[1], (low + high) / 2)
}

interface ComparisonAccount {
  tag: string
  name: string
  pattern: string
  grossOrders: string
  returnsNet: string
  lastOrderAge: string
  naiveRank: string
  vyoraForecast: string
  interpretation: string
  highlight?: boolean
}

const COMPARISON_ACCOUNTS: ComparisonAccount[] = [
  {
    tag: 'One-off Peak',
    name: 'High-Return Outlier Account',
    pattern: 'Single large seasonal order followed by credits and silence',
    grossOrders: '£3,420.00',
    returnsNet: '-£940.00',
    lastOrderAge: '118d ago',
    naiveRank: 'Ranked #1 by gross revenue',
    vyoraForecast: '£140.00',
    interpretation: 'Cooling demand',
  },
  {
    tag: 'Steady Cadence',
    name: 'Consistent Repeat Account',
    pattern: 'Orders every 24 days with zero credit reversals',
    grossOrders: '£2,180.00',
    returnsNet: '£0.00',
    lastOrderAge: '8d ago',
    naiveRank: 'Ranked #2 by gross revenue',
    vyoraForecast: '£695.00',
    interpretation: 'Strongest 90d expectation',
    highlight: true,
  },
]

export function LandingProblemSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const leftColRef = useRef<HTMLDivElement>(null)
  const ledgerRef = useRef<HTMLDivElement>(null)
  const progressBarRef = useRef<HTMLSpanElement>(null)
  const cardOutlierRef = useRef<HTMLDivElement>(null)
  const cardSteadyRef = useRef<HTMLDivElement>(null)
  const highlightRuleRef = useRef<HTMLSpanElement>(null)
  const curveOutlierRef = useRef<SVGPathElement>(null)
  const curveSteadyRef = useRef<SVGPathElement>(null)
  const phaseLabelRef = useRef<HTMLSpanElement>(null)
  const [scrubX, setScrubX] = useState<number | null>(null)
  const { scrollTo } = useSmoothScroll()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      if (headingRef.current) {
        revealClipHeading(headingRef.current, {
          duration: 0.78,
          scrollTrigger: {
            trigger: headingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      const mm = gsap.matchMedia()

      // Signature 1->2 Aperture Unfold as the sheet rises over the dot-grid Hero
      mm.add('(min-width: 768px)', () => {
        gsap.fromTo(
          sectionRef.current,
          { clipPath: 'inset(0% 2.4% 0% 2.4% round 32px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            ease: 'none',
            clearProps: 'clipPath',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top bottom',
              end: 'top top',
              scrub: true,
            },
          },
        )
      })

      const setupComparisonTimeline = (isPinned: boolean) => {
        if (
          !cardOutlierRef.current ||
          !cardSteadyRef.current ||
          !curveOutlierRef.current ||
          !curveSteadyRef.current
        ) {
          return
        }

        gsap.set(cardSteadyRef.current, { opacity: 0.72, y: 14, scale: 0.98 })
        gsap.set(highlightRuleRef.current, { scaleX: 0 })
        gsap.set(progressBarRef.current, { scaleX: 0 })

        try {
          DrawSVGPlugin.getLength(curveOutlierRef.current)
          gsap.set([curveOutlierRef.current, curveSteadyRef.current], { drawSVG: '0%' })
        } catch {
          // Graceful fallback if SVG path length measurement isn't active
        }

        const tl = gsap.timeline({
          scrollTrigger: isPinned
            ? {
                trigger: sectionRef.current,
                start: 'top top',
                end: '+=95%',
                pin: true,
                scrub: 0.65,
                anticipatePin: 1,
                onUpdate: (self) => {
                  if (!phaseLabelRef.current) return
                  if (self.progress < 0.3) {
                    phaseLabelRef.current.textContent = '01 · Naive Gross Ranking'
                  } else if (self.progress < 0.72) {
                    phaseLabelRef.current.textContent = '02 · Strip Returns & Recency'
                  } else {
                    phaseLabelRef.current.textContent = '03 · 90-Day Forward Shift'
                  }
                },
              }
            : {
                trigger: ledgerRef.current ?? sectionRef.current,
                start: 'top 78%',
                end: 'bottom 45%',
                scrub: 0.65,
                onUpdate: (self) => {
                  if (!phaseLabelRef.current) return
                  if (self.progress < 0.3) {
                    phaseLabelRef.current.textContent = '01 · Naive Gross Ranking'
                  } else if (self.progress < 0.72) {
                    phaseLabelRef.current.textContent = '02 · Strip Returns & Recency'
                  } else {
                    phaseLabelRef.current.textContent = '03 · 90-Day Forward Shift'
                  }
                },
              },
        })

        tl.to(progressBarRef.current, { scaleX: 1, ease: 'none', duration: 1 }, 0)
        tl.to(curveOutlierRef.current, { drawSVG: '100%', duration: 0.45, ease: 'none' }, 0.12)
        tl.to(curveSteadyRef.current, { drawSVG: '100%', duration: 0.45, ease: 'none' }, 0.24)
        tl.to(cardOutlierRef.current, { opacity: 0.64, scale: 0.985, duration: 0.35 }, 0.32)
        tl.to(
          cardSteadyRef.current,
          { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'vyoraEditorial' },
          0.32,
        )
        tl.to(highlightRuleRef.current, { scaleX: 1, duration: 0.35, ease: 'vyoraExpo' }, 0.42)

        const steadyForecast = cardSteadyRef.current.querySelector('[data-forecast-val]')
        const outlierForecast = cardOutlierRef.current.querySelector('[data-forecast-val]')
        if (steadyForecast && outlierForecast) {
          tl.to(
            outlierForecast,
            {
              scrambleText: { text: '£140.00', chars: '0123456789£.', revealDelay: 0.1 },
              duration: 0.35,
            },
            0.52,
          )
          tl.to(
            steadyForecast,
            {
              scrambleText: { text: '£695.00', chars: '0123456789£.', revealDelay: 0.1 },
              duration: 0.35,
            },
            0.56,
          )
        }
      }

      // Signature 2: Desktop Pinned Forensic Scrub only when tall enough not to clip cards
      mm.add('(min-width: 1024px) and (min-height: 760px)', () => setupComparisonTimeline(true))
      mm.add('(min-width: 1024px) and (max-height: 759px)', () => setupComparisonTimeline(false))

      // Compact Mobile/Tablet clean scroll entrance without trapping pins
      mm.add('(max-width: 1023px)', () => {
        const cards = [leftColRef.current, ledgerRef.current].filter(Boolean)
        gsap.fromTo(
          cards,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.1,
            ease: 'vyoraExpo',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 80%',
              once: true,
            },
          },
        )
      })
    },
    { scope: sectionRef },
  )

  return (
    <section
      id="why-vyora"
      ref={sectionRef}
      aria-label="Why historical spend totals mislead"
      className="relative z-10 -mt-6 scroll-mt-24 rounded-t-[28px] sm:rounded-t-[36px] border-t border-border bg-surface text-foreground pt-20 pb-24 sm:pt-28 sm:pb-32 shadow-[0_-18px_48px_rgba(0,0,0,0.28)]"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-start">
          {/* Left Explanation */}
          <div ref={leftColRef} className="lg:col-span-5 space-y-6">
            <div className="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">
              01 · Why Historical Totals Mislead
            </div>

            <h2
              ref={headingRef}
              className="font-display text-[clamp(2.1rem,4.1vw,3.75rem)] font-semibold tracking-[-0.04em] leading-[1.04] text-balance"
            >
              Last quarter&apos;s biggest invoice isn&apos;t tomorrow&apos;s safest{' '}
              <span className="whitespace-nowrap">
                revenue
                <DisplayPeriod />
              </span>
            </h2>

            <p className="text-base leading-[1.7] text-foreground-muted text-pretty">
              Basic revenue reports add up historical sales and stop there. They rank dormant buyers
              or high-return accounts ahead of reliable repeat purchasers who are actively
              compounding value.
            </p>

            <p className="text-sm leading-[1.68] text-foreground-subtle text-pretty">
              Vyora separates recency, repeat cadence, and signed net spend before forecasting the
              next 90 days—never inventing speculative multi-year profit where margin cost is
              unknown.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => scrollTo('#workflow', { offset: -36 })}
                className="group inline-flex h-10 items-center gap-2 rounded-full border border-border-strong bg-surface-elevated px-4 text-xs font-medium text-foreground transition-[transform,border-color,background-color] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:border-accent/60 hover-fine:hover:bg-surface-hover active:scale-[0.97] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>See how Vyora models this</span>
                <ArrowDown
                  className="h-3.5 w-3.5 text-foreground-muted transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-y-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Right Pinned-Scrubbed Comparison Ledger + Vector Trajectory */}
          <div ref={ledgerRef} className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-border-strong bg-background p-5 sm:p-7 space-y-5 shadow-sm">
              {/* Scroll-driven top hairline progress */}
              <span
                ref={progressBarRef}
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[2px] origin-left bg-accent/80"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                <div className="space-y-0.5">
                  <div className="font-mono text-xs font-medium text-foreground">
                    Example Account Comparison
                  </div>
                  <div className="text-xs text-foreground-subtle">
                    Scroll to step through how cutoff recency &amp; returns flip forward ranking
                  </div>
                </div>
                <span
                  ref={phaseLabelRef}
                  className="rounded-full border border-border bg-surface-elevated px-3 py-1 font-mono text-[11px] text-accent"
                >
                  Signed Net Scope
                </span>
              </div>

              {/* DrawSVG 90-Day Trajectory Curves with pointer scrubber */}
              {(() => {
                const activeX = scrubX ?? null
                const dayOffset =
                  activeX === null ? null : Math.round(((activeX - 12) / 496) * 180 - 90)
                const outlierY =
                  activeX === null ? null : sampleTrajectoryY(OUTLIER_SEGMENTS, activeX)
                const steadyY =
                  activeX === null ? null : sampleTrajectoryY(STEADY_SEGMENTS, activeX)
                const outlierIndex =
                  outlierY === null ? null : Math.max(0, Math.round(((108 - outlierY) / 96) * 100))
                const steadyIndex =
                  steadyY === null ? null : Math.max(0, Math.round(((108 - steadyY) / 96) * 100))
                const dayLabel =
                  dayOffset === null
                    ? null
                    : dayOffset === 0
                      ? 'Cutoff T0'
                      : dayOffset < 0
                        ? `T0${dayOffset}d`
                        : `T0+${dayOffset}d`

                return (
                  <div
                    className="rounded-xl border border-border bg-surface px-4 py-3.5 cursor-crosshair select-none"
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
                      setScrubX(12 + ratio * 496)
                    }}
                    onPointerLeave={() => setScrubX(null)}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-foreground-subtle mb-2 tabular-nums">
                      {dayLabel ? (
                        <>
                          <span className="text-foreground font-medium">{dayLabel}</span>
                          <div className="flex items-center gap-3">
                            <span>Outlier idx: {outlierIndex}</span>
                            <span className="text-accent font-medium">
                              Steady idx: {steadyIndex}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <span>Pre-Cutoff History</span>
                          <span>Cutoff T0 Split</span>
                          <span>Next 90d Trajectory</span>
                        </>
                      )}
                    </div>

                    <svg
                      viewBox="0 0 520 128"
                      className="w-full h-32 overflow-visible"
                      aria-hidden="true"
                    >
                      {/* Subtle horizontal grid hairlines */}
                      <line
                        x1="12"
                        y1="30"
                        x2="508"
                        y2="30"
                        className="stroke-border"
                        strokeWidth="1"
                        strokeOpacity="0.45"
                      />
                      <line
                        x1="12"
                        y1="69"
                        x2="508"
                        y2="69"
                        className="stroke-border"
                        strokeWidth="1"
                        strokeOpacity="0.45"
                      />
                      <line
                        x1="12"
                        y1="108"
                        x2="508"
                        y2="108"
                        className="stroke-border-strong"
                        strokeWidth="1"
                      />

                      {/* Subtle area fills underneath trajectory paths */}
                      <path d={OUTLIER_AREA_D} className="fill-foreground-subtle/6" stroke="none" />
                      <path d={STEADY_AREA_D} className="fill-accent/10" stroke="none" />

                      {/* Vertical T0 cutoff split line */}
                      <line
                        x1="260"
                        y1="8"
                        x2="260"
                        y2="108"
                        className="stroke-border-strong"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />

                      {/* Outlier Spike flattening downward post-cutoff */}
                      <path
                        ref={curveOutlierRef}
                        d={OUTLIER_PATH_D}
                        fill="none"
                        className="stroke-foreground-subtle/65"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />

                      {/* Steady Compounding Buyer climbing steadily past cutoff */}
                      <path
                        ref={curveSteadyRef}
                        d={STEADY_PATH_D}
                        fill="none"
                        className="stroke-accent"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />

                      {/* Interactive hover scrubber line & trajectory points */}
                      {activeX !== null && outlierY !== null && steadyY !== null && (
                        <>
                          <line
                            x1={activeX}
                            y1="8"
                            x2={activeX}
                            y2="108"
                            className="stroke-foreground/35"
                            strokeWidth="1"
                          />
                          <circle
                            cx={activeX}
                            cy={outlierY}
                            r="3.5"
                            className="fill-surface stroke-foreground-subtle"
                            strokeWidth="2"
                          />
                          <circle
                            cx={activeX}
                            cy={steadyY}
                            r="4"
                            className="fill-accent stroke-surface"
                            strokeWidth="2"
                          />
                        </>
                      )}

                      {/* Axis baseline ticks (-90d, T0, +90d) */}
                      <text x="12" y="123" className="fill-foreground-subtle font-mono text-[10px]">
                        -90d
                      </text>
                      <text
                        x="260"
                        y="123"
                        textAnchor="middle"
                        className="fill-foreground-muted font-mono text-[10px] font-medium"
                      >
                        T0
                      </text>
                      <text
                        x="508"
                        y="123"
                        textAnchor="end"
                        className="fill-foreground-subtle font-mono text-[10px]"
                      >
                        +90d
                      </text>
                    </svg>
                  </div>
                )
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {COMPARISON_ACCOUNTS.map((acct) => (
                  <div
                    key={acct.name}
                    ref={acct.highlight ? cardSteadyRef : cardOutlierRef}
                    className={
                      acct.highlight
                        ? 'relative overflow-hidden rounded-2xl border border-accent/45 bg-surface-elevated p-5 space-y-5 transition-[border-color] duration-200 hover-fine:hover:border-accent/70'
                        : 'rounded-2xl border border-border bg-surface p-5 space-y-5 transition-[border-color] duration-200 hover-fine:hover:border-border-strong'
                    }
                  >
                    {acct.highlight && (
                      <span
                        ref={highlightRuleRef}
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] origin-left bg-accent"
                      />
                    )}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={
                            acct.highlight
                              ? 'font-mono text-[11px] font-medium text-accent'
                              : 'font-mono text-[11px] text-foreground-subtle'
                          }
                        >
                          {acct.tag}
                        </span>
                        <span className="font-mono text-[11px] text-foreground-muted tabular-nums">
                          {acct.lastOrderAge}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
                        {acct.name}
                      </h3>
                      <p className="text-xs leading-relaxed text-foreground-muted">
                        {acct.pattern}
                      </p>
                    </div>

                    <dl className="space-y-2.5 border-t border-border pt-4 font-mono text-xs tabular-nums">
                      <div className="flex items-center justify-between">
                        <dt className="text-foreground-subtle">Gross Orders</dt>
                        <dd className="text-foreground">{acct.grossOrders}</dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-foreground-subtle">Credit Returns</dt>
                        <dd
                          className={
                            acct.returnsNet.startsWith('-')
                              ? 'text-warning'
                              : 'text-foreground-muted'
                          }
                        >
                          {acct.returnsNet}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between">
                        <dt className="text-foreground-subtle">Naive Sort</dt>
                        <dd className="text-foreground-muted">{acct.naiveRank}</dd>
                      </div>
                    </dl>

                    <div className="flex items-baseline justify-between gap-3 border-t border-border pt-4">
                      <div>
                        <div className="font-mono text-[11px] text-foreground-subtle">
                          Next 90d Forecast
                        </div>
                        <div className="text-xs text-foreground-muted mt-0.5">
                          {acct.interpretation}
                        </div>
                      </div>
                      <div
                        data-forecast-val="true"
                        className={
                          acct.highlight
                            ? 'font-mono text-xl font-semibold tabular-nums text-accent'
                            : 'font-mono text-xl font-semibold tabular-nums text-foreground-muted'
                        }
                      >
                        {acct.vyoraForecast}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingProblemSection
