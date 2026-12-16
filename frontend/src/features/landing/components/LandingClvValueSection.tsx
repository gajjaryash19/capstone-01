import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { EASINGS, DURATION } from '@/styles/motion'
import { cn } from '@/lib/utils'

interface SignalRow {
  id: string
  index: string
  title: string
  contractKey: string
  metricLabel: string
  detail: string
  visualType: 'recency' | 'frequency' | 'monetary' | 'cutoff' | 'baseline'
}

const SIGNAL_ROWS: SignalRow[] = [
  {
    id: 'recency',
    index: '01',
    title: 'Recency Cadence',
    contractKey: 'recencyDays',
    metricLabel: 'Elapsed days to cutoff',
    detail:
      'Measures exact days since each buyer placed a qualifying order before Cutoff T0 to separate active buyers from quiet accounts.',
    visualType: 'recency',
  },
  {
    id: 'frequency',
    index: '02',
    title: 'Repeat Momentum',
    contractKey: 'frequency',
    metricLabel: 'Confirmed order count',
    detail:
      'Captures historical purchase repetition across the observation window rather than rewarding isolated single-basket spikes.',
    visualType: 'frequency',
  },
  {
    id: 'monetary',
    index: '03',
    title: 'Signed Net Spend',
    contractKey: 'monetaryNet',
    metricLabel: 'Orders minus credit notes',
    detail:
      'Aggregates historical revenue in dataset currency net of returns and cancellations so high-return accounts are never overstated.',
    visualType: 'monetary',
  },
  {
    id: 'cutoff',
    index: '04',
    title: 'Temporal Holdout Split',
    contractKey: 'cutoffDate',
    metricLabel: 'Zero future data leakage',
    detail:
      'Trains exclusively on transactions prior to the cutoff timestamp and scores performance strictly on unseen future 90-day windows.',
    visualType: 'cutoff',
  },
  {
    id: 'baseline',
    index: '05',
    title: 'Baseline Audit',
    contractKey: 'MAE / RMSE',
    metricLabel: 'Direct model comparison',
    detail:
      'Evaluates tree-based forecasts directly against Linear RFM, Mean, and Median baselines in the same native currency.',
    visualType: 'baseline',
  },
]

function SignalFloatingVisual({ type }: { type: SignalRow['visualType'] }) {
  if (type === 'recency') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
        <line x1="12" y1="38" x2="208" y2="38" className="stroke-border-strong" strokeWidth="1.5" />
        {[24, 58, 92, 134, 186].map((cx, i) => (
          <circle
            key={cx}
            cx={cx}
            cy="38"
            r={i === 4 ? 5 : 4}
            className={i === 4 ? 'fill-accent' : 'fill-foreground/75'}
          />
        ))}
        <line
          x1="134"
          y1="20"
          x2="186"
          y2="20"
          className="stroke-accent"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
      </svg>
    )
  }

  if (type === 'frequency') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
        {[22, 46, 70, 94, 118, 142, 166, 190].map((x, idx) => (
          <rect
            key={x}
            x={x}
            y={58 - (idx % 3 === 0 ? 34 : 20)}
            width="10"
            height={idx % 3 === 0 ? 34 : 20}
            rx="2"
            className={idx >= 5 ? 'fill-accent' : 'fill-foreground-subtle/50'}
          />
        ))}
      </svg>
    )
  }

  if (type === 'monetary') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
        <line x1="12" y1="48" x2="208" y2="48" className="stroke-border-strong" strokeWidth="1" />
        <rect x="26" y="20" width="22" height="28" rx="2" className="fill-foreground/75" />
        <rect x="66" y="14" width="22" height="34" rx="2" className="fill-foreground/75" />
        <rect x="106" y="48" width="22" height="16" rx="2" className="fill-warning" />
        <rect x="146" y="10" width="22" height="38" rx="2" className="fill-accent" />
      </svg>
    )
  }

  if (type === 'cutoff') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
        <line
          x1="118"
          y1="8"
          x2="118"
          y2="68"
          className="stroke-accent"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <path
          d="M 16 58 C 52 50, 86 38, 118 30"
          fill="none"
          className="stroke-foreground"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 118 30 C 150 22, 178 16, 204 12"
          fill="none"
          className="stroke-accent"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="5 4"
        />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
      <rect x="20" y="18" width="96" height="8" rx="4" className="fill-accent" />
      <rect x="20" y="34" width="132" height="8" rx="4" className="fill-foreground/75" />
      <rect x="20" y="50" width="170" height="8" rx="4" className="fill-foreground-subtle/50" />
    </svg>
  )
}

export function LandingClvValueSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const listWrapRef = useRef<HTMLDivElement>(null)
  const floatCardRef = useRef<HTMLDivElement>(null)
  const [activeIdx, setActiveIdx] = useState<number>(0)
  const [isHoveringList, setIsHoveringList] = useState<boolean>(false)
  const reduceMotion = useReducedMotion()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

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
    },
    { scope: sectionRef },
  )

  useEffect(() => {
    const listWrap = listWrapRef.current
    const floatCard = floatCardRef.current
    if (!listWrap || !floatCard || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(floatCard, 'x', { duration: 0.28, ease: 'power3.out' })
    const yTo = gsap.quickTo(floatCard, 'y', { duration: 0.28, ease: 'power3.out' })
    const rotTo = gsap.quickTo(floatCard, 'rotation', { duration: 0.35, ease: 'power2.out' })

    let prevX = 0

    const onMove = (e: MouseEvent) => {
      const rect = listWrap.getBoundingClientRect()
      const rx = e.clientX - rect.left
      const ry = e.clientY - rect.top
      const vx = Math.max(-14, Math.min(14, e.clientX - prevX))
      prevX = e.clientX

      // Keep floating specimen in the right-hand visual lane so it never occludes active row prose
      const minRightLaneX = Math.max(580, rect.width * 0.56)
      const offsetX = Math.min(rect.width - 284, Math.max(minRightLaneX, rx + 24))
      const offsetY = Math.max(8, Math.min(rect.height - 196, ry - 92))
      xTo(offsetX)
      yTo(offsetY)
      rotTo(vx * 0.22)
    }

    const onEnter = () => setIsHoveringList(true)
    const onLeave = () => {
      setIsHoveringList(false)
      rotTo(0)
    }

    listWrap.addEventListener('mousemove', onMove)
    listWrap.addEventListener('mouseenter', onEnter)
    listWrap.addEventListener('mouseleave', onLeave)
    return () => {
      listWrap.removeEventListener('mousemove', onMove)
      listWrap.removeEventListener('mouseenter', onEnter)
      listWrap.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  const activeRow = SIGNAL_ROWS[activeIdx] ?? SIGNAL_ROWS[0]

  return (
    <section
      id="understand-value"
      ref={sectionRef}
      className="relative z-20 scroll-mt-24 border-t border-border bg-background text-foreground pt-24 pb-24 sm:pt-28 sm:pb-28 lg:pt-32 lg:pb-32"
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-14 sm:space-y-18">
        <div className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2
              ref={headingRef}
              className="font-display text-[clamp(2.35rem,4.6vw,4.35rem)] font-semibold tracking-[-0.04em] leading-[1.01] text-balance"
            >
              Five behavioral signals. One honest forecast.
            </h2>
          </div>

          <p className="lg:col-span-5 text-base leading-[1.68] text-foreground-muted lg:text-right text-pretty">
            Select or hover across any behavioral pillar to inspect how Vyora transforms raw retail
            invoices into verified 90-day forward expectations.
          </p>
        </div>

        {/* Full-Width Interactive Capabilities Rows + Non-Occluding Specimen Preview */}
        <div ref={listWrapRef} className="relative border-t border-b border-border-strong/70">
          {/* Floating Specimen Preview Card (Desktop Right Visual Lane) */}
          <div
            ref={floatCardRef}
            aria-hidden="true"
            className={cn(
              'pointer-events-none hidden lg:block absolute top-0 left-0 z-30 w-[268px] rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl transition-opacity duration-200 will-change-transform',
              isHoveringList ? 'opacity-100' : 'opacity-0',
            )}
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
              <span className="font-mono text-xs text-accent">{activeRow.contractKey}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
            </div>

            <div className="py-3">
              <SignalFloatingVisual type={activeRow.visualType} />
            </div>

            <p className="text-xs leading-relaxed text-foreground-muted">{activeRow.detail}</p>
          </div>

          <div className="divide-y divide-border">
            {SIGNAL_ROWS.map((row, idx) => {
              const isActive = activeIdx === idx

              return (
                <button
                  key={row.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onFocus={() => setActiveIdx(idx)}
                  onClick={() => setActiveIdx(idx)}
                  aria-expanded={isActive}
                  className="group relative w-full text-left py-5 sm:py-6 px-4 sm:px-7 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {isActive && (
                    <motion.span
                      layoutId="clv-signal-row-fill"
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 360, damping: 32 }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 z-0 border-y border-accent/35 bg-surface"
                    />
                  )}

                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-baseline gap-4 sm:gap-7">
                      <span
                        className={cn(
                          'font-mono text-xs tabular-nums transition-colors',
                          isActive ? 'text-accent' : 'text-foreground-subtle',
                        )}
                      >
                        {row.index}
                      </span>
                      <span className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-[-0.03em] text-foreground transition-colors">
                        {row.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 pl-8 sm:pl-0">
                      <span
                        className={cn(
                          'font-mono text-xs transition-colors',
                          isActive ? 'text-accent' : 'text-foreground-muted',
                        )}
                      >
                        {row.metricLabel}
                      </span>
                    </div>
                  </div>

                  {/* Accessible inline formula description (+ compact visual below lg) */}
                  <AnimatePresence initial={false}>
                    {isActive && (
                      <motion.div
                        initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{
                          duration: reduceMotion ? 0 : DURATION.fast,
                          ease: EASINGS.out,
                        }}
                        className="relative z-10 overflow-hidden"
                      >
                        <div className="mt-2.5 pl-8 sm:pl-11 max-w-xl space-y-3">
                          <p className="text-xs sm:text-sm leading-relaxed text-foreground-muted">
                            {row.detail}
                          </p>
                          <div className="lg:hidden rounded-xl border border-border bg-surface-elevated/60 p-3">
                            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border/70">
                              <span className="font-mono text-[11px] text-accent">
                                {row.contractKey}
                              </span>
                            </div>
                            <SignalFloatingVisual type={row.visualType} />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingClvValueSection
