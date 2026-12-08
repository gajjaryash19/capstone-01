import { useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { DURATION, EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'

interface CadencePhase {
  id: 'healthy' | 'slowing' | 'lapsed'
  step: string
  phaseLabel: string
  cadenceDescription: string
  beatPositions: number[]
  badgeText: string
  signalInterpretation: string
}

const CADENCE_PHASES: CadencePhase[] = [
  {
    id: 'healthy',
    step: '01',
    phaseLabel: 'Consistent cadence',
    cadenceDescription:
      'Predictable intervals between orders sustain reliable repeat contribution.',
    beatPositions: [8, 22, 36, 50, 64, 78, 92],
    badgeText: 'Low Recency Gap',
    signalInterpretation:
      'Active purchase rhythm keeps expected forward frequency high across seasonal shifts.',
  },
  {
    id: 'slowing',
    step: '02',
    phaseLabel: 'Widening intervals',
    cadenceDescription:
      'Time between orders expands past historical norms, signaling early engagement drift.',
    beatPositions: [8, 20, 35, 58, 86],
    badgeText: 'Rising Recency Days',
    signalInterpretation:
      'Increasing inter-purchase gap alerts teams to inspect category shifts or fulfillment friction.',
  },
  {
    id: 'lapsed',
    step: '03',
    phaseLabel: 'Silent horizon',
    cadenceDescription:
      'Extended inactivity past typical repeat windows identifies relationships slipping away.',
    beatPositions: [8, 19, 32],
    badgeText: 'Extended Silence',
    signalInterpretation:
      'High recency paired with zero recent repeat activity flags candidate accounts for timely retention review.',
  },
]

export function LandingRetentionSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const shouldReduceMotion = useReducedMotion()
  const [selectedIdx, setSelectedIdx] = useState<number>(2)

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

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
          (el) => el !== headingRef.current,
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

      // Desktop scroll cadence progression; mobile users control cadence selection directly
      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 62%',
            end: 'center 32%',
            onEnter: () => setSelectedIdx(0),
            onUpdate: (self) => {
              const next = self.progress < 0.34 ? 0 : self.progress < 0.68 ? 1 : 2
              setSelectedIdx(next)
            },
          },
        })
      })
    },
    { scope: sectionRef },
  )

  const activePhase = CADENCE_PHASES[selectedIdx] ?? CADENCE_PHASES[2]

  return (
    <section
      id="retention-risk"
      ref={sectionRef}
      className="relative bg-background py-28 sm:py-36 lg:py-44 border-t border-border/50"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-start">
          {/* Narrative Answering Question 3 */}
          <div ref={copyRef} className="lg:col-span-5 space-y-6 sm:space-y-8">
            <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-foreground-subtle">
              03 — UNDERSTANDING CUSTOMER BEHAVIOR
            </div>

            <h2
              ref={headingRef}
              className="text-[clamp(2.1rem,3.8vw,3.5rem)] font-medium tracking-[-0.04em] leading-[1.03] text-foreground"
            >
              Know who is slipping away.
            </h2>

            <p className="text-base sm:text-[1.05rem] leading-[1.68] text-foreground-muted">
              Businesses understand customer behavior not by waiting for an annual churn report, but
              by reading cadence shifts in real time: shorter recency reinforces loyalty, while
              quiet intervals warn when engagement begins to fade.
            </p>

            {/* Unboxed Architectural Hairline Footnote */}
            <div className="border-l-2 border-accent/65 pl-4 space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground-subtle">
                Data &amp; Pipeline Transparency
              </div>
              <p className="text-xs sm:text-[13px] leading-relaxed text-foreground-muted">
                When pipeline-computed <span className="font-mono text-foreground">churnRisk</span>{' '}
                and <span className="font-mono text-foreground">pActive</span> fields are supplied
                on customer records, Valora displays explicit risk labels. Otherwise, Valora
                surfaces measured recency days and order frequency without invented probabilities.
              </p>
            </div>
          </div>

          {/* Swiss Hairline Cadence Diagnostic List */}
          <div className="lg:col-span-7 border-t border-b border-border/60 py-6 sm:py-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/50">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle">
                Order Interval &amp; Recency Transition
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                Phase {activePhase.step} / 03
              </span>
            </div>

            <div className="divide-y divide-border/60">
              {CADENCE_PHASES.map((phase, idx) => {
                const isCurrent = idx === selectedIdx
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={cn(
                      'w-full text-left py-5 pl-4 border-l-2 transition-all duration-200 cursor-pointer outline-none focus-visible:bg-surface/40',
                      isCurrent
                        ? phase.id === 'lapsed'
                          ? 'border-l-warning opacity-100'
                          : 'border-l-accent opacity-100'
                        : 'border-l-transparent opacity-45 hover:opacity-80',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            'h-2 w-2 rounded-full',
                            phase.id === 'healthy'
                              ? 'bg-accent'
                              : phase.id === 'slowing'
                                ? 'bg-foreground-muted'
                                : 'bg-warning',
                          )}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-medium text-foreground">
                          {phase.phaseLabel}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
                        {phase.badgeText}
                      </span>
                    </div>

                    <div className="relative h-7 flex items-center" aria-hidden="true">
                      <div className="w-full h-[1px] bg-border" />
                      {phase.beatPositions.map((pct, beatIdx) => (
                        <span
                          key={beatIdx}
                          style={{ left: `${pct}%` }}
                          className={cn(
                            'absolute -translate-x-1/2 rounded-full transition-all duration-300',
                            phase.id === 'healthy'
                              ? 'h-2.5 w-2.5 bg-accent'
                              : phase.id === 'slowing'
                                ? 'h-2 w-2 bg-foreground-muted'
                                : 'h-2 w-2 bg-warning',
                          )}
                        />
                      ))}
                      {phase.id === 'lapsed' && (
                        <div
                          style={{ left: '38%', width: '58%' }}
                          className="absolute h-[2px] border-t border-dashed border-warning/70"
                        />
                      )}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
                      {phase.cadenceDescription}
                    </p>
                  </button>
                )
              })}
            </div>

            <div className="pt-3 border-t border-border/50 min-h-[2.5rem] flex items-center text-xs text-foreground">
              <AnimatePresence mode="wait">
                <motion.span
                  key={activePhase.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{
                    duration: shouldReduceMotion ? 0.01 : DURATION.fast,
                    ease: EASINGS.out,
                  }}
                >
                  {activePhase.signalInterpretation}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingRetentionSection
