import { useRef, useState } from 'react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { cn } from '@/lib/utils'

const CLV_PILLARS = [
  {
    code: 'R',
    name: 'Recency',
    description: 'How recently a customer placed a qualifying order before the cutoff date.',
  },
  {
    code: 'F',
    name: 'Frequency',
    description: 'How reliably repeat orders accumulate across active relationship intervals.',
  },
  {
    code: 'M',
    name: 'Net Monetary',
    description: 'Signed historical revenue preserving both purchases and return adjustments.',
  },
] as const

const ORDER_IMPULSES = [
  { x: 64, barY: 196, barH: 54, curveY: 242 },
  { x: 124, barY: 204, barH: 46, curveY: 222 },
  { x: 184, barY: 176, barH: 74, curveY: 192 },
  { x: 244, barY: 188, barH: 62, curveY: 162 },
  { x: 304, barY: 162, barH: 88, curveY: 132 },
] as const

export function LandingClvValueSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const historyPathRef = useRef<SVGPathElement>(null)
  const forecastPathRef = useRef<SVGPathElement>(null)
  const confidenceAreaRef = useRef<SVGPathElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const pillarsRef = useRef<HTMLDivElement>(null)
  const [lensMode, setLensMode] = useState<'clv' | 'transaction'>('clv')

  useGsapAnimation(
    () => {
      if (!sectionRef.current) return

      const historyPath = historyPathRef.current
      const forecastPath = forecastPathRef.current
      const areaEl = confidenceAreaRef.current

      if (prefersReducedMotion()) {
        if (historyPath) gsap.set(historyPath, { strokeDashoffset: 0, opacity: 1 })
        if (forecastPath) gsap.set(forecastPath, { strokeDashoffset: 0, opacity: 1 })
        if (areaEl) gsap.set(areaEl, { opacity: 1 })
        return
      }

      if (headingRef.current) {
        revealClipHeading(headingRef.current, {
          duration: 0.72,
          scrollTrigger: {
            trigger: headingRef.current,
            start: 'top 85%',
            once: true,
          },
        })
      }

      if (copyRef.current) {
        const restCopy = Array.from(copyRef.current.children).filter(
          (el) => el !== headingRef.current && el !== pillarsRef.current,
        )
        if (restCopy.length) {
          gsap.from(restCopy, {
            opacity: 0,
            y: 14,
            duration: 0.6,
            stagger: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: copyRef.current,
              start: 'top 84%',
              once: true,
            },
          })
        }
      }

      if (pillarsRef.current) {
        gsap.from(pillarsRef.current.children, {
          opacity: 0,
          x: 12,
          duration: 0.52,
          stagger: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: pillarsRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      if (historyPath) {
        const hLen = historyPath.getTotalLength()
        gsap.set(historyPath, { strokeDasharray: hLen, strokeDashoffset: hLen })
      }
      if (forecastPath) {
        const fLen = forecastPath.getTotalLength()
        gsap.set(forecastPath, { strokeDasharray: fLen, strokeDashoffset: fLen })
      }
      if (areaEl) gsap.set(areaEl, { opacity: 0 })

      const mm = gsap.matchMedia()

      mm.add('(min-width: 768px)', () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 70%',
            end: 'center 34%',
            scrub: 0.65,
          },
        })

        if (historyPath)
          tl.to(historyPath, { strokeDashoffset: 0, duration: 1.15, ease: 'none' }, 0)
        if (forecastPath)
          tl.to(forecastPath, { strokeDashoffset: 0, duration: 1.1, ease: 'none' }, 0.95)
        if (areaEl) tl.to(areaEl, { opacity: 1, duration: 0.55, ease: 'power2.out' }, 1.2)
      })

      mm.add('(max-width: 767px)', () => {
        const mobileTl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 76%',
            once: true,
          },
        })
        if (historyPath)
          mobileTl.to(historyPath, { strokeDashoffset: 0, duration: 0.75, ease: 'power2.out' }, 0)
        if (forecastPath)
          mobileTl.to(
            forecastPath,
            { strokeDashoffset: 0, duration: 0.75, ease: 'power2.out' },
            0.35,
          )
        if (areaEl) mobileTl.to(areaEl, { opacity: 1, duration: 0.45, ease: 'power2.out' }, 0.55)
      })
    },
    { scope: sectionRef },
  )

  return (
    <section
      id="understand-value"
      ref={sectionRef}
      className="relative bg-surface/25 py-24 sm:py-32 lg:py-40 border-t border-border/60"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Interactive Transaction vs Lifetime Value Comparison Canvas */}
          <div className="lg:col-span-7 order-2 lg:order-1">
            <div className="rounded-2xl border border-border/80 bg-background p-5 sm:p-8 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border/60">
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle">
                  Analytical Lens Comparison
                </div>

                {/* Meaningful View Switcher: Fragmented Orders vs Forward CLV */}
                <div
                  className="inline-flex items-center rounded-full border border-border bg-surface p-1 gap-1"
                  role="group"
                  aria-label="Compare transaction lens versus lifetime value lens"
                >
                  <button
                    type="button"
                    onClick={() => setLensMode('transaction')}
                    className={cn(
                      'rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer',
                      lensMode === 'transaction'
                        ? 'bg-foreground text-background font-medium'
                        : 'text-foreground-muted hover:text-foreground',
                    )}
                  >
                    Single Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => setLensMode('clv')}
                    className={cn(
                      'rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors cursor-pointer',
                      lensMode === 'clv'
                        ? 'bg-accent text-accent-foreground font-medium'
                        : 'text-foreground-muted hover:text-foreground',
                    )}
                  >
                    Lifetime Value
                  </button>
                </div>
              </div>

              <div className="relative pt-2">
                <svg
                  viewBox="0 0 600 300"
                  role="img"
                  aria-label="Comparison showing isolated historical receipts versus continuous Customer Lifetime Value trajectory past cutoff"
                  className="w-full h-auto overflow-visible select-none"
                >
                  <defs>
                    <linearGradient id="valoraClvEnvelope" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[56, 120, 184, 250].map((yPos) => (
                    <line
                      key={yPos}
                      x1="40"
                      x2="560"
                      y1={yPos}
                      y2={yPos}
                      className="stroke-border/55"
                      strokeWidth="1"
                      strokeDasharray="2 5"
                    />
                  ))}

                  {/* Baseline axis */}
                  <line
                    x1="40"
                    x2="560"
                    y1="250"
                    y2="250"
                    className="stroke-border-strong"
                    strokeWidth="1"
                  />

                  {/* Vertical Evaluation Cutoff */}
                  <line
                    x1="332"
                    x2="332"
                    y1="20"
                    y2="256"
                    className="stroke-accent/70"
                    strokeWidth="1.25"
                    strokeDasharray="4 4"
                  />
                  <text
                    x="332"
                    y="12"
                    textAnchor="middle"
                    className="fill-accent font-mono text-[10px] uppercase tracking-[0.16em]"
                  >
                    Cutoff T0
                  </text>

                  {/* Discrete Transaction Receipts */}
                  <g
                    className={cn(
                      'transition-opacity duration-300',
                      lensMode === 'transaction' ? 'opacity-100' : 'opacity-25',
                    )}
                  >
                    {ORDER_IMPULSES.map((order, idx) => (
                      <rect
                        key={idx}
                        x={order.x - 10}
                        y={order.barY}
                        width="20"
                        height={order.barH}
                        rx="3"
                        className={
                          lensMode === 'transaction' ? 'fill-foreground' : 'fill-border-strong'
                        }
                      />
                    ))}
                  </g>

                  {/* Continuous CLV Envelope & Curves */}
                  <g
                    className={cn(
                      'transition-opacity duration-300',
                      lensMode === 'clv' ? 'opacity-100' : 'opacity-15',
                    )}
                  >
                    <path
                      ref={confidenceAreaRef}
                      d="M 332 122 C 405 94, 480 62, 560 36 L 560 112 C 480 120, 405 128, 332 132 Z"
                      fill="url(#valoraClvEnvelope)"
                    />
                    <path
                      ref={historyPathRef}
                      d="M 40 250 C 96 238, 150 212, 204 184 C 254 158, 294 138, 332 126"
                      fill="none"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      className="stroke-foreground"
                    />
                    <path
                      ref={forecastPathRef}
                      d="M 332 126 C 405 104, 480 86, 560 72"
                      fill="none"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeDasharray="7 5"
                      className="stroke-accent"
                    />
                    {ORDER_IMPULSES.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.curveY}
                        r="4"
                        className="fill-foreground stroke-background"
                        strokeWidth="2"
                      />
                    ))}
                  </g>

                  <text
                    x="40"
                    y="282"
                    className="fill-foreground-subtle font-mono text-[10px] uppercase tracking-[0.14em]"
                  >
                    Historical Ledger
                  </text>
                  <text
                    x="560"
                    y="282"
                    textAnchor="end"
                    className={cn(
                      'font-mono text-[10px] uppercase tracking-[0.14em] transition-colors',
                      lensMode === 'clv' ? 'fill-accent' : 'fill-foreground-subtle',
                    )}
                  >
                    {lensMode === 'clv' ? '+90-Day Conditional Horizon' : 'Future Window Unknown'}
                  </text>
                </svg>
              </div>

              <div className="pt-4 border-t border-border/60 text-xs text-foreground-muted">
                {lensMode === 'transaction'
                  ? 'Viewing isolated invoices treats purchase history as closed receipts and reveals nothing beyond the last order.'
                  : 'Viewing through Customer Lifetime Value connects cadence and net order size across Cutoff T0 to quantify expected 90-day yield.'}
              </div>
            </div>
          </div>

          {/* Right Narrative Answering Question 2 */}
          <div ref={copyRef} className="lg:col-span-5 order-1 lg:order-2 space-y-6 sm:space-y-8">
            <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-foreground-subtle">
              02 — WHAT LIFETIME VALUE REVEALS
            </div>

            <h2
              ref={headingRef}
              className="text-[clamp(2.1rem,3.8vw,3.5rem)] font-medium tracking-[-0.04em] leading-[1.03] text-foreground"
            >
              See the value beyond the transaction.
            </h2>

            <p className="text-base sm:text-[1.05rem] leading-[1.68] text-foreground-muted">
              Instead of stopping at yesterday’s gross invoice, Customer Lifetime Value measures the
              enduring economic potential of each buyer relationship net of returns across a clearly
              defined 90-day forecast horizon.
            </p>

            <div
              ref={pillarsRef}
              className="divide-y divide-border/60 border-t border-b border-border/60"
            >
              {CLV_PILLARS.map((pillar) => (
                <div key={pillar.code} className="flex items-baseline gap-4 py-3.5">
                  <span className="font-mono text-xs font-semibold text-accent w-5 shrink-0">
                    {pillar.code}
                  </span>
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-foreground">{pillar.name}</div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-foreground-muted">
                      {pillar.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingClvValueSection
