import { useRef } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'

const PRINCIPLES = [
  {
    index: '01',
    title: 'Returns stay negative',
    body: 'Upload any order CSV or TSV (up to 250k rows). Cancellations and refunds subtract from past spend instead of inflating totals, and skipped rows are logged openly.',
  },
  {
    index: '02',
    title: 'No future data leaks',
    body: 'Every signal—recency, repeat count, and net spend—is computed strictly before the cutoff date. Later months stay sealed away to test accuracy fairly.',
  },
  {
    index: '03',
    title: 'Benchmarked against simple rules',
    body: 'Predictions sit right beside straightforward baselines (daily spend rate and last-90-day repeats) in your own currency so you always see whether the model helps.',
  },
  {
    index: '04',
    title: 'Honest 90-day scope',
    body: 'Instead of guessing multi-year profit where product costs are missing, Vyora forecasts the next 90 days of revenue and groups buyers into six clear RFM tiers.',
  },
] as const

/**
 * Chapter 2 — Clean 2×2 Architectural Grid detailing what Vyora actually does
 * (grounded directly in `clv_core/`). Zero gimmicks, calm single-pass reveals.
 */
export function LandingClvValueSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      if (headerRef.current) {
        gsap.fromTo(
          headerRef.current,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: headerRef.current,
              start: 'top 86%',
              once: true,
            },
          },
        )
      }

      if (gridRef.current) {
        gsap.fromTo(
          gridRef.current.children,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: gridRef.current,
              start: 'top 84%',
              once: true,
            },
          },
        )
      }
    },
    { scope: sectionRef },
  )

  return (
    <section
      id="workflow"
      ref={sectionRef}
      aria-label="How Vyora works"
      className="relative z-20 scroll-mt-16 border-t border-border bg-background text-foreground py-24 sm:py-32 lg:py-40"
    >
      <div className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 space-y-16 sm:space-y-20">
        <div ref={headerRef} className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <h2 className="lg:col-span-7 font-display text-[clamp(2.25rem,4.6vw,4.25rem)] tracking-[-0.04em] leading-[1.03] text-balance">
            Built to be checked, not blindly{' '}
            <span className="whitespace-nowrap">
              trusted
              <DisplayPeriod />
            </span>
          </h2>
          <p className="lg:col-span-4 lg:col-start-9 text-base leading-[1.65] text-foreground-muted text-pretty">
            One consistent analytics engine powers every CSV upload, benchmark, and customer group
            inside your workspace.
          </p>
        </div>

        {/* Crisp 2×2 Hairline Architecture */}
        <div
          ref={gridRef}
          className="grid grid-cols-1 md:grid-cols-2 border-t border-b border-border"
        >
          {PRINCIPLES.map((item, idx) => (
            <div
              key={item.index}
              className={[
                'py-10 sm:py-12 space-y-4',
                idx >= 2 ? 'border-t border-border' : '',
                idx === 1 ? 'border-t md:border-t-0 border-border' : '',
                idx % 2 === 0 ? 'md:pr-12' : 'md:pl-12 md:border-l md:border-border',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="text-xs tabular-nums text-foreground-subtle">{item.index}</div>
              <h3 className="font-display text-xl sm:text-2xl tracking-[-0.025em] text-foreground">
                {item.title}
              </h3>
              <p className="max-w-md text-sm sm:text-base leading-[1.65] text-foreground-muted text-pretty">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default LandingClvValueSection
