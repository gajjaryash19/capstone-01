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
        {/* Expanding / Receding Architectural Portal */}
        <div
          ref={portalRef}
          className="relative h-full min-h-[640px] md:min-h-0 w-full overflow-hidden border border-[#dce1eb] bg-[#f1f4f9] text-[#111318] dark:border-transparent dark:bg-[#06070a] dark:text-[#f4f5f6]"
        >
          <div className="absolute inset-0 z-0">
            <StoryTunnelCanvas progressRef={progressRef} />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#f1f4f9]/96 via-[#f1f4f9]/84 to-[#f1f4f9]/35 md:bg-gradient-to-r md:from-[#f1f4f9]/96 md:via-[#f1f4f9]/82 md:to-transparent dark:bg-gradient-to-r dark:from-[#06070a]/95 dark:via-[#06070a]/72 dark:to-transparent md:w-[58%]" />
          </div>

          <div className="relative z-10 h-full mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 py-16 md:py-24 flex flex-col justify-between">
            <div className="max-w-xl space-y-4">
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#4460d6] dark:text-[#a4b7ff]">
                04 — HOW ANALYTICS SUPPORTS DECISIONS
              </div>

              <h2
                ref={headingRef}
                className="text-[clamp(2rem,3.6vw,3.45rem)] font-medium tracking-[-0.038em] leading-[1.05] text-[#111318] dark:text-[#f4f5f6]"
              >
                From customer data to confident decisions.
              </h2>

              <p className="text-sm sm:text-base leading-[1.68] text-[#4c5566] dark:text-[#a1a7b3]">
                Scroll—or select a stage below—to watch raw order logs condense into aligned
                customer behavior signals and actionable priority bands.
              </p>
            </div>

            <div className="mt-10 md:mt-0 max-w-xl space-y-3">
              {DECISION_STAGES.map((stage, idx) => {
                const isCurrent = activeChapter === idx

                return (
                  <button
                    key={stage.step}
                    type="button"
                    onClick={() => {
                      progressRef.current = stage.targetProgress
                      setActiveChapter(idx)
                    }}
                    className={cn(
                      'w-full text-left rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 transition-all duration-300 backdrop-blur-md cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-ring',
                      isCurrent
                        ? 'border-[#4460d6]/55 border-l-[3px] border-l-[#4460d6] bg-white/95 shadow-[0_6px_20px_-6px_rgba(17,19,24,0.08)] opacity-100 dark:border dark:border-[#a4b7ff]/55 dark:border-l dark:border-l-[#a4b7ff]/55 dark:bg-[#0d1017]/90 dark:shadow-none'
                        : 'border-[#d6dce8] bg-white/75 opacity-80 hover:opacity-100 hover:bg-white hover:border-[#b7c0d2] dark:border-white/10 dark:bg-[#090b10]/65 dark:opacity-60 dark:hover:opacity-85 dark:hover:bg-[#090b10]/65',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#4460d6] dark:text-[#a4b7ff]">
                        {stage.step} / {stage.tag}
                      </span>
                      {isCurrent && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#4460d6] dark:bg-[#a4b7ff] dark:shadow-[0_0_8px_#a4b7ff]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="text-sm font-medium text-[#111318] dark:text-[#f4f5f6]">
                      {stage.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4c5566] dark:text-[#a1a7b3]">
                      {stage.detail}
                    </p>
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
