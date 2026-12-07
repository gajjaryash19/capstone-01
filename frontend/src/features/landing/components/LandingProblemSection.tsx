import { useRef, useState } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { cn } from '@/lib/utils'

type CohortKey = 'compounding' | 'low' | 'declining'

interface CheckpointState {
  id: 'origin' | 'cutoff' | 'horizon'
  label: string
  x: number
  insight: string
}

interface CohortMeta {
  key: CohortKey
  index: string
  label: string
  summary: string
  pathD: string
  pointsAt: { origin: number; cutoff: number; horizon: number }
  strokeClass: string
  dotClass: string
}

const CHECKPOINTS: CheckpointState[] = [
  {
    id: 'origin',
    label: 'Day 01 / Origin',
    x: 92,
    insight:
      'At initial purchase, single-order revenue looks nearly indistinguishable across buyers.',
  },
  {
    id: 'cutoff',
    label: 'Cutoff / T0',
    x: 285,
    insight:
      'By the observation boundary, repeat frequency starts separating steady vs. sporadic accounts.',
  },
  {
    id: 'horizon',
    label: '+90d Horizon',
    x: 560,
    insight:
      'Compounding buyers drive long-term portfolio yield while episodic and declining cohorts flatten.',
  },
]

const COHORTS: CohortMeta[] = [
  {
    key: 'compounding',
    index: '01',
    label: 'High-value compounding',
    summary: 'Consistent repeat orders accumulate steadily past the cutoff window.',
    pathD: 'M 40 282 C 135 274, 210 248, 285 210 C 370 165, 455 104, 560 44',
    pointsAt: { origin: 277, cutoff: 210, horizon: 44 },
    strokeClass: 'stroke-accent',
    dotClass: 'bg-accent',
  },
  {
    key: 'low',
    index: '02',
    label: 'Low-value episodic',
    summary: 'One-off buyers stay near baseline after their initial checkout.',
    pathD: 'M 40 282 C 130 278, 225 270, 315 266 C 410 262, 485 258, 560 254',
    pointsAt: { origin: 279, cutoff: 267, horizon: 254 },
    strokeClass: 'stroke-foreground-muted',
    dotClass: 'bg-foreground-muted',
  },
  {
    key: 'declining',
    index: '03',
    label: 'Declining engagement',
    summary: 'Early order momentum weakens as intervals widen before outreach.',
    pathD: 'M 40 282 C 120 240, 195 154, 285 150 C 365 148, 455 196, 560 232',
    pointsAt: { origin: 256, cutoff: 150, horizon: 232 },
    strokeClass: 'stroke-warning',
    dotClass: 'bg-warning',
  },
]

