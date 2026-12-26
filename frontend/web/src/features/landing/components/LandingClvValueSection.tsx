import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m, useInView, useReducedMotion, useScroll } from 'motion/react'
import { EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'
import { DepthBand } from './DepthBand'

interface PrincipleItem {
  id: string
  index: string
  title: string
  shortLabel: string
  body: string
  spec: string
}

const PRINCIPLES: PrincipleItem[] = [
  {
    id: 'returns',
    index: '01',
    title: 'Returns stay negative',
    shortLabel: 'Signed ledger',
    body: 'Upload any retail CSV or TSV up to 20 MB (250,000 rows). Refunds and cancellations subtract directly from past spend instead of inflating totals, and dropped rows are logged openly.',
    spec: '+£142.00 − £28.50 = £113.50 net',
  },
  {
    id: 'cutoff',
    index: '02',
    title: 'No future data leaks',
    shortLabel: 'Cutoff wall',
    body: 'Every signal — recency, repeat count, and net spend — is computed strictly before the cutoff date. Later months remain sealed until evaluation checks accuracy.',
    spec: 'features(t ≤ cutoff) → target(t + 90d)',
  },
  {
    id: 'benchmarks',
    index: '03',
    title: 'Benchmarked against simple rules',
    shortLabel: 'Error ruler',
    body: 'Trained forecasts sit beside straightforward baselines — daily spend rate and last-90-day repeats — in your own currency so you always see whether complexity earns its keep.',
    spec: 'MAE · RMSE · Bias vs naive rules',
  },
  {
    id: 'scope',
    index: '04',
    title: 'Honest 90-day scope',
    shortLabel: 'Horizon arc',
    body: 'Instead of projecting multi-year profit where product costs are absent, Vyora forecasts the next 90 days of revenue and groups buyers into six readable RFM cohorts.',
    spec: '90-day window · 6 RFM cohorts',
  },
]

function PrincipleSchematic({ activeId, reduced }: { activeId: string; reduced: boolean }) {
  const ease = EASINGS.out

  if (activeId === 'returns') {
    const entries = [
      { label: 'Order 01', amount: '+£142', ratio: 0.88, negative: false },
      { label: 'Refund', amount: '−£28.50', ratio: 0.28, negative: true },
      { label: 'Order 02', amount: '+£96', ratio: 0.62, negative: false },
      { label: 'Net total', amount: '£209.50', ratio: 0.78, negative: false, accent: true },
    ]
    return (
      <div className="space-y-6 py-4">
        <div className="flex items-center justify-between text-xs text-foreground-subtle border-b border-border pb-3">
          <span>Signed transaction stream</span>
          <span className="font-mono">GBP</span>
        </div>
        <div className="space-y-4">
          {entries.map((row, idx) => (
            <div key={row.label} className="grid grid-cols-12 items-center gap-3">
              <span className="col-span-3 text-xs text-foreground-muted">{row.label}</span>
              <div className="col-span-6 relative h-5 flex items-center">
                <div className="absolute left-1/4 inset-y-0 w-px bg-border-strong" />
                <m.div
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: reduced ? 0 : 0.45, delay: idx * 0.06, ease }}
                  style={{
                    width: `${row.ratio * 65}%`,
                    left: row.negative ? `${25 - row.ratio * 65}%` : '25%',
                    transformOrigin: row.negative ? 'right center' : 'left center',
                  }}
                  className={cn(
                    'absolute h-2 will-change-transform',
                    row.negative ? 'bg-warning' : row.accent ? 'bg-accent' : 'bg-foreground',
                  )}
                />
              </div>
              <span
                className={cn(
                  'col-span-3 text-right font-mono text-xs tabular-nums',
                  row.negative
                    ? 'text-warning'
                    : row.accent
                      ? 'text-accent'
                      : 'text-foreground-muted',
                )}
              >
                {row.amount}
              </span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (activeId === 'cutoff') {
    const pastPoints = [
      { cx: 28, cy: 52, r: 3.5 },
      { cx: 56, cy: 88, r: 4.5 },
      { cx: 88, cy: 40, r: 3 },
      { cx: 112, cy: 108, r: 5 },
      { cx: 138, cy: 66, r: 3.5 },
    ]
    const futurePoints = [
      { cx: 204, cy: 48, r: 3.5 },
      { cx: 236, cy: 96, r: 4.5 },
      { cx: 268, cy: 62, r: 3 },
      { cx: 294, cy: 112, r: 4 },
    ]
    const ticks = [28, 68, 108, 148, 208, 248, 288]
    return (
      <div className="space-y-4 py-2">
        <div className="flex items-center justify-between text-xs text-foreground-subtle">
          <span>Visible history</span>
          <span className="text-accent font-mono tabular-nums">t = cutoff</span>
          <span>Sealed holdout</span>
        </div>
        <svg viewBox="0 0 320 156" className="w-full h-auto" aria-hidden="true">
          <rect
            x="168"
            y="10"
            width="144"
            height="116"
            fill="currentColor"
            className="text-foreground/[0.035]"
          />
          <line
            x1="16"
            y1="126"
            x2="312"
            y2="126"
            stroke="currentColor"
            className="text-border-strong"
            strokeWidth="0.75"
          />
          {ticks.map((x) => (
            <line
              key={x}
              x1={x}
              y1="126"
              x2={x}
              y2="132"
              stroke="currentColor"
              className="text-border-strong"
              strokeWidth="0.75"
            />
          ))}
          {pastPoints.map((pt, i) => (
            <g key={`p-${i}`}>
              <line
                x1={pt.cx}
                y1={pt.cy}
                x2={pt.cx}
                y2="126"
                stroke="currentColor"
                strokeWidth="0.5"
                className="text-border-strong/70"
              />
              <m.circle
                cx={pt.cx}
                cy={pt.cy}
                r={pt.r}
                fill="currentColor"
                className="text-foreground"
                initial={reduced ? false : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: reduced ? 0 : 0.32, delay: i * 0.04, ease }}
              />
            </g>
          ))}
          {futurePoints.map((pt, i) => (
            <m.circle
              key={`f-${i}`}
              cx={pt.cx}
              cy={pt.cy}
              r={pt.r}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.15"
              strokeDasharray="2 2"
              className="text-foreground-subtle"
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 0.72 }}
              transition={{ duration: reduced ? 0 : 0.32, delay: 0.2 + i * 0.04, ease }}
            />
          ))}
          <m.line
            x1="168"
            y1="8"
            x2="168"
            y2="138"
            stroke="currentColor"
            className="text-accent"
            strokeWidth="1.25"
            initial={reduced ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduced ? 0 : 0.55, ease }}
          />
          <text
            x="24"
            y="148"
            fill="currentColor"
            fontSize="9"
            fontFamily="var(--font-mono)"
            className="text-foreground-subtle"
          >
            d − 360
          </text>
          <text
            x="160"
            y="148"
            fill="currentColor"
            fontSize="9"
            fontFamily="var(--font-mono)"
            className="text-accent"
          >
            d 0
          </text>
          <text
            x="266"
            y="148"
            fill="currentColor"
            fontSize="9"
            fontFamily="var(--font-mono)"
            className="text-foreground-subtle"
          >
            d + 90
          </text>
        </svg>
      </div>
    )
  }

  if (activeId === 'benchmarks') {
    const rulers = [
      { label: 'Last 90d rule', metric: 'Baseline A', value: 0.92, tone: 'bg-foreground-subtle' },
      { label: 'Daily rate rule', metric: 'Baseline B', value: 0.74, tone: 'bg-foreground-muted' },
      { label: 'Trained model', metric: 'Lower error', value: 0.54, tone: 'bg-accent' },
    ]
    return (
      <div className="space-y-6 py-4">
        <div className="flex items-center justify-between text-xs text-foreground-subtle border-b border-border pb-3">
          <span>Holdout error comparison (illustrative scale)</span>
          <span>Shorter = closer</span>
        </div>
        <div className="space-y-5">
          {rulers.map((item, idx) => (
            <div key={item.label} className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={item.tone === 'bg-accent' ? 'text-accent' : 'text-foreground-muted'}
                >
                  {item.label}
                </span>
                <span className="font-mono text-foreground-subtle tabular-nums">{item.metric}</span>
              </div>
              <div className="h-2 w-full bg-surface overflow-hidden">
                <m.div
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: item.value }}
                  transition={{ duration: reduced ? 0 : 0.52, delay: idx * 0.08, ease }}
                  className={cn('h-full w-full origin-left will-change-transform', item.tone)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 py-2">
      <div className="flex items-center justify-between text-xs text-foreground-subtle">
        <span>Forecast horizon</span>
        <span className="font-mono text-accent tabular-nums">90 days</span>
      </div>
      <svg viewBox="0 0 320 156" className="w-full h-auto" aria-hidden="true">
        <line
          x1="20"
          y1="108"
          x2="300"
          y2="108"
          stroke="currentColor"
          strokeDasharray="3 4"
          className="text-border-strong"
          strokeWidth="0.75"
        />
        {[20, 76, 132, 188, 244, 300].map((x) => (
          <line
            key={x}
            x1={x}
            y1="104"
            x2={x}
            y2="112"
            stroke="currentColor"
            className="text-border-strong"
            strokeWidth="0.75"
          />
        ))}
        <m.line
          x1="20"
          y1="108"
          x2="132"
          y2="108"
          stroke="currentColor"
          className="text-accent"
          strokeWidth="1.75"
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduced ? 0 : 0.55, ease }}
        />
        <m.path
          d="M 20 108 Q 76 42 132 108"
          fill="none"
          stroke="currentColor"
          className="text-accent"
          strokeWidth="1.5"
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduced ? 0 : 0.65, ease }}
        />
        <circle cx="20" cy="108" r="2.5" fill="currentColor" className="text-foreground" />
        <circle cx="132" cy="108" r="2.5" fill="currentColor" className="text-accent" />
        <text
          x="18"
          y="134"
          fill="currentColor"
          fontSize="10"
          fontFamily="var(--font-mono)"
          className="text-foreground-subtle"
        >
          Day 0
        </text>
        <text
          x="110"
          y="134"
          fill="currentColor"
          fontSize="10"
          fontFamily="var(--font-mono)"
          className="text-accent"
        >
          Day 90
        </text>
        <text
          x="212"
          y="134"
          fill="currentColor"
          fontSize="10"
          fontFamily="var(--font-mono)"
          className="text-foreground-subtle"
        >
          3–5 yrs (omitted)
        </text>
      </svg>
    </div>
  )
}

function PrinciplePlate({
  item,
  isActive,
  onActivate,
  reduced,
}: {
  item: PrincipleItem
  isActive: boolean
  onActivate: (id: string) => void
  reduced: boolean
}) {
  const plateRef = useRef<HTMLDivElement>(null)
  const inCenter = useInView(plateRef, { margin: '-24% 0px -52% 0px' })

  useEffect(() => {
    if (inCenter) {
      onActivate(item.id)
    }
  }, [inCenter, item.id, onActivate])

  return (
    <article
      ref={plateRef}
      className={cn(
        'py-12 sm:py-16 lg:py-20 border-b border-border first:border-t transition-opacity duration-300',
        isActive ? 'opacity-100' : 'opacity-65 hover-fine:hover:opacity-90',
      )}
    >
      <button
        type="button"
        onClick={() => {
          onActivate(item.id)
          plateRef.current?.scrollIntoView({
            behavior: reduced ? 'instant' : 'smooth',
            block: 'center',
          })
        }}
        aria-pressed={isActive}
        className="w-full text-left space-y-5 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
      >
        <div className="flex items-baseline justify-between gap-4">
          <span
            className={cn(
              'font-mono text-xs tabular-nums transition-colors duration-200',
              isActive ? 'text-accent' : 'text-foreground-subtle',
            )}
          >
            {item.index}
          </span>
          <span className="text-xs text-foreground-subtle">{item.shortLabel}</span>
        </div>

        <h3 className="font-display text-2xl sm:text-4xl tracking-[-0.032em] leading-[1.08] text-foreground">
          {item.title}
        </h3>

        <p className="max-w-lg text-base leading-[1.65] text-foreground-muted text-pretty">
          {item.body}
        </p>

        <div className="pt-2 font-mono text-xs text-foreground-subtle">{item.spec}</div>
      </button>

      {/* Mobile inline schematic so small screens never lose the visual */}
      <div className="mt-8 border-t border-border/70 pt-6 lg:hidden">
        <PrincipleSchematic activeId={item.id} reduced={reduced} />
      </div>
    </article>
  )
}

/**
 * Chapter 2 — Sticky Editorial Index & Live Schematic Stage.
 * Replaces the generic 2×2 card grid with an asymmetric narrative spine where the
 * left technical diagram morphs in sync with the active reading plate.
 */
export function LandingClvValueSection() {
  const spineRef = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState<string>(PRINCIPLES[0].id)
  const shouldReduceMotion = Boolean(useReducedMotion())

  const { scrollYProgress } = useScroll({
    target: spineRef,
    offset: ['start 70%', 'end 60%'],
  })

  const activePrinciple = PRINCIPLES.find((p) => p.id === activeId) ?? PRINCIPLES[0]

  return (
    <DepthBand
      id="workflow"
      ariaLabel="How Vyora works"
      zClass="z-20"
      surfaceClass="bg-background"
      mode="gallery"
    >
      <div
        ref={spineRef}
        className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start"
      >
        {/* Left Sticky Editorial Frame + Live Animated Schematic */}
        <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-10">
          <div className="space-y-5">
            <h2 className="font-display text-[clamp(2.25rem,4.4vw,4rem)] tracking-[-0.042em] leading-[1.02] text-balance">
              Built to be checked, not blindly trusted.
            </h2>
            <p className="max-w-md text-base leading-[1.65] text-foreground-muted text-pretty">
              One deterministic Python pipeline powers every CSV upload, benchmark check, and cohort
              split in your workspace.
            </p>
          </div>

          {/* Desktop Live Schematic Plinth */}
          <div className="hidden lg:block border-t border-b border-border-strong py-6 min-h-56">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={activePrinciple.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: EASINGS.out }}
              >
                <PrincipleSchematic activeId={activePrinciple.id} reduced={shouldReduceMotion} />
              </m.div>
            </AnimatePresence>
          </div>

          {/* Quiet Active Index Indicator */}
          <div className="hidden lg:flex items-center justify-between text-xs text-foreground-subtle">
            <span>{activePrinciple.title}</span>
            <span className="font-mono tabular-nums text-foreground">
              {activePrinciple.index} / 04
            </span>
          </div>
        </div>

        {/* Right Scrolling Spine */}
        <div className="lg:col-span-6 lg:col-start-7 relative flex gap-6 sm:gap-8">
          <div className="hidden sm:block relative w-px shrink-0 bg-border">
            <m.div
              style={{ scaleY: shouldReduceMotion ? 1 : scrollYProgress }}
              className="absolute inset-0 origin-top bg-foreground/65 will-change-transform"
            />
          </div>

          <div className="flex-1 min-w-0">
            {PRINCIPLES.map((item) => (
              <PrinciplePlate
                key={item.id}
                item={item}
                isActive={activeId === item.id}
                onActivate={setActiveId}
                reduced={shouldReduceMotion}
              />
            ))}
          </div>
        </div>
      </div>
    </DepthBand>
  )
}

export default LandingClvValueSection
