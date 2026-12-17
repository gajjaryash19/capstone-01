import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { gsap, DrawSVGPlugin } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { EASINGS, DURATION } from '@/styles/motion'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { cn } from '@/lib/utils'

interface PipelineStage {
  id: string
  step: string
  title: string
  shortSummary: string
  inputs: string[]
  guarantee: string
  limitation: string
}

const PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 'ingest',
    step: '01',
    title: 'Ingest & Preserve Net Returns',
    shortSummary: 'Normalize customer IDs, timestamps, and signed amounts from raw retail CSVs.',
    inputs: ['Customer identifier', 'Order timestamp', 'Signed amount (orders + credits)'],
    guarantee:
      'Keeps negative return adjustments inside net historical spend instead of inflating sales.',
    limitation:
      'Rows without valid customer identifiers are counted cleanly and excluded prior to training.',
  },
  {
    id: 'cutoff',
    step: '02',
    title: 'Isolate Signals Before Cutoff T0',
    shortSummary:
      'Compute behavioral features strictly up to T0 so zero future data leaks backward.',
    inputs: ['Recency (days elapsed)', 'Repeat order cadence', 'Pre-T0 signed net revenue'],
    guarantee:
      'Every predictor uses strictly pre-cutoff purchases; later months form the unseen 90d target.',
    limitation:
      'Requires sufficient longitudinal order depth (>= 135 days) for full out-of-time validation.',
  },
  {
    id: 'audit',
    step: '03',
    title: 'Benchmark Before Acting',
    shortSummary:
      'Compare RandomForest forecasts side-by-side with naive heuristics on unseen months.',
    inputs: [
      'RandomForest Regressor',
      'Linear RFM baseline',
      'Mean & Median baselines (MAE / RMSE)',
    ],
    guarantee:
      'Displays native-currency holdout errors right beside predictions so teams inspect lift directly.',
    limitation: 'Estimates 90-day forward revenue only—not speculative lifetime profit margins.',
  },
]

export function LandingClvValueSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const cardsRef = useRef<HTMLDivElement>(null)
  const railLineRef = useRef<SVGPathElement>(null)
  const scrambleLabelRef = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState<string>(PIPELINE_STAGES[0].id)
  const reduceMotion = useReducedMotion()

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

      if (railLineRef.current) {
        try {
          DrawSVGPlugin.getLength(railLineRef.current)
          gsap.fromTo(
            railLineRef.current,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              ease: 'none',
              scrollTrigger: {
                trigger: cardsRef.current,
                start: 'top 84%',
                end: 'top 42%',
                scrub: 0.5,
              },
            },
          )
        } catch {
          // Safe test-env noop
        }
      }

      if (cardsRef.current) {
        gsap.fromTo(
          cardsRef.current.children,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.62,
            stagger: 0.09,
            ease: 'vyoraExpo',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: cardsRef.current,
              start: 'top 82%',
              once: true,
            },
          },
        )
      }
    },
    { scope: sectionRef },
  )

  const activeStage = PIPELINE_STAGES.find((s) => s.id === activeId) ?? PIPELINE_STAGES[0]

  useEffect(() => {
    const el = scrambleLabelRef.current
    if (!el || prefersReducedMotion()) return

    const tween = gsap.to(el, {
      duration: 0.42,
      scrambleText: {
        text: `Stage ${activeStage.step} Inputs`,
        chars: '0123456789STG',
        revealDelay: 0.08,
      },
      ease: 'none',
    })
    return () => {
      tween.kill()
    }
  }, [activeStage.step])

  return (
    <section
      id="workflow"
      ref={sectionRef}
      aria-label="Three-stage forecasting architecture"
      className="relative z-20 scroll-mt-24 border-t border-border bg-background text-foreground pt-24 pb-24 sm:pt-28 sm:pb-28"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-12 sm:space-y-16">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">
              02 · Forecasting Architecture
            </div>
            <h2
              ref={headingRef}
              className="font-display text-[clamp(2.2rem,4.3vw,3.9rem)] font-semibold tracking-[-0.04em] leading-[1.03] text-balance"
            >
              Three verifiable steps from order CSV to 90-day{' '}
              <span className="whitespace-nowrap">
                priorities
                <DisplayPeriod />
              </span>
            </h2>
          </div>

          <p className="lg:col-span-5 text-sm sm:text-base leading-[1.68] text-foreground-muted lg:text-right text-pretty">
            Inspect each stage of the pipeline to see which behavioral inputs Vyora uses and what
            safeguards prevent optimistic overfitting.
          </p>
        </div>

        <div className="space-y-4">
          {/* Scrubbed DrawSVG Connecting Vector Rail + Active Stepper Anchor */}
          <div className="hidden md:block px-8" aria-hidden="true">
            <svg viewBox="0 0 1200 18" className="w-full h-4 overflow-visible">
              <line x1="0" y1="9" x2="1200" y2="9" className="stroke-border" strokeWidth="1" />
              <path
                ref={railLineRef}
                d="M 0 9 L 1200 9"
                fill="none"
                className="stroke-accent"
                strokeWidth="1.75"
              />
              {PIPELINE_STAGES.map((stage, idx) => {
                const cx = idx * 600
                const isNodeActive = stage.id === activeStage.id
                return (
                  <g key={stage.id}>
                    {isNodeActive && (
                      <circle
                        cx={cx}
                        cy="9"
                        r="6.5"
                        fill="none"
                        className="stroke-accent/45"
                        strokeWidth="1.5"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy="9"
                      r={isNodeActive ? '3.5' : '3'}
                      className={
                        isNodeActive
                          ? 'fill-accent transition-[fill,r] duration-200'
                          : 'fill-surface stroke-border-strong transition-[fill,stroke] duration-200'
                      }
                      strokeWidth={isNodeActive ? 0 : 1.5}
                    />
                  </g>
                )
              })}
            </svg>
          </div>

          {/* Unified Architectural Hairline Stepper Ledger */}
          <div
            ref={cardsRef}
            className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border rounded-2xl border border-border-strong bg-surface overflow-hidden"
            role="tablist"
            aria-label="Pipeline stages"
          >
            {PIPELINE_STAGES.map((stage) => {
              const isSelected = stage.id === activeStage.id
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  id={`stage-tab-${stage.id}`}
                  aria-selected={isSelected}
                  aria-controls={`stage-panel-${stage.id}`}
                  onClick={() => setActiveId(stage.id)}
                  className={cn(
                    'group relative overflow-hidden p-6 text-left transition-[background-color,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                    isSelected
                      ? 'bg-surface-elevated'
                      : 'bg-surface hover-fine:hover:bg-surface-hover',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute inset-x-0 top-0 h-[2px] origin-left bg-accent transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]',
                      isSelected ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0',
                    )}
                  />

                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-border/80">
                    <span
                      className={cn(
                        'font-mono text-xs tabular-nums transition-colors duration-150',
                        isSelected ? 'text-accent font-medium' : 'text-foreground-subtle',
                      )}
                    >
                      Step {stage.step}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-1.5 w-1.5 rounded-full transition-transform duration-200',
                        isSelected ? 'scale-125 bg-accent' : 'scale-100 bg-border-strong',
                      )}
                    />
                  </div>

                  <h3 className="mt-4 font-display text-xl font-semibold tracking-tight text-foreground">
                    {stage.title}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-foreground-muted">
                    {stage.shortSummary}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Focused Selected Stage Specification Ledger */}
        <div
          id={`stage-panel-${activeStage.id}`}
          role="tabpanel"
          aria-labelledby={`stage-tab-${activeStage.id}`}
          className="rounded-2xl sm:rounded-3xl border border-border-strong bg-surface p-6 sm:p-8"
        >
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={activeStage.id}
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{
                duration: reduceMotion ? 0 : DURATION.fast,
                ease: EASINGS.out,
              }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              <div className="lg:col-span-4 space-y-3">
                <div ref={scrambleLabelRef} className="font-mono text-xs text-accent">
                  Stage {activeStage.step} Inputs
                </div>
                <ul className="space-y-2.5">
                  {activeStage.inputs.map((inputItem) => (
                    <li
                      key={inputItem}
                      className="flex items-center gap-2.5 text-sm text-foreground"
                    >
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent/80"
                      />
                      <span>{inputItem}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-4 space-y-2 lg:border-l lg:border-border lg:pl-8">
                <div className="font-mono text-xs text-foreground-subtle">Verification Rule</div>
                <p className="text-sm leading-relaxed text-foreground-muted">
                  {activeStage.guarantee}
                </p>
              </div>

              <div className="lg:col-span-4 space-y-2 lg:border-l lg:border-border lg:pl-8">
                <div className="font-mono text-xs text-foreground-subtle">Scope Boundary</div>
                <p className="text-sm leading-relaxed text-foreground-muted">
                  {activeStage.limitation}
                </p>
              </div>
            </m.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}

export default LandingClvValueSection