export function LandingProblemSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const cohortsRef = useRef<HTMLDivElement>(null)
  const pathRefs = useRef<Record<CohortKey, SVGPathElement | null>>({
    compounding: null,
    low: null,
    declining: null,
  })
  const [activeCohort, setActiveCohort] = useState<CohortKey | null>(null)
  const [checkpointIdx, setCheckpointIdx] = useState<number>(2)

  useGsapAnimation(
    () => {
      if (!sectionRef.current) return

      const lowPath = pathRefs.current.low
      const decliningPath = pathRefs.current.declining
      const compoundingPath = pathRefs.current.compounding
      const paths = [lowPath, decliningPath, compoundingPath].filter((p): p is SVGPathElement =>
        Boolean(p),
      )

      if (prefersReducedMotion()) {
        for (const path of paths) {
          gsap.set(path, { strokeDashoffset: 0, opacity: 1 })
        }
        return
      }

      if (headingRef.current) {
        revealClipHeading(headingRef.current, {
          duration: 0.72,
          scrollTrigger: {
            trigger: headingRef.current,
            start: 'top 85%',
            once: true,
          },
        })
      }

      if (copyRef.current) {
        const restCopy = Array.from(copyRef.current.children).filter(
          (el) => el !== headingRef.current && el !== cohortsRef.current,
        )
        if (restCopy.length) {
          gsap.from(restCopy, {
            opacity: 0,
            y: 14,
            duration: 0.6,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: copyRef.current,
              start: 'top 84%',
              once: true,
            },
          })
        }
      }

      if (cohortsRef.current) {
        gsap.from(cohortsRef.current.children, {
          opacity: 0,
          x: -10,
          duration: 0.5,
          stagger: 0.07,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: cohortsRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      for (const path of paths) {
        const length = path.getTotalLength()
        gsap.set(path, {
          strokeDasharray: length,
          strokeDashoffset: length,
        })
      }

      const mm = gsap.matchMedia()

      mm.add('(min-width: 768px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 70%',
            end: 'center 35%',
            scrub: 0.6,
          },
        })

        if (lowPath) tl.to(lowPath, { strokeDashoffset: 0, duration: 1, ease: 'none' }, 0)
        if (decliningPath)
          tl.to(decliningPath, { strokeDashoffset: 0, duration: 1.1, ease: 'none' }, 0.18)
        if (compoundingPath) {
          tl.to(compoundingPath, { strokeDashoffset: 0, duration: 1.2, ease: 'none' }, 0.34)
        }
      })

      mm.add('(max-width: 767px)', () => {
        const mobileTl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 76%',
            once: true,
          },
        })
        if (lowPath)
          mobileTl.to(lowPath, { strokeDashoffset: 0, duration: 0.75, ease: 'power2.out' }, 0)
        if (decliningPath)
          mobileTl.to(
            decliningPath,
            { strokeDashoffset: 0, duration: 0.85, ease: 'power2.out' },
            0.12,
          )
        if (compoundingPath)
          mobileTl.to(
            compoundingPath,
            { strokeDashoffset: 0, duration: 0.95, ease: 'power2.out' },
            0.22,
          )
      })
    },
    { scope: sectionRef },
  )

  const checkpoint = CHECKPOINTS[checkpointIdx] ?? CHECKPOINTS[2]

  return (
    <section
      id="problem"
      ref={sectionRef}
      className="relative bg-background py-24 sm:py-32 lg:py-40 border-t border-border/60"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Editorial Inquiry */}
          <div ref={copyRef} className="lg:col-span-5 space-y-6 sm:space-y-8">
            <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-foreground-subtle">
              01 — WHY CUSTOMER VALUE MATTERS
            </div>

            <h2
              ref={headingRef}
              className="text-[clamp(2.1rem,3.8vw,3.5rem)] font-medium tracking-[-0.04em] leading-[1.03] text-foreground"
            >
              Not every customer creates the same value.
            </h2>

            <p className="text-base sm:text-[1.05rem] leading-[1.68] text-foreground-muted">
              Transaction counts alone flatten meaningful differences between buyers. When teams
              judge performance on aggregate averages, retention effort misses the accounts that
              compound—or quietly erode—long-term revenue.
            </p>

            {/* Architectural Cohort Legend */}
            <div
              ref={cohortsRef}
              className="pt-2 divide-y divide-border/60 border-t border-b border-border/60"
              onMouseLeave={() => setActiveCohort(null)}
            >
              {COHORTS.map((cohort) => {
                const isActive = activeCohort === cohort.key
                const isDimmed = activeCohort !== null && !isActive

                return (
                  <button
                    key={cohort.key}
                    type="button"
                    onMouseEnter={() => setActiveCohort(cohort.key)}
                    onFocus={() => setActiveCohort(cohort.key)}
                    onBlur={() => setActiveCohort(null)}
                    className={cn(
                      'w-full text-left py-4 transition-opacity duration-200 flex items-start gap-4 cursor-pointer outline-none focus-visible:bg-surface/60',
                      isDimmed ? 'opacity-40' : 'opacity-100',
                    )}
                  >
                    <span
                      className={cn('mt-2 h-2 w-2 rounded-full shrink-0', cohort.dotClass)}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">{cohort.label}</span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
                          {cohort.index}
                        </span>
                      </div>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-foreground-muted">
                        {cohort.summary}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Interactive Value Divergence Instrument */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-border/80 bg-surface/50 p-5 sm:p-8 shadow-sm space-y-5">
              {/* Interactive Checkpoint Scrubber Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border/60">
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle">
                  Cohort Value Separation
                </div>
                <div
                  className="inline-flex items-center rounded-full border border-border bg-background p-1 gap-1"
                  role="group"
                  aria-label="Inspect timeline checkpoint"
                >
                  {CHECKPOINTS.map((cp, idx) => (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() => setCheckpointIdx(idx)}
                      className={cn(
                        'rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer',
                        checkpointIdx === idx
                          ? 'bg-foreground text-background font-medium'
                          : 'text-foreground-muted hover:text-foreground',
                      )}
                    >
                      {cp.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Precision Caliper Chart */}
              <div className="relative pt-2">
                <svg
                  viewBox="0 0 600 320"
                  role="img"
                  aria-label="Behavioral divergence showing compounding, episodic low-value, and declining customer trajectories"
                  className="w-full h-auto overflow-visible select-none"
                >
                  {[60, 128, 196, 264].map((yPos) => (
                    <line
                      key={yPos}
                      x1="40"
                      x2="560"
                      y1={yPos}
                      y2={yPos}
                      className="stroke-border/55"
                      strokeWidth="1"
                      strokeDasharray="3 5"
                    />
                  ))}

                  {/* Cutoff boundary */}
                  <line
                    x1="285"
                    x2="285"
                    y1="26"
                    y2="292"
                    className="stroke-border-strong"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />

                  {/* Interactive Caliper Reticle line synced to active checkpoint */}
                  <line
                    x1={checkpoint.x}
                    x2={checkpoint.x}
                    y1="20"
                    y2="294"
                    className="stroke-accent/70 transition-all duration-300"
                    strokeWidth="1.25"
                  />

                  {/* Curves & Interactive Reticle Markers */}
                  {COHORTS.map((cohort) => {
                    const isFocused = activeCohort === null || activeCohort === cohort.key
                    const cyVal = cohort.pointsAt[checkpoint.id]

                    return (
                      <g
                        key={cohort.key}
                        className="transition-opacity duration-200"
                        style={{ opacity: isFocused ? 1 : 0.22 }}
                      >
                        <path
                          ref={(el) => {
                            pathRefs.current[cohort.key] = el
                          }}
                          d={cohort.pathD}
                          fill="none"
                          strokeWidth={cohort.key === 'compounding' ? 2.8 : 2}
                          strokeLinecap="round"
                          className={cohort.strokeClass}
                        />
                        <circle
                          cx={checkpoint.x}
                          cy={cyVal}
                          r={cohort.key === 'compounding' ? 5.5 : 4.5}
                          className={cn(
                            'transition-all duration-300',
                            cohort.key === 'compounding'
                              ? 'fill-accent stroke-background'
                              : cohort.key === 'declining'
                                ? 'fill-warning stroke-background'
                                : 'fill-foreground-muted stroke-background',
                          )}
                          strokeWidth="2"
                        />
                      </g>
                    )
                  })}

                  <text
                    x="40"
                    y="310"
                    className="fill-foreground-subtle font-mono text-[10px] uppercase tracking-[0.14em]"
                  >
                    Acquisition
                  </text>
                  <text
                    x="285"
                    y="310"
                    textAnchor="middle"
                    className="fill-foreground-subtle font-mono text-[10px] uppercase tracking-[0.14em]"
                  >
                    Observation Cutoff
                  </text>
                  <text
                    x="560"
                    y="310"
                    textAnchor="end"
                    className="fill-foreground-subtle font-mono text-[10px] uppercase tracking-[0.14em]"
                  >
                    +90d Window
                  </text>
                </svg>
              </div>

              {/* Dynamic Checkpoint Explanation */}
              <div className="pt-4 border-t border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="text-foreground font-medium">{checkpoint.insight}</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle shrink-0">
                  Normalized Comparison
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingProblemSection
