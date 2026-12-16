import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Plus } from 'lucide-react'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { EASINGS, DURATION } from '@/styles/motion'
import { cn } from '@/lib/utils'

interface CohortCard {
  id: string
  title: string
  signal: string
  summary: string
  beats: number[]
}

const COHORT_CARDS: CohortCard[] = [
  {
    id: 'consistent',
    title: 'Consistent cadence',
    signal: 'Active repeat rhythm',
    summary: 'Short intervals between orders sustain reliable forward contribution.',
    beats: [12, 28, 44, 60, 76, 92],
  },
  {
    id: 'widening',
    title: 'Widening intervals',
    signal: 'Early engagement drift',
    summary: 'Rising elapsed days past historical norms warn before silent churn.',
    beats: [12, 24, 42, 74],
  },
  {
    id: 'silent',
    title: 'Silent horizon',
    signal: 'Extended inactivity',
    summary: 'Zero recent orders beyond personal cadence flag accounts for retention review.',
    beats: [12, 24],
  },
]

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
      'Upload any retail transaction CSV or TSV containing a customer identifier, order date, and transaction amount. Vyora validates column mappings, preserves negative returns, and surfaces exact cleaning counts before training.',
  },
  {
    id: 'horizon-scope',
    question: 'Is this full lifetime value or a 90-day forecast?',
    answer:
      'Vyora intentionally forecasts conditional 90-day future signed net revenue. It does not claim speculative multi-year lifetime profit when historical margins and acquisition costs are unavailable.',
  },
  {
    id: 'validation',
    question: 'How do you evaluate whether predictions are trustworthy?',
    answer:
      'Every model is tested chronologically on unseen future holdout windows beyond Cutoff T0 and compared directly in MAE and RMSE against Linear RFM, Mean, and Median baselines.',
  },
  {
    id: 'returns',
    question: 'How are cancellations and product returns handled?',
    answer:
      'Negative credit rows are preserved as signed net spend rather than discarded, preventing high-return buyers from being ranked artificially above genuinely profitable repeat accounts.',
  },
  {
    id: 'risk-labels',
    question: 'Why do churnRisk or pActive columns sometimes display “—”?',
    answer:
      'Explicit risk labels render only when supplied by the pipeline scoring run. If optional survival probabilities are absent for an account, Vyora displays measured recency and frequency instead of fabricating numbers.',
  },
  {
    id: 'simulation-empty',
    question: 'What appears if simulation scenarios are not configured?',
    answer:
      'When optional scenario fixtures are not enabled on a live server, Vyora renders a clear empty state rather than presenting synthetic or mock projections.',
  },
]

export function LandingRetentionSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const accentHeadingRef = useRef<HTMLHeadingElement>(null)
  const faqHeadingRef = useRef<HTMLHeadingElement>(null)
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id)
  const reduceMotion = useReducedMotion()
  const { user } = useAuth()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      if (accentHeadingRef.current) {
        revealClipHeading(accentHeadingRef.current, {
          duration: 0.72,
          scrollTrigger: {
            trigger: accentHeadingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      if (faqHeadingRef.current) {
        revealClipHeading(faqHeadingRef.current, {
          duration: 0.72,
          scrollTrigger: {
            trigger: faqHeadingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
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
    <section id="retention-risk" ref={sectionRef} className="relative z-50 scroll-mt-24">
      {/* Part A: Cohort Rhythm Architecture */}
      <div className="relative border-t border-border bg-background text-foreground pt-24 pb-28 sm:pt-28 sm:pb-32 lg:pt-32 lg:pb-36 overflow-hidden">
        <div className="relative z-10 mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6 space-y-6 sm:space-y-8">
            <h2
              ref={accentHeadingRef}
              className="font-display text-[clamp(2.35rem,4.6vw,4.35rem)] font-semibold tracking-[-0.04em] leading-[1.01] text-balance"
            >
              Built for teams keeping repeat buyers active.
            </h2>

            <p className="max-w-lg text-base sm:text-lg leading-[1.65] text-foreground-muted text-pretty">
              Read purchase intervals in real time instead of waiting for quarterly spreadsheets.
              Requires customer IDs on order rows—missing scores are never guessed.
            </p>

            <div>
              <Link
                to={targetHref}
                viewTransition
                onPointerEnter={handlePrefetch}
                onFocus={handlePrefetch}
                className="group inline-flex h-12 items-center gap-3 rounded-full bg-foreground pl-6 pr-2.5 text-sm font-medium text-background transition-colors duration-200 hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{user ? 'Open Workspace' : 'Start Exploring'}</span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform duration-200 hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:bg-background hover-fine:group-hover:text-foreground"
                >
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </div>

          {/* Crisp Aligned Cohort Signal Cards */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
            {COHORT_CARDS.map((card, i) => (
              <div
                key={card.id}
                className={cn(
                  'rounded-2xl border border-border bg-surface text-foreground p-6 transition-colors duration-200 flex flex-col justify-between gap-6 hover-fine:hover:border-accent/40',
                  i === 2 && 'sm:col-span-2',
                )}
              >
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div className="font-mono text-xs text-accent">{card.signal}</div>
                    <h3 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                      {card.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-foreground-muted">
                    {card.summary}
                  </p>
                </div>

                {/* Cadence Pulse Track */}
                <div className="relative h-5 flex items-center" aria-hidden="true">
                  <div className="h-px w-full bg-border-strong/70" />
                  {card.beats.map((pct) => (
                    <span
                      key={pct}
                      style={{ left: `${pct}%` }}
                      className="absolute h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-accent"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Part B: Sticky FAQ Disclosure Panel ("Questions, answered.") */}
      <div className="relative border-t border-border bg-surface text-foreground pt-24 pb-24 sm:pt-28 sm:pb-28 lg:pt-32 lg:pb-32">
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <h2
              ref={faqHeadingRef}
              className="font-display text-[clamp(2.35rem,4.4vw,4rem)] font-semibold tracking-[-0.04em] leading-[1.02] text-balance"
            >
              Questions, answered.
            </h2>

            <p className="max-w-sm text-sm sm:text-base leading-[1.68] text-foreground-muted text-pretty">
              Plain explanations of forecast boundaries, return handling, and validation metrics
              before you upload a transaction file.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-border border-t border-b border-border">
            {FAQ_ITEMS.map((item) => {
              const isOpen = openFaqId === item.id
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${item.id}`}
                    onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    className="group flex w-full items-center justify-between gap-4 py-6 text-left cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="font-display text-lg sm:text-xl font-medium tracking-tight text-foreground">
                      {item.question}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-[color,background-color,border-color,transform] duration-200',
                        isOpen
                          ? 'bg-accent text-accent-foreground border-transparent rotate-45'
                          : 'border-border-strong text-foreground hover-fine:group-hover:border-accent',
                      )}
                    >
                      <Plus className="h-4 w-4" />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-panel-${item.id}`}
                        initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{
                          duration: reduceMotion ? 0 : DURATION.normal,
                          ease: EASINGS.drawer,
                        }}
                        className="overflow-hidden"
                      >
                        <p className="pb-6 pr-12 text-sm sm:text-base leading-[1.68] text-foreground-muted text-pretty">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingRetentionSection
