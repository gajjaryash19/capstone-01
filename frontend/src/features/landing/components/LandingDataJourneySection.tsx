import { useRef, useEffect, useState } from 'react'
import { gsap, ScrollTrigger } from '@/lib/motion/gsap'
import { revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { StoryTunnelCanvas } from './StoryTunnelCanvas'
import { cn } from '@/lib/utils'

interface DecisionStage {
  step: string
  tag: string
  title: string
  detail: string
  targetProgress: number
}

const DECISION_STAGES: DecisionStage[] = [
  {
    step: '01',
    tag: 'Raw Customer Ledger',
    title: 'Disparate transactions obscure customer momentum',
    detail:
      'Individual order timestamps, gross baskets, and return credits arrive unranked with no forward priority.',
    targetProgress: 0.08,
  },
  {
    step: '02',
    tag: 'Cutoff Aggregation',
    title: 'Behavioral features align around clean windows',
    detail:
      'Every qualifying customer record resolves cleanly at cutoff into Recency days, order Frequency, and signed Net Monetary spend.',
    targetProgress: 0.44,
  },
  {
    step: '03',
    tag: 'Confident Prioritization',
    title: 'Teams focus effort where future value concentrates',
    detail:
      'High-yield forecasts, steady repeaters, and quiet accounts separate cleanly so retention actions reflect expected impact.',
    targetProgress: 0.88,
  },
]

export function LandingDataJourneySection() {
  const sectionRef = useRef<HTMLElement>(null)
  const pinStageRef = useRef<HTMLDivElement>(null)
  const portalRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const progressRef = useRef(0.88)
  const [activeChapter, setActiveChapter] = useState(() => {
    if (prefersReducedMotion()) return 2
    if (typeof window !== 'undefined' && window.innerWidth < 768) return 2
    return 0
  })

  useEffect(() => {
    const section = sectionRef.current
    const pinStage = pinStageRef.current
    const portal = portalRef.current
    if (!section || !pinStage || !portal) return

    if (prefersReducedMotion()) {
      progressRef.current = 0.88
      gsap.set(portal, { clipPath: 'inset(0% 0% 0% 0% round 0px)' })
      return
    }

    const ctx = gsap.context(() => {
      if (headingRef.current) {
        revealClipHeading(headingRef.current, {
          duration: 0.72,
          scrollTrigger: {
            trigger: headingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }
    }, sectionRef)

    const mm = gsap.matchMedia()

    mm.add('(min-width: 768px)', () => {
      progressRef.current = 0.05
      gsap.set(portal, {
        clipPath: 'inset(3% 2.5% 3% 2.5% round 24px)',
      })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: pinStage,
          start: 'top top',
          end: '+=240%',
          pin: true,
          scrub: 0.55,
          anticipatePin: 1,
          onUpdate: (self) => {
            progressRef.current = self.progress
            const nextChapter = self.progress < 0.34 ? 0 : self.progress < 0.68 ? 1 : 2
            setActiveChapter(nextChapter)
          },
        },
      })

      // Opening curtain expansion echoing Lusion 00:11-00:12
      tl.to(
        portal,
        {
          clipPath: 'inset(0% 0% 0% 0% round 0px)',
          duration: 0.16,
          ease: 'power2.inOut',
        },
        0,
      )
      // Hold fullscreen data synthesis sequence across center scroll range
      tl.to({}, { duration: 0.7 }, 0.16)
      // Closing curtain release back into page grid margins echoing 00:20-00:21
      tl.to(
        portal,
        {
          clipPath: 'inset(2.5% 2.5% 2.5% 2.5% round 24px)',
          duration: 0.14,
          ease: 'power2.inOut',
        },
        0.86,
      )

      const refreshId = window.setTimeout(() => {
        ScrollTrigger.refresh()
      }, 120)

      return () => {
        window.clearTimeout(refreshId)
      }
    })

    mm.add('(max-width: 767px)', () => {
      progressRef.current = 0.88
      gsap.set(portal, { clipPath: 'inset(0% 0% 0% 0% round 0px)' })
    })

    return () => {
      mm.revert()
      ctx.revert()
    }
  }, [])

  return (
    <section
      id="decisions"
      ref={sectionRef}
      className="relative bg-background py-6 md:py-0 border-t border-border/60"
    >
      <div
        ref={pinStageRef}
        className="relative min-h-[640px] md:h-screen w-full overflow-hidden bg-background"
      >
        {/* Expanding / Receding Architectural Synthesis Portal */}
        <div
          ref={portalRef}
          className="relative h-full min-h-[640px] md:min-h-0 w-full overflow-hidden bg-[#f1f4f9] text-[#111318] dark:bg-[#06070a] dark:text-[#f4f5f6]"
        >
          <div className="absolute inset-0 z-0">
            <StoryTunnelCanvas progressRef={progressRef} />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#f1f4f9]/96 via-[#f1f4f9]/78 to-transparent dark:from-[#06070a]/95 dark:via-[#06070a]/72 dark:to-transparent md:w-[58%]" />
          </div>

          <div className="relative z-10 h-full mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 py-16 md:py-24 flex flex-col justify-between">
            <div className="max-w-xl space-y-4">
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#3451d1] dark:text-[#a4b7ff]">
                04 — HOW ANALYTICS SUPPORTS DECISIONS
              </div>

              <h2
                ref={headingRef}
                className="text-[clamp(2rem,3.6vw,3.45rem)] font-medium tracking-[-0.038em] leading-[1.05] text-[#111318] dark:text-[#f4f5f6]"
              >
                From customer data to confident decisions.
              </h2>

              <p className="text-sm sm:text-base leading-[1.68] text-[#475569] dark:text-[#a1a7b3]">
                Scroll—or select a stage below—to watch raw order logs condense into aligned
                customer behavior signals and actionable priority bands.
              </p>
            </div>

            <div className="mt-10 md:mt-0 max-w-lg border-l border-[#cfd7e6] dark:border-white/10">
              {DECISION_STAGES.map((stage, idx) => {
                const isCurrent = activeChapter === idx

                return (
                  <button
                    key={stage.step}
                    type="button"
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => {
                      progressRef.current = stage.targetProgress
                      setActiveChapter(idx)
                    }}
                    className={cn(
                      'group -ml-px block w-full text-left border-l-2 py-3 sm:py-3.5 pl-4 sm:pl-5 pr-4 transition-all duration-300 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-[#3451d1] dark:focus-visible:ring-[#a4b7ff]',
                      isCurrent
                        ? 'border-l-[#3451d1] bg-gradient-to-r from-[#f1f4f9]/92 via-[#f1f4f9]/65 to-transparent opacity-100 dark:border-l-[#a4b7ff] dark:from-[#080a0f]/88 dark:via-[#080a0f]/50 dark:to-transparent'
                        : 'border-l-transparent bg-transparent opacity-72 hover:opacity-100 hover:border-l-[#99a5bd] dark:opacity-55 dark:hover:opacity-90 dark:hover:border-l-white/30',
                    )}
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <span
                        className={cn(
                          'font-mono text-[10px] uppercase tracking-[0.18em] transition-colors',
                          isCurrent
                            ? 'text-[#3451d1] dark:text-[#a4b7ff]'
                            : 'text-[#64748b] dark:text-[#7c8391]',
                        )}
                      >
                        {stage.step} / {stage.tag}
                      </span>
                      {isCurrent && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#3451d1] dark:bg-[#a4b7ff] dark:shadow-[0_0_8px_#a4b7ff]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div
                      className={cn(
                        'text-sm sm:text-[15px] font-medium tracking-[-0.01em] transition-colors',
                        isCurrent
                          ? 'text-[#111318] dark:text-[#f4f5f6]'
                          : 'text-[#334155] dark:text-[#c7ccd6]',
                      )}
                    >
                      {stage.title}
                    </div>
                    {isCurrent && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-[#a1a7b3]">
                        {stage.detail}
                      </p>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingDataJourneySection
