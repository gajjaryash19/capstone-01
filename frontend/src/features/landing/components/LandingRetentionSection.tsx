import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { ArrowRight, Plus } from 'lucide-react'
import { gsap, ScrollTrigger } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { EASINGS, DURATION } from '@/styles/motion'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { cn } from '@/lib/utils'

interface DecisionTier {
  id: string
  cadence: string
  title: string
  action: string
  summary: string
}

const DECISION_TIERS: DecisionTier[] = [
  {
    id: 'compounders',
    cadence: 'Steady Repeat',
    title: 'Protect High-Cadence Accounts',
    action: 'Retain & deepen replenishment timing',
    summary:
      'Accounts with short recency intervals and positive net spend drive dependable 90-day revenue.',
  },
  {
    id: 'drift',
    cadence: 'Widening Gap',
    title: 'Catch Silent Drift Early',
    action: 'Trigger win-back outreach before churn',
    summary:
      'Flag buyers whose elapsed days since last order are stretching noticeably past personal cadence.',
  },
  {
    id: 'returns',
    cadence: 'Return Adjusted',
    title: 'Separate Gross Hype from Net Reality',
    action: 'Avoid over-investing in high-credit baskets',
    summary:
      'Accounts inflated by large cancelled orders are leveled accurately once returns are subtracted.',
  },
]

const TICKER_ITEMS = [
  'Signed Net Revenue',
  'Zero Future Leakage',
  '90-Day Conditional Window',
  'Returns & Credits Preserved',
  'Holdout MAE & RMSE Audited',
  'Explicit Null Handling',
] as const

interface FaqItem {
  id: string
  question: string
  answer: string
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'csv-format',
    question: 'What order file format does Vyora expect?',
    answer:
      'Upload any retail transaction CSV or TSV containing a customer ID, order date, and transaction amount. Vyora previews your column mapping, keeps negative return rows intact, and logs excluded rows cleanly before training.',
  },
  {
    id: 'horizon-scope',
    question: 'Why predict 90 days instead of full customer lifetime value?',
    answer:
      'Multi-year lifetime value assumes fixed retention and undisclosed margins. Predicting the next 90 days of signed net revenue keeps expectations anchored to verifiable order cadence and observable holdout months.',
  },
  {
    id: 'returns',
    question: 'How are cancellations and refunds handled?',
    answer:
      'Negative credit rows reduce historical signed net spend rather than being dropped, ensuring high-return customers are ranked below genuinely profitable repeat accounts.',
  },
  {
    id: 'validation',
    question: 'How can our team trust model accuracy?',
    answer:
      'Every run tests chronologically on unseen future months after Cutoff T0 and plots RandomForest MAE and RMSE side-by-side against Linear RFM, Mean, and Median baselines.',
  },
  {
    id: 'risk-labels',
    question: 'What appears when optional survival probabilities are unavailable?',
    answer:
      'Vyora displays measured recency days, repeat counts, and an explicit em-dash instead of fabricating synthetic risk scores.',
  },
]

export function LandingRetentionSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const tiersRef = useRef<HTMLDivElement>(null)
  const tickerTrackRef = useRef<HTMLDivElement>(null)
  const faqHeadingRef = useRef<HTMLHeadingElement>(null)
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id)
  const reduceMotion = useReducedMotion()
  const { user } = useAuth()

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

      if (tiersRef.current) {
        gsap.fromTo(
          tiersRef.current.children,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.62,
            stagger: 0.09,
            ease: 'vyoraExpo',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: tiersRef.current,
              start: 'top 84%',
              once: true,
            },
          },
        )
      }

      if (faqHeadingRef.current) {
        revealClipHeading(faqHeadingRef.current, {
          duration: 0.78,
          scrollTrigger: {
            trigger: faqHeadingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      // Velocity-responsive seamless ambient ticker ribbon (paused whenever offscreen)
      if (tickerTrackRef.current) {
        const track = tickerTrackRef.current
        let xPct = 0
        let velocityBoost = 0
        let isTickerActive = false

        const scrollWatch = ScrollTrigger.create({
          trigger: track,
          start: 'top bottom',
          end: 'bottom top',
          onUpdate: (self) => {
            if (!isTickerActive) return
            const v = Math.max(-1800, Math.min(1800, self.getVelocity()))
            velocityBoost = v * 0.00018
          },
        })

        const tick = () => {
          velocityBoost *= 0.92
          xPct = gsap.utils.wrap(-50, 0, xPct - 0.028 - velocityBoost)
          gsap.set(track, { xPercent: xPct })
        }

        const observer =
          typeof IntersectionObserver !== 'undefined'
            ? new IntersectionObserver(([entry]) => {
                const nextActive = Boolean(entry?.isIntersecting)
                if (nextActive === isTickerActive) return
                isTickerActive = nextActive
                if (isTickerActive) {
                  gsap.ticker.add(tick)
                } else {
                  gsap.ticker.remove(tick)
                }
              })
            : null

        if (observer) {
          observer.observe(track)
        } else {
          isTickerActive = true
          gsap.ticker.add(tick)
        }

        return () => {
          observer?.disconnect()
          gsap.ticker.remove(tick)
          scrollWatch.kill()
        }
      }
    },
    { scope: sectionRef },
  )

  const targetHref = user ? '/app' : '/login'

  const handlePrefetch = () => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute('overview')
    } else {
      prefetchRoute('authLayout')
      prefetchRoute('login')
    }
  }

  return (
    <section
      id="retention"
      ref={sectionRef}
      aria-label="Retention decisions and common questions"
      className="relative z-40 scroll-mt-24 border-t border-border bg-background text-foreground"
    >
      {/* Retention Action Framework */}
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 pt-24 pb-20 sm:pt-28 sm:pb-24 space-y-12 sm:space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">
              04 · Retention Priorities
            </div>
            <h2
              ref={headingRef}
              className="font-display text-[clamp(2.2rem,4.3vw,3.9rem)] font-semibold tracking-[-0.04em] leading-[1.03] text-balance"
            >
              Know which buyers to protect, win back, or{' '}
              <span className="whitespace-nowrap">
                deprioritize
                <DisplayPeriod />
              </span>
            </h2>
          </div>

          <div className="lg:col-span-5 flex lg:justify-end">
            <Link
              to={targetHref}
              onPointerEnter={handlePrefetch}
              onFocus={handlePrefetch}
              className="group inline-flex h-11 items-center gap-2.5 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.97] outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>{user ? 'Open Workspace' : 'Start with Vyora'}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        <div ref={tiersRef} className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {DECISION_TIERS.map((tier, idx) => (
            <div
              key={tier.id}
              className="group relative overflow-hidden flex flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 sm:p-7 transition-[transform,border-color,background-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:-translate-y-0.5 hover-fine:hover:border-border-strong hover-fine:hover:bg-surface-elevated"
            >
              <span
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 bg-accent transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:scale-x-100"
              />

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/80">
                  <span className="font-mono text-xs text-accent">{tier.cadence}</span>
                  <span className="font-mono text-xs text-foreground-subtle tabular-nums">
                    0{idx + 1}
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold tracking-tight text-foreground">
                  {tier.title}
                </h3>
                <p className="text-xs sm:text-sm leading-relaxed text-foreground-muted text-pretty">
                  {tier.summary}
                </p>
              </div>

              <div className="font-mono text-[11px] text-foreground-subtle border-t border-border/70 pt-3">
                {tier.action}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Scroll-Velocity-Responsive Architectural Telemetry Ribbon */}
      <div
        aria-hidden="true"
        className="overflow-hidden border-t border-border/70 bg-surface/40 py-4 select-none"
      >
        <div
          ref={tickerTrackRef}
          className="flex w-max items-center whitespace-nowrap will-change-transform"
        >
          {[0, 1].map((dupIdx) => (
            <div key={dupIdx} className="flex items-center">
              {TICKER_ITEMS.map((item) => (
                <span
                  key={`${dupIdx}-${item}`}
                  className="inline-flex items-center gap-6 px-4 font-mono text-[11px] uppercase tracking-[0.18em] text-foreground-subtle"
                >
                  <span>{item}</span>
                  <span className="h-1 w-1 rounded-full bg-accent/60" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Focused FAQ Accordion */}
      <div className="border-t border-border bg-surface/60 py-20 sm:py-24">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">
                Common Questions
              </div>
              <h2
                ref={faqHeadingRef}
                className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-semibold tracking-[-0.04em] leading-[1.06] text-balance"
              >
                Clear scope, zero black-box promises.
              </h2>
              <p className="text-sm sm:text-base leading-[1.68] text-foreground-muted text-pretty">
                Direct answers on CSV preparation, return adjustments, and chronological model
                validation.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-border border-t border-b border-border">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqId === item.id
                return (
                  <div key={item.id} className="group">
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${item.id}`}
                      id={`faq-trigger-${item.id}`}
                      className="flex w-full items-center justify-between gap-6 py-5 text-left cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset rounded-sm"
                    >
                      <div className="flex items-baseline gap-4 pr-4">
                        <span className="font-mono text-xs tabular-nums text-foreground-subtle">
                          0{idx + 1}
                        </span>
                        <span
                          className={cn(
                            'font-display text-base sm:text-lg font-medium tracking-tight transition-colors duration-200',
                            isOpen
                              ? 'text-foreground'
                              : 'text-foreground-muted hover-fine:group-hover:text-foreground',
                          )}
                        >
                          {item.question}
                        </span>
                      </div>

                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-[border-color,background-color,color,transform] duration-200 group-active:scale-95',
                          isOpen
                            ? 'border-accent/60 bg-accent-muted text-accent'
                            : 'border-border text-foreground-subtle hover-fine:group-hover:border-border-strong hover-fine:group-hover:text-foreground',
                        )}
                      >
                        <Plus
                          className={cn(
                            'h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                            isOpen && 'rotate-45',
                          )}
                          aria-hidden="true"
                        />
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <m.div
                          id={`faq-panel-${item.id}`}
                          role="region"
                          aria-labelledby={`faq-trigger-${item.id}`}
                          initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                          transition={{
                            duration: reduceMotion ? 0 : DURATION.fast,
                            ease: EASINGS.out,
                          }}
                          className="overflow-hidden"
                        >
                          <div className="pl-9 sm:pl-10 pb-6 pr-6 text-sm leading-[1.7] text-foreground-muted max-w-2xl">
                            {item.answer}
                          </div>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingRetentionSection
