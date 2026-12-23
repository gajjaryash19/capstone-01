import { useState, useRef } from 'react'
import { Plus } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { cn } from '@/lib/utils'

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
      'No. Negative return rows stay negative so net historical revenue reflects what customers actually kept—never inflated gross totals.',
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
 * Chapter 4 — Calm, practical FAQ answering the exact questions a retail analyst
 * asks right before signing up (zero filler ticker ribbon or vague buzzwords).
 */
export function LandingRetentionSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[0].id)

  useGsapAnimation(
    () => {
      if (!sectionRef.current || !innerRef.current || prefersReducedMotion()) return

      gsap.fromTo(
        innerRef.current,
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: innerRef.current,
            start: 'top 86%',
            once: true,
          },
        },
      )
    },
    { scope: sectionRef },
  )

  return (
    <section
      id="retention"
      ref={sectionRef}
      aria-label="Frequently asked questions"
      className="relative z-40 scroll-mt-16 border-t border-border bg-background text-foreground py-24 sm:py-32 lg:py-40"
    >
      <div
        ref={innerRef}
        className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start"
      >
        <div className="lg:col-span-4 space-y-4">
          <h2 className="font-display text-[clamp(2.25rem,4.6vw,4.25rem)] tracking-[-0.04em] leading-[1.03] text-balance">
            Before you upload.
          </h2>
          <p className="text-base leading-[1.65] text-foreground-muted text-pretty">
            Direct answers on file limits, return handling, evaluation, and data privacy.
          </p>
        </div>

        <div className="vyora-below-fold lg:col-span-8 divide-y divide-border border-t border-b border-border">
          {FAQ_ITEMS.map((item) => {
            const isOpen = openFaqId === item.id
            return (
              <div key={item.id} className="group">
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${item.id}`}
                  id={`faq-trigger-${item.id}`}
                  className="flex w-full items-center justify-between gap-6 py-6 text-left cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset rounded-sm"
                >
                  <span
                    className={cn(
                      'font-display text-lg sm:text-xl tracking-tight transition-colors duration-200',
                      isOpen
                        ? 'text-foreground'
                        : 'text-foreground-muted hover-fine:group-hover:text-foreground',
                    )}
                  >
                    {item.question}
                  </span>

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
                        'h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                        isOpen && 'rotate-45',
                      )}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                <div
                  id={`faq-panel-${item.id}`}
                  role="region"
                  aria-labelledby={`faq-trigger-${item.id}`}
                  aria-hidden={!isOpen}
                  className="vyora-collapse"
                  data-open={isOpen ? 'true' : 'false'}
                  inert={!isOpen || undefined}
                >
                  <div className="vyora-collapse-inner">
                    <div className="pb-7 pr-8 text-base leading-[1.65] text-foreground-muted max-w-2xl">
                      {item.answer}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default LandingRetentionSection
