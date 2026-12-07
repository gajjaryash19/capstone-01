import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { prefetchRoute } from '@/lib/router/prefetch'

export function LandingFooter() {
  const { user } = useAuth()
  const { scrollTo } = useSmoothScroll()

  const handleAnchor = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    scrollTo(href, { offset: -64 })
  }

  return (
    <footer className="border-t border-border/70 bg-background text-foreground-muted">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 sm:py-16 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Pure Typographic Brand Identity */}
          <div className="md:col-span-5 space-y-4">
            <Link
              to="/"
              className="inline-block text-sm font-medium tracking-[0.28em] uppercase text-foreground"
              aria-label="Valora Home"
            >
              Valora
            </Link>
            <p className="max-w-sm text-xs sm:text-[13px] leading-relaxed text-foreground-muted">
              Customer Lifetime Value Intelligence built on temporal holdout verification, signed
              net revenue accounting, and transparent 90-day projections.
            </p>
          </div>

          {/* Narrative Sections */}
          <div className="md:col-span-2 space-y-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle block">
              Narrative
            </span>
            <ul className="space-y-2 text-xs sm:text-[13px] text-foreground">
              <li>
                <a
                  href="#problem"
                  onClick={(e) => handleAnchor(e, '#problem')}
                  className="hover:text-accent transition-colors"
                >
                  Why Value Matters
                </a>
              </li>
              <li>
                <a
                  href="#understand-value"
                  onClick={(e) => handleAnchor(e, '#understand-value')}
                  className="hover:text-accent transition-colors"
                >
                  What CLV Reveals
                </a>
              </li>
              <li>
                <a
                  href="#retention-risk"
                  onClick={(e) => handleAnchor(e, '#retention-risk')}
                  className="hover:text-accent transition-colors"
                >
                  Customer Behavior
                </a>
              </li>
              <li>
                <a
                  href="#decisions"
                  onClick={(e) => handleAnchor(e, '#decisions')}
                  className="hover:text-accent transition-colors"
                >
                  Confident Decisions
                </a>
              </li>
            </ul>
          </div>

          {/* Platform Workspace */}
          <div className="md:col-span-2 space-y-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle block">
              Platform
            </span>
            <ul className="space-y-2 text-xs sm:text-[13px] text-foreground">
              <li>
                <Link
                  to="/app"
                  onPointerEnter={() => prefetchRoute('overview')}
                  className="hover:text-accent transition-colors"
                >
                  CLV Overview
                </Link>
              </li>
              <li>
                <Link
                  to="/app/customers"
                  onPointerEnter={() => prefetchRoute('customers')}
                  className="hover:text-accent transition-colors"
                >
                  Customer Directory
                </Link>
              </li>
              <li>
                <Link
                  to="/app/evaluation"
                  onPointerEnter={() => prefetchRoute('evaluation')}
                  className="hover:text-accent transition-colors"
                >
                  Model Evaluation
                </Link>
              </li>
              <li>
                <Link
                  to="/app/predictions"
                  onPointerEnter={() => prefetchRoute('predictions')}
                  className="hover:text-accent transition-colors"
                >
                  Predictions
                </Link>
              </li>
            </ul>
          </div>

          {/* Account Access */}
          <div className="md:col-span-3 space-y-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle block">
              Access
            </span>
            <div className="space-y-3">
              <Link
                to={user ? '/app' : '/login'}
                onPointerEnter={() => prefetchRoute(user ? 'overview' : 'login')}
                className="group inline-flex items-center gap-2 text-xs sm:text-[13px] font-medium text-foreground hover:text-accent transition-colors"
              >
                <span>{user ? 'Open Dashboard' : 'Sign in to workspace'}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              {!user && (
                <div>
                  <Link
                    to="/signup"
                    onPointerEnter={() => prefetchRoute('signup')}
                    className="text-xs text-foreground-muted hover:text-foreground transition-colors"
                  >
                    Create workspace account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Architectural Crosshair Baseline */}
        <div className="mt-14 pt-6 border-t border-border/60 flex items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.18em] text-foreground-subtle">
          <Plus className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
          <span>Valora — Customer Lifetime Value Intelligence</span>
          <Plus className="h-3 w-3 shrink-0 opacity-50 hidden sm:block" aria-hidden="true" />
          <span className="hidden sm:inline">Live Ledger Architecture</span>
          <Plus className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
        </div>
      </div>
    </footer>
  )
}

export default LandingFooter
