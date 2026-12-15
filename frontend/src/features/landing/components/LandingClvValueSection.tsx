import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useTheme } from '@/hooks/useTheme'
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

function SignalFloatingVisual({
  type,
  isLight,
}: {
  type: SignalRow['visualType']
  isLight: boolean
}) {
  const railStroke = isLight ? 'stroke-[#dfe3ec]' : 'stroke-white/20'
  const barMuted = isLight ? 'fill-[#9aa2b1]' : 'fill-white/45'
  const barStrong = isLight ? 'fill-[#111318]/80' : 'fill-white/80'
  const accentFill = isLight ? 'fill-[#4460d6]' : 'fill-[#a4b7ff]'
  const accentStroke = isLight ? 'stroke-[#4460d6]' : 'stroke-[#a4b7ff]'
  const primaryStroke = isLight ? 'stroke-[#111318]' : 'stroke-white'

  if (type === 'recency') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
        <line x1="12" y1="38" x2="208" y2="38" className={railStroke} strokeWidth="1.5" />
        {[24, 58, 92, 134, 186].map((cx, i) => (
          <circle
            key={cx}
            cx={cx}
            cy="38"
            r={i === 4 ? 5 : 4}
            className={i === 4 ? accentFill : barStrong}
          />
        ))}
        <line
          x1="134"
          y1="20"
          x2="186"
          y2="20"
          className={accentStroke}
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
            className={idx >= 5 ? accentFill : barMuted}
          />
        ))}
      </svg>
    )
  }

  if (type === 'monetary') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
        <line x1="12" y1="48" x2="208" y2="48" className={railStroke} strokeWidth="1" />
        <rect x="26" y="20" width="22" height="28" rx="2" className={barStrong} />
        <rect x="66" y="14" width="22" height="34" rx="2" className={barStrong} />
        <rect x="106" y="48" width="22" height="16" rx="2" className="fill-amber-500" />
        <rect x="146" y="10" width="22" height="38" rx="2" className={accentFill} />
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
          className={accentStroke}
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <path
          d="M 16 58 C 52 50, 86 38, 118 30"
          fill="none"
          className={primaryStroke}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M 118 30 C 150 22, 178 16, 204 12"
          fill="none"
          className={accentStroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="5 4"
        />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 220 76" className="w-full h-16" aria-hidden="true">
      <rect x="20" y="18" width="96" height="8" rx="4" className={accentFill} />
      <rect x="20" y="34" width="132" height="8" rx="4" className={barStrong} />
      <rect x="20" y="50" width="170" height="8" rx="4" className={barMuted} />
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
  const { resolvedTheme } = useTheme()
  const isLightMode = resolvedTheme === 'light'

  // Tonal progression matching active theme quietly (#eef0f5 in Light Mode, #14171b in Dark Mode)
  const isLightPanel = isLightMode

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

      const offsetX = Math.min(rect.width - 290, Math.max(240, rx + 28))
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
      className={cn(
        'relative z-20 scroll-mt-24 border-t pt-24 pb-24 sm:pt-28 sm:pb-28 lg:pt-32 lg:pb-32',
        isLightPanel
          ? 'border-[#dfe3ec] bg-[#f6f7f9] text-[#111318]'
          : 'border-[#222634] bg-[#090a0f] text-[#f4f5f6]',
      )}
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

          <p
            className={cn(
              'lg:col-span-5 text-base leading-[1.68] lg:text-right text-pretty',
              isLightPanel ? 'text-[#505866]' : 'text-[#9aa1ac]',
            )}
          >
            Select or hover across any behavioral pillar to inspect how Vyora transforms raw retail
            invoices into verified 90-day forward expectations.
          </p>
        </div>

        {/* Full-Width Interactive Capabilities Rows w/ Calm Surgical Accent Wash + Cursor Specimen */}
        <div
          ref={listWrapRef}
          className={cn(
            'relative border-t border-b',
            isLightPanel ? 'border-[#d2d7e3]' : 'border-white/12',
          )}
        >
          {/* Floating Specimen Preview Card (Desktop) */}
          <div
            ref={floatCardRef}
            aria-hidden="true"
            className={cn(
              'pointer-events-none hidden lg:block absolute top-0 left-0 z-30 w-[268px] rounded-2xl p-5 shadow-2xl transition-opacity duration-200 will-change-transform border',
              isHoveringList ? 'opacity-100' : 'opacity-0',
              isLightPanel
                ? 'bg-[#ffffff] text-[#111318] border-[#dfe3ec]'
                : 'bg-[#0f1218] text-[#f4f5f6] border-[#222634]',
            )}
          >
            <div
              className={cn(
                'flex items-center justify-between gap-2 pb-3 border-b',
                isLightPanel ? 'border-[#dfe3ec]' : 'border-white/10',
              )}
            >
              <span
                className={cn(
                  'font-mono text-xs',
                  isLightPanel ? 'text-[#4460d6]' : 'text-[#a4b7ff]',
                )}
              >
                {activeRow.contractKey}
              </span>
              <ArrowUpRight
                className={cn('h-3.5 w-3.5', isLightPanel ? 'text-[#505866]' : 'text-white/70')}
              />
            </div>

            <div className="py-3">
              <SignalFloatingVisual type={activeRow.visualType} isLight={isLightPanel} />
            </div>

            <p
              className={cn(
                'text-xs leading-relaxed',
                isLightPanel ? 'text-[#505866]' : 'text-[#b6bcc8]',
              )}
            >
              {activeRow.detail}
            </p>
          </div>

          <div className={cn('divide-y', isLightPanel ? 'divide-[#d8dde8]' : 'divide-white/10')}>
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
                      className={cn(
                        'absolute inset-0 z-0 border-y',
                        isLightPanel
                          ? 'bg-[#ffffff] border-[#4460d6]/30'
                          : 'bg-[#0f1218] border-[#a4b7ff]/35',
                      )}
                    />
                  )}

                  <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-baseline gap-4 sm:gap-7">
                      <span
                        className={cn(
                          'font-mono text-xs tabular-nums transition-colors',
                          isActive
                            ? isLightPanel
                              ? 'text-[#4460d6]'
                              : 'text-[#a4b7ff]'
                            : isLightPanel
                              ? 'text-[#5c6472]'
                              : 'text-[#8d94a0]',
                        )}
                      >
                        {row.index}
                      </span>
                      <span
                        className={cn(
                          'font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-[-0.03em] transition-colors',
                          isLightPanel ? 'text-[#111318]' : 'text-[#f4f5f6]',
                        )}
                      >
                        {row.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 pl-8 sm:pl-0">
                      <span
                        className={cn(
                          'font-mono text-xs transition-colors',
                          isActive
                            ? isLightPanel
                              ? 'text-[#4460d6]'
                              : 'text-[#a4b7ff]'
                            : isLightPanel
                              ? 'text-[#505866]'
                              : 'text-[#9aa1ac]',
                        )}
                      >
                        {row.metricLabel}
                      </span>
                    </div>
                  </div>

                  {/* Accessible inline formula description */}
                  <AnimatePresence initial={false}>
                    {isActive && (
                      <motion.div
                        initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="relative z-10 overflow-hidden"
                      >
                        <p
                          className={cn(
                            'mt-2.5 pl-8 sm:pl-11 text-xs sm:text-sm leading-relaxed max-w-2xl',
                            isLightPanel ? 'text-[#414957]' : 'text-[#b8bec9]',
                          )}
                        >
                          {row.detail}
                        </p>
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
