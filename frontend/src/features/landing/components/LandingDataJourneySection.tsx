import { useRef } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useTheme } from '@/hooks/useTheme'

const CAPABILITY_PHRASES = [
  'Signed Net Revenue',
  'Temporal Cutoff Splits',
  'RandomForest Regression',
  'Linear & Mean Baselines',
  'Return Adjustments',
  'Explicit Null Handling',
  'Out-of-Time Verification',
] as const

const WORKFLOW_STEPS = [
  {
    stage: 'Ingest',
    label: 'Upload Orders',
    detail: 'Import retail transaction CSV with dates, amounts, and customer IDs.',
  },
  {
    stage: 'Sanitize',
    label: 'Clean & Validate',
    detail: 'Audit missing values and preserve negative return adjustments.',
  },
  {
    stage: 'Validate',
    label: 'Test Past Months',
    detail: 'Verify forecast accuracy against unseen chronological holdout periods.',
  },
  {
    stage: 'Prioritize',
    label: 'Prioritize 90 Days',
    detail: 'Focus retention outreach on compounding and shifting accounts.',
  },
] as const

export function LandingDataJourneySection() {
  const sectionRef = useRef<HTMLElement>(null)
  const slashContainerRef = useRef<HTMLDivElement>(null)
  const kineticTopRef = useRef<HTMLDivElement>(null)
  const kineticBottomRef = useRef<HTMLDivElement>(null)
  const { resolvedTheme } = useTheme()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      if (slashContainerRef.current) {
        const items = slashContainerRef.current.querySelectorAll<HTMLElement>('[data-slash-label]')
        if (items.length) {
          const styles = getComputedStyle(document.documentElement)
          const mutedInk = styles.getPropertyValue('--foreground-subtle').trim() || '#8b93a3'
          const litInk = styles.getPropertyValue('--foreground').trim() || '#f4f5f6'
          gsap.set(items, { opacity: 1, color: mutedInk })
          gsap.to(items, {
            color: litInk,
            stagger: 0.08,
            ease: 'none',
            scrollTrigger: {
              trigger: slashContainerRef.current,
              start: 'top 80%',
              end: 'bottom 52%',
              scrub: 0.4,
            },
          })
        }
      }

      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        if (kineticTopRef.current) {
          gsap.fromTo(
            kineticTopRef.current,
            { xPercent: -6 },
            {
              xPercent: 5,
              ease: 'none',
              scrollTrigger: {
                trigger: kineticTopRef.current,
                start: 'top 92%',
                end: 'bottom 20%',
                scrub: 0.4,
              },
            },
          )
        }
        if (kineticBottomRef.current) {
          gsap.fromTo(
            kineticBottomRef.current,
            { xPercent: 6 },
            {
              xPercent: -5,
              ease: 'none',
              scrollTrigger: {
                trigger: kineticBottomRef.current,
                start: 'top 92%',
                end: 'bottom 20%',
                scrub: 0.4,
              },
            },
          )
        }
      })
    },
    { scope: sectionRef, dependencies: [resolvedTheme] },
  )

  return (
    <section
      id="decisions"
      ref={sectionRef}
      className="relative z-40 scroll-mt-24 border-t border-border bg-background text-foreground pt-24 pb-0 sm:pt-28 lg:pt-32 overflow-hidden"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-20 sm:space-y-28">
        {/* Scroll-Illuminated Slash Capabilities Matrix (Semantic h2) */}
        <div ref={slashContainerRef}>
          <h2 className="font-display text-[clamp(1.8rem,3.65vw,3.4rem)] font-semibold tracking-[-0.036em] leading-[1.24] flex flex-wrap items-baseline gap-x-3 gap-y-2">
            {CAPABILITY_PHRASES.map((phrase, idx) => (
              <span key={phrase} className="inline-flex items-baseline gap-3">
                <span data-slash-label>{phrase}</span>
                {idx < CAPABILITY_PHRASES.length - 1 && (
                  <span aria-hidden="true" className="text-accent">
                    /
                  </span>
                )}
              </span>
            ))}
          </h2>
        </div>

        {/* 4-Step Horizontal Architectural Pipeline Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-border pt-10 sm:pt-12">
          {WORKFLOW_STEPS.map((step) => (
            <div key={step.label} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-accent">{step.stage}</span>
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
              </div>
              <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
                {step.label}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-foreground-muted text-pretty">
                {step.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Full-Width Opposite-Sliding Kinetic Display Typography Band (Safe Wrapping on Narrow Mobile) */}
      <div className="mt-20 sm:mt-24 border-t border-border bg-surface text-foreground py-14 sm:py-20 select-none overflow-hidden">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-2 sm:space-y-4">
          <div
            ref={kineticTopRef}
            className="font-display text-[clamp(1.5rem,5.2vw,5.15rem)] font-semibold tracking-[-0.045em] leading-[1.04] sm:whitespace-nowrap text-balance"
          >
            Tested on unseen months.
          </div>
          <div
            ref={kineticBottomRef}
            className="font-display text-[clamp(1.5rem,5.2vw,5.15rem)] font-semibold tracking-[-0.045em] leading-[1.04] text-right text-accent sm:whitespace-nowrap text-balance"
          >
            Honest about every limit.
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingDataJourneySection
