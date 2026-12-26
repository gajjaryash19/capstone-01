import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { SampleCohortWorkbench } from './SampleCohortWorkbench'
import { DepthBand } from './DepthBand'

const WORKSPACE_VIEWS: Array<{
  index: string
  title: string
  summary: string
  to: string
  prefetchKey: 'overview' | 'customers' | 'evaluation' | 'upload'
}> = [
  {
    index: '01',
    title: 'Overview',
    summary: 'Total expected 90-day revenue, repeat rate, and cohort share.',
    to: '/app',
    prefetchKey: 'overview',
  },
  {
    index: '02',
    title: 'Customers',
    summary: 'Filterable directory with signed order history and CSV export.',
    to: '/app/customers',
    prefetchKey: 'customers',
  },
  {
    index: '03',
    title: 'Evaluation',
    summary: 'Validation and holdout errors beside simple baseline rules.',
    to: '/app/evaluation',
    prefetchKey: 'evaluation',
  },
  {
    index: '04',
    title: 'Upload CSV',
    summary: 'Column mapping, cleaning counts, and background model runs.',
    to: '/app/upload',
    prefetchKey: 'upload',
  },
]

/**
 * Chapter 3 — Obsidian Exhibition Plinth & Full-Width Workspace Index.
 * Houses the live `vyora_sample_orders.csv` workbench inside a scroll-settled dark-contrast
 * stage (`data-contrast="dark"`), followed by a sleek hairline route index.
 */
export function LandingProductShowcase() {
  const { user } = useAuth()

  const handlePrefetch = (key: 'overview' | 'customers' | 'evaluation' | 'upload') => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute(key)
    } else {
      prefetchRoute('authLayout')
      prefetchRoute('login')
    }
  }

  return (
    <DepthBand
      id="sandbox"
      ariaLabel="Sample data preview and workspace overview"
      zClass="z-30"
      surfaceClass="bg-surface"
    >
      <div className="mx-auto max-w-350 px-6 sm:px-10 lg:px-14 space-y-20 sm:space-y-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <h2 className="lg:col-span-7 font-display text-[clamp(2.25rem,4.8vw,4.5rem)] tracking-[-0.042em] leading-[1.01] text-balance">
            Inspect the logic before uploading a file.
          </h2>
          <p className="lg:col-span-4 lg:col-start-9 text-base leading-[1.65] text-foreground-muted text-pretty">
            Move the cutoff day across 520 sample retail buyers right here in your browser to see
            how past spend compares with the following 90 days.
          </p>
        </div>

        {/* Full-Width Dark-Contrast Exhibition Stage with Overhead Specular Rim */}
        <div
          data-contrast="dark"
          className="vyora-plinth-specular rounded-2xl border border-border/80 bg-background px-5 sm:px-9 lg:px-12 py-2"
        >
          <SampleCohortWorkbench />
        </div>

        {/* Separate Breathing Zone — Minimal Horizontal Workspace Index */}
        <div className="pt-14 sm:pt-20 border-t border-border space-y-8">
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle">
              Workspace views
            </span>
            <span className="font-mono text-xs tabular-nums text-foreground-subtle">01 — 04</span>
          </div>

          <div className="border-t border-border divide-y divide-border">
            {WORKSPACE_VIEWS.map((view) => (
              <Link
                key={view.to}
                to={user ? view.to : '/login'}
                state={user ? undefined : { from: { pathname: view.to } }}
                data-cursor-label="Open"
                onPointerEnter={() => handlePrefetch(view.prefetchKey)}
                onFocus={() => handlePrefetch(view.prefetchKey)}
                className="group relative grid grid-cols-12 items-center gap-4 py-7 sm:py-8 outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-foreground/60 transition-transform duration-350 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:scale-x-100"
                />
                <span className="col-span-2 sm:col-span-1 font-mono text-xs tabular-nums text-foreground-subtle group-hover:text-foreground transition-colors">
                  {view.index}
                </span>
                <span className="col-span-8 sm:col-span-4 font-display text-2xl sm:text-3xl tracking-[-0.032em] text-foreground transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-1">
                  {view.title}
                </span>
                <p className="hidden sm:block sm:col-span-6 text-sm leading-relaxed text-foreground-muted">
                  {view.summary}
                </p>
                <span className="col-span-2 sm:col-span-1 flex justify-end">
                  <ArrowUpRight
                    className="h-5 w-5 text-foreground-subtle transition-[color,transform] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:text-accent hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </DepthBand>
  )
}

export default LandingProductShowcase
