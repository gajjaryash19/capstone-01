import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, m, useReducedMotion } from 'motion/react'
import { ArrowRight, Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'
import { DepthBand } from './DepthBand'

interface FaqItem {
  id: string
  question: string
  answer: string
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'csv-format',
    question: 'What files can I upload?',
    answer:
      'Any retail CSV or TSV up to 20 MB (250,000 rows) containing a customer ID, order date, and transaction amount. You preview your column mapping first, and mapping presets are remembered for future runs.',
  },
  {
    id: 'horizon-scope',
    question: 'Why forecast 90 days instead of lifetime value?',
    answer:
      'Multi-year lifetime value assumes how long customers stay and requires product margin costs most order exports do not include. A 90-day revenue forecast can actually be checked against real orders.',
  },
  {
    id: 'returns',
    question: 'Are refunds and cancellations removed?',
    answer:
      'No. Negative return rows stay negative so net historical revenue reflects what customers actually kept — never inflated gross totals.',
  },
  {
    id: 'accuracy',
    question: 'How do I know if the model beats a simple guess?',
    answer:
      'Every run with enough history evaluates on unseen later months and displays MAE, RMSE, and bias right next to simple daily spend and last-90-day baselines.',
  },
  {
    id: 'privacy',
    question: 'Is my uploaded store data kept separate?',
    answer:
      'Yes. Each account is isolated in PostgreSQL with Row-Level Security across all tables, authenticated via Supabase Auth, and you can delete datasets or your entire workspace anytime.',
  },
]

/**
 * Chapter 4 — Precision Editorial FAQ Ledger.
 * Sticky index rail paired with fluid Motion v14 hairline accordions.
 */
export function LandingRetentionSection() {
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id)
  const shouldReduceMotion = Boolean(useReducedMotion())
  const { user } = useAuth()

  const activeIdx = FAQ_ITEMS.findIndex((item) => item.id === openFaqId)
  const displayIndex = activeIdx >= 0 ? `0${activeIdx + 1}` : '—'

  return (
    <DepthBand
      id="retention"
      ariaLabel="Frequently asked questions"
      zClass="z-40"
      surfaceClass="bg-background"
      recedeOnExit={false}
    >
      <div className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        {/* Sticky Editorial Rail */}
        <div className="lg:col-span-4 lg:sticky lg:top-28 space-y-8">
          <div className="space-y-5">
            <h2 className="font-display text-[clamp(2.25rem,4.4vw,4rem)] tracking-[-0.042em] leading-[1.02] text-balance">
              Before you{' '}
              <span className="whitespace-nowrap">
                upload
                <DisplayPeriod />
              </span>
            </h2>
            <p className="text-base leading-[1.65] text-foreground-muted text-pretty">
              Direct answers on file limits, return handling, baseline checks, and workspace
              isolation.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-5 text-xs">
            <span className="text-foreground-subtle">Open item</span>
            <span className="font-mono tabular-nums text-foreground">
              <AnimatePresence mode="wait" initial={false}>
                <m.span
                  key={displayIndex}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.16, ease: EASINGS.out }}
                  className="inline-block"
                >
                  {displayIndex}
                </m.span>
              </AnimatePresence>
              <span className="text-foreground-subtle"> / 0{FAQ_ITEMS.length}</span>
            </span>
          </div>

          <Link
            to={user ? '/app/upload?sample=1' : '/login'}
            onPointerEnter={() => prefetchRoute(user ? 'upload' : 'login')}
            className="group inline-flex h-11 items-center gap-2 text-sm font-medium text-foreground transition-colors hover-fine:hover:text-accent outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
          >
            <span>{user ? 'Load sample CSV' : 'Open workspace'}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>

        {/* Hairline Motion Accordion */}
        <div className="lg:col-span-7 lg:col-start-6 divide-y divide-border border-t border-b border-border">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqId === item.id
            return (
              <div key={item.id} className="group relative">
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${item.id}`}
                  id={`faq-trigger-${item.id}`}
                  className="flex w-full items-center justify-between gap-6 py-7 text-left cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset rounded-sm"
                >
                  <div className="flex items-baseline gap-5 sm:gap-7 min-w-0">
                    <span
                      className={cn(
                        'font-mono text-xs tabular-nums shrink-0 transition-colors duration-200',
                        isOpen ? 'text-accent' : 'text-foreground-subtle',
                      )}
                    >
                      0{idx + 1}
                    </span>
                    <span
                      className={cn(
                        'font-display text-xl sm:text-2xl tracking-[-0.025em] leading-[1.2] transition-colors duration-200',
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
                      'flex h-7 w-7 shrink-0 items-center justify-center transition-colors duration-200',
                      isOpen
                        ? 'text-accent'
                        : 'text-foreground-subtle hover-fine:group-hover:text-foreground',
                    )}
                  >
                    <Plus
                      className={cn(
                        'h-4 w-4 transition-transform duration-240 ease-[cubic-bezier(0.23,1,0.32,1)]',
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
                      initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.28, ease: EASINGS.out }}
                      className="overflow-hidden"
                    >
                      <div className="pb-8 pl-9 sm:pl-12 pr-6 text-base leading-[1.65] text-foreground-muted max-w-2xl">
                        {item.answer}
                      </div>
                    </m.div>
                  )}
                </AnimatePresence>

                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]',
                    isOpen
                      ? 'scale-x-100 bg-accent'
                      : 'scale-x-0 bg-foreground/45 hover-fine:group-hover:scale-x-100',
                  )}
                />
              </div>
            )
          })}
        </div>
      </div>
    </DepthBand>
  )
}

export default LandingRetentionSection
