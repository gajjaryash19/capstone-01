import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Plus } from 'lucide-react'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/hooks/useTheme'
import { prefetchRoute } from '@/lib/router/prefetch'
import { cn } from '@/lib/utils'

interface CohortCard {
  id: string
  title: string
  signal: string
  summary: string
  beats: number[]
  tiltClass: string
  elevatedVariant?: boolean
}

const COHORT_CARDS: CohortCard[] = [
  {
    id: 'consistent',
    title: 'Consistent cadence',
    signal: 'Active repeat rhythm',
    summary: 'Short intervals between orders sustain reliable forward contribution.',
    beats: [12, 28, 44, 60, 76, 92],
    tiltClass: 'md:-rotate-1',
  },
  {
    id: 'widening',
    title: 'Widening intervals',
    signal: 'Early engagement drift',
    summary: 'Rising elapsed days past historical norms warn before silent churn.',
    beats: [12, 24, 42, 74],
    tiltClass: 'md:rotate-1 md:translate-y-3',
    elevatedVariant: true,
  },
  {
    id: 'silent',
    title: 'Silent horizon',
    signal: 'Extended inactivity',
    summary: 'Zero recent orders beyond personal cadence flag accounts for retention review.',
    beats: [12, 24],
    tiltClass: 'md:-rotate-[0.5deg]',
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
    question: 'Why do churnRisk or pActive columns sometimes display "—"?',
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
  const { resolvedTheme } = useTheme()
  const isLightMode = resolvedTheme === 'light'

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
      {/* Part A: Cohort Rhythm Architecture (Minimal 2-surface canvas alternating seamlessly) */}
      <div
        className={cn(
          'relative border-t pt-24 pb-28 sm:pt-28 sm:pb-32 lg:pt-32 lg:pb-36 overflow-hidden',
          isLightMode
            ? 'border-[#dfe3ec] bg-[#f6f7f9] text-[#111318]'
            : 'border-[#222634] bg-[#090a0f] text-[#f4f5f6]',
        )}
      >
        <div className="relative z-10 mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6 space-y-6 sm:space-y-8">
            <h2
              ref={accentHeadingRef}
              className="font-display text-[clamp(2.35rem,4.6vw,4.35rem)] font-semibold tracking-[-0.04em] leading-[1.01] text-balance"
            >
              Built for teams keeping repeat buyers active.
            </h2>

            <p
              className={cn(
                'max-w-lg text-base sm:text-lg leading-[1.65] text-pretty',
                isLightMode ? 'text-[#434c5e]' : 'text-[#a3abbc]',
              )}
            >
              Read purchase intervals in real time instead of waiting for quarterly spreadsheets.
              Requires customer IDs on order rows—missing scores are never guessed.
            </p>

            <div>
              <Link
                to={targetHref}
                viewTransition
                onPointerEnter={handlePrefetch}
                onFocus={handlePrefetch}
                className={cn(
                  'group inline-flex h-12 items-center gap-3 rounded-full pl-6 pr-2.5 text-sm font-medium transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  isLightMode
                    ? 'bg-[#111318] text-white hover:bg-[#4460d6]'
                    : 'bg-[#f4f5f6] text-[#090a0f] hover:bg-[#a4b7ff]',
                )}
              >
                <span>{user ? 'Open Workspace' : 'Start Exploring'}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5',
                    isLightMode
                      ? 'bg-[#4460d6] text-white group-hover:bg-white group-hover:text-[#111318]'
                      : 'bg-[#a4b7ff] text-[#090a0f] group-hover:bg-[#090a0f] group-hover:text-white',
                  )}
                >
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </div>

          {/* Harmonious Fanned Cohort Signal Cards */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5 items-stretch">
            {COHORT_CARDS.map((card, i) => (
              <div
                key={card.id}
                className={cn(
                  'rounded-2xl border p-6 transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] hover:rotate-0 hover:-translate-y-1 flex flex-col justify-between gap-6',
                  card.tiltClass,
                  i === 2 && 'sm:col-span-2',
                  isLightMode
                    ? 'bg-[#ffffff] border-[#dfe3ec] text-[#111318]'
                    : 'bg-[#0f1218] border-[#222634] text-[#f4f5f6]',
                )}
              >
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div
                      className={cn(
                        'font-mono text-xs',
                        isLightMode ? 'text-[#4460d6]' : 'text-[#a4b7ff]',
                      )}
                    >
                      {card.signal}
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-semibold tracking-tight">
                      {card.title}
                    </h3>
                  </div>
                  <p
                    className={cn(
                      'text-xs sm:text-sm leading-relaxed',
                      isLightMode ? 'text-[#505866]' : 'text-[#9aa1b0]',
                    )}
                  >
                    {card.summary}
                  </p>
                </div>

                {/* Cadence Pulse Track */}
                <div className="relative h-5 flex items-center" aria-hidden="true">
                  <div
                    className={cn('h-px w-full', isLightMode ? 'bg-[#dfe3ec]' : 'bg-white/12')}
                  />
                  {card.beats.map((pct) => (
                    <span
                      key={pct}
                      style={{ left: `${pct}%` }}
                      className={cn(
                        'absolute h-2.5 w-2.5 -translate-x-1/2 rounded-full',
                        isLightMode ? 'bg-[#4460d6]' : 'bg-[#a4b7ff]',
                      )}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Part B: Sticky FAQ Disclosure Panel ("Questions, answered.") */}
      <div
        className={cn(
          'relative border-t pt-24 pb-24 sm:pt-28 sm:pb-28 lg:pt-32 lg:pb-32',
          isLightMode
            ? 'border-[#dfe3ec] bg-[#ffffff] text-[#111318]'
            : 'border-[#222634] bg-[#0f1218] text-[#f4f5f6]',
        )}
      >
        <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <h2
              ref={faqHeadingRef}
              className="font-display text-[clamp(2.35rem,4.4vw,4rem)] font-semibold tracking-[-0.04em] leading-[1.02] text-balance"
            >
              Questions, answered.
            </h2>

            <p
              className={cn(
                'max-w-sm text-sm sm:text-base leading-[1.68] text-pretty',
                isLightMode ? 'text-[#505866]' : 'text-[#9aa1b0]',
              )}
            >
              Plain explanations of forecast boundaries, return handling, and validation metrics
              before you upload a transaction file.
            </p>
          </div>

          <div
            className={cn(
              'lg:col-span-7 divide-y border-t border-b',
              isLightMode
                ? 'divide-[#dfe3ec] border-[#dfe3ec]'
                : 'divide-[#222634] border-[#222634]',
            )}
          >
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
                    <span className="font-display text-lg sm:text-xl font-medium tracking-tight">
                      {item.question}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-200',
                        isOpen
                          ? isLightMode
                            ? 'bg-[#4460d6] text-white border-transparent rotate-45'
                            : 'bg-[#a4b7ff] text-[#090a0f] border-transparent rotate-45'
                          : isLightMode
                            ? 'border-[#c5ccd9] text-[#111318] group-hover:border-[#4460d6]'
                            : 'border-[#32384b] text-[#f4f5f6] group-hover:border-[#a4b7ff]',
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
                        transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p
                          className={cn(
                            'pb-6 pr-12 text-sm sm:text-base leading-[1.68] text-pretty',
                            isLightMode ? 'text-[#505866]' : 'text-[#9aa1b0]',
                          )}
                        >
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
