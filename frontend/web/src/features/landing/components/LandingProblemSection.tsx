import { useRef } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'

const BUYER_EXAMPLES = [
  {
    role: 'One large order, heavy returns',
    gross: '£3,420',
    returns: '−£940',
    recency: '118 days ago',
    oldRank: '#1',
    forecast: '£140',
    note: 'Past totals rank this account first because of one seasonal spike. Recency and returns tell a different story.',
    accent: false,
  },
  {
    role: 'Steady orders, zero returns',
    gross: '£2,180',
    returns: '£0',
    recency: '8 days ago',
    oldRank: '#2',
    forecast: '£695',
    note: 'Smaller on paper, yet orders every 24 days without a refund. Far more likely to spend again next quarter.',
    accent: true,
  },
] as const

const TIMELINE_SEGMENTS = [
  {
    label: 'Order history',
    detail: 'All past orders & negative returns before the cutoff date.',
    width: 'lg:col-span-5',
    tone: 'border-t border-border-strong text-foreground',
  },
  {
    label: 'Cutoff date',
    detail: 'Strict boundary—no future sales ever touch training.',
    width: 'lg:col-span-2',
    tone: 'border-t-2 border-accent text-accent',
  },
  {
    label: 'Next 90 days',
    detail: 'Forecast window tested directly on unseen later months.',
    width: 'lg:col-span-5',
    tone: 'border-t border-border-strong text-foreground',
  },
] as const

/**
 * Chapter 1 — Explains the core problem directly from the Hero promise:
 * why raw revenue totals mislead, shown with two concrete buyers and a clean timeline.
 */
export function LandingProblemSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const comparisonRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      const blocks = [headerRef.current, comparisonRef.current, timelineRef.current].filter(Boolean)
      blocks.forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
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
      aria-label="Why past sales totals mislead"
      className="relative z-10 scroll-mt-16 border-t border-border bg-surface text-foreground py-24 sm:py-32 lg:py-40"
    >
      <div className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 space-y-20 sm:space-y-24">
        {/* Direct, Plain-English Problem Statement */}
        <div ref={headerRef} className="max-w-3xl space-y-6">
          <h2 className="font-display text-[clamp(2.25rem,4.6vw,4.25rem)] tracking-[-0.04em] leading-[1.03] text-balance">
            Past sales don&apos;t tell you who buys{' '}
            <span className="whitespace-nowrap">
              next
              <DisplayPeriod />
            </span>
          </h2>
          <p className="max-w-2xl text-base sm:text-lg leading-[1.65] text-foreground-muted text-pretty">
            Most retail reports simply add up revenue and stop. Refunds, one-off spikes, and quiet
            accounts quietly rise to the top—hiding the steady customers carrying next quarter.
          </p>
        </div>

        {/* Clean Two-Buyer Comparison Table Directly on Surface */}
        <div
          ref={comparisonRef}
          className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border border-t border-b border-border"
        >
          {BUYER_EXAMPLES.map((buyer) => (
            <article
              key={buyer.role}
              className={
                buyer.accent
                  ? 'py-10 sm:py-12 lg:pl-14 flex flex-col justify-between gap-10'
                  : 'py-10 sm:py-12 lg:pr-14 flex flex-col justify-between gap-10'
              }
            >
              <div className="space-y-6">
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="text-base font-medium text-foreground">{buyer.role}</h3>
                  <span className="text-xs text-foreground-subtle tabular-nums whitespace-nowrap">
                    Old rank {buyer.oldRank}
                  </span>
                </div>

                <dl className="grid grid-cols-3 gap-4 border-t border-border/70 pt-5 tabular-nums">
                  <div>
                    <dt className="text-xs text-foreground-subtle">Orders</dt>
                    <dd className="mt-1 text-base text-foreground">{buyer.gross}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-foreground-subtle">Returns</dt>
                    <dd
                      className={
                        buyer.returns !== '£0'
                          ? 'mt-1 text-base text-warning'
                          : 'mt-1 text-base text-foreground-muted'
                      }
                    >
                      {buyer.returns}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-foreground-subtle">Last order</dt>
                    <dd className="mt-1 text-base text-foreground-muted">{buyer.recency}</dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-t border-border/70 pt-6">
                <p className="max-w-xs text-sm leading-relaxed text-foreground-muted">
                  {buyer.note}
                </p>
                <div className="sm:text-right shrink-0">
                  <div className="text-xs text-foreground-subtle">Expected next 90 days</div>
                  <div
                    className={
                      buyer.accent
                        ? 'mt-1 font-display text-4xl sm:text-5xl tracking-[-0.04em] leading-none tabular-nums text-accent'
                        : 'mt-1 font-display text-4xl sm:text-5xl tracking-[-0.04em] leading-none tabular-nums text-foreground-muted'
                    }
                  >
                    {buyer.forecast}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Clean Structural Timeline Explaining the Cutoff Boundary */}
        <div ref={timelineRef} className="space-y-4">
          <p className="text-sm text-foreground-subtle">How Vyora separates past from future</p>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4">
            {TIMELINE_SEGMENTS.map((seg) => (
              <div key={seg.label} className={`${seg.width} pt-4 space-y-1.5 ${seg.tone}`}>
                <div className="text-sm font-medium">{seg.label}</div>
                <p className="text-sm leading-relaxed text-foreground-muted">{seg.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingProblemSection
