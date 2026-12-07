import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { ThemeToggle } from '@/components/navigation/ThemeToggle'
import { prefetchRoute } from '@/lib/router/prefetch'

interface AuthLayoutProps {
  children?: ReactNode
}

const PRINCIPLES = [
  {
    index: '01',
    title: 'Signed Net Revenue Ledger',
    detail: 'Reconciles customer orders and returns in native GBP without synthetic adjustments.',
  },
  {
    index: '02',
    title: 'Temporal Cutoff Discipline',
    detail: 'Strictly separates historical features from 90-day forward evaluation horizons.',
  },
  {
    index: '03',
    title: 'Out-of-Time Model Verification',
    detail: 'Benchmarks tree-based predictions directly against transparent validation baselines.',
  },
] as const

export function AuthLayout({ children }: AuthLayoutProps) {
  const location = useLocation()
  const shouldReduceMotion = useReducedMotion()

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-foreground antialiased selection:bg-foreground selection:text-background">
      {/* Left Brand Editorial Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-1/2 flex-col justify-between p-12 xl:p-16 border-r border-border bg-surface select-none">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            onPointerEnter={() => prefetchRoute('landing')}
            className="inline-flex items-baseline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm py-0.5 hover:opacity-80 transition-opacity"
            aria-label="Valora Home"
          >
            <span className="text-sm font-medium tracking-[0.28em] uppercase text-foreground">
              Valora
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="text-xs text-foreground-muted hover:text-foreground transition-colors"
            >
              Homepage
            </Link>
            <ThemeToggle className="h-8 w-8" />
          </div>
        </div>

        <div className="my-auto py-12 max-w-lg space-y-10">
          <div className="space-y-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-foreground-subtle">
              Customer Lifetime Value Workspace
            </div>
            <h2 className="text-3xl xl:text-[2.5rem] font-medium tracking-[-0.035em] text-foreground leading-[1.08]">
              Know the value of every customer.
            </h2>
            <p className="text-sm xl:text-[15px] text-foreground-muted leading-relaxed">
              Understand customer lifetime value, uncover retention risks, and turn customer data
              into better decisions.
            </p>
          </div>

          <div className="divide-y divide-border/70 border-t border-b border-border/70">
            {PRINCIPLES.map((item) => (
              <div key={item.index} className="py-3.5 flex items-start gap-4">
                <span className="font-mono text-[10px] text-accent pt-0.5 shrink-0">
                  {item.index}
                </span>
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-foreground">{item.title}</div>
                  <p className="text-[11px] leading-relaxed text-foreground-muted">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-foreground-subtle border-t border-border/60 pt-6">
          <span>Supabase Authentication</span>
          <span>Live Ledger Workspace</span>
        </div>
      </div>

      {/* Right Authentication Form Area */}
      <div className="flex-1 flex flex-col justify-between p-5 sm:p-10 lg:p-12 xl:p-16 min-h-screen lg:min-h-0 bg-background">
        {/* Mobile Top Bar */}
        <div className="flex lg:hidden items-center justify-between pb-5 border-b border-border select-none">
          <Link
            to="/"
            onPointerEnter={() => prefetchRoute('landing')}
            className="inline-flex items-baseline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm py-0.5"
            aria-label="Valora Home"
          >
            <span className="text-sm font-medium tracking-[0.26em] uppercase text-foreground">
              Valora
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="text-xs text-foreground-muted hover:text-foreground transition-colors"
            >
              Homepage
            </Link>
            <ThemeToggle className="h-8 w-8" />
          </div>
        </div>

        {/* Centered Restraint Form Frame */}
        <div className="my-auto py-8 sm:py-12 w-full max-w-md mx-auto">
          <div className="rounded-lg border border-border bg-surface p-6 sm:p-8 overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={location.pathname}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: shouldReduceMotion ? 0.01 : 0.14, ease: [0.16, 1, 0.3, 1] }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <div className="pt-5 border-t border-border/60 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle select-none">
          <span>Valora — Customer Intelligence</span>
          <Link
            to="/"
            onPointerEnter={() => prefetchRoute('landing')}
            className="hover:text-foreground transition-colors"
          >
            Back to story
          </Link>
        </div>
      </div>
    </div>
  )
}

export default AuthLayout
