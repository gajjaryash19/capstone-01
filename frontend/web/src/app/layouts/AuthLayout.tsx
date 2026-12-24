import { useEffect, useState, lazy, Suspense, type ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { ThemeToggle } from '@/components/navigation/ThemeToggle'
import { useTheme } from '@/hooks/useTheme'
import { VyoraStaticLogo, VyoraStaticSymbol } from '@/components/brand/VyoraStaticLogo'
import { VYORA_MARK_PATH } from '@/components/brand/vyora-logo-tokens'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { prefetchRoute } from '@/lib/router/prefetch'
import { cn } from '@/lib/utils'

const LazyVyoraDotMark = lazy(() =>
  import('@/components/brand/VyoraDotMark').then((m) => ({
    default: m.VyoraDotMark,
  })),
)

interface AuthLayoutProps {
  children?: ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const location = useLocation()
  const { resolvedTheme } = useTheme()
  const isLightMode = resolvedTheme === 'light'
  const [isDesktopPanel, setIsDesktopPanel] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(min-width: 1024px)')
    const sync = () => setIsDesktopPanel(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const isAuthSwitchable = location.pathname === '/login' || location.pathname === '/signup'

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground">
      {/* Left Sculptural Analyst Gallery Panel */}
      {isDesktopPanel && (
        <section
          aria-label="Vyora overview"
          className="hidden lg:flex lg:w-[48%] xl:w-[50%] relative overflow-hidden flex-col justify-between p-10 xl:p-14 border-r border-border bg-surface text-foreground select-none transition-colors"
        >
          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full py-1 px-1.5 hover:opacity-80 transition-opacity"
              aria-label="Vyora Home"
            >
              <VyoraStaticLogo variant="primary" size="sm" />
            </Link>

            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="group inline-flex items-center gap-2 rounded-full border border-border bg-background px-4 py-1.5 text-xs font-medium text-foreground-muted transition-colors hover-fine:hover:text-foreground hover-fine:hover:border-accent/50 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft
                className="h-3.5 w-3.5 transition-transform duration-200 hover-fine:group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              <span>Homepage</span>
            </Link>
          </div>

          {/* Centerpiece Masked DotGrid V Emblem (mounted strictly on lg+ viewports) */}
          <div className="relative z-10 flex-1 flex items-center justify-center py-6">
            <div className="relative aspect-square w-[clamp(240px,28vw,390px)]">
              <Suspense fallback={<div className="h-full w-full" />}>
                <LazyVyoraDotMark
                  size="100%"
                  tone={isLightMode ? 'light' : 'dark'}
                  dotSize={4.5}
                  gap={14}
                  proximity={150}
                  shockRadius={320}
                  glow={0.55}
                  swell={0.85}
                  intro={true}
                />
                {/* Thin glowing accent border hugging the exact V silhouette */}
                <svg
                  viewBox="200 200 624 624"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                  style={{
                    filter: isLightMode
                      ? 'drop-shadow(0 0 8px rgba(51, 80, 196, 0.55)) drop-shadow(0 0 22px rgba(51, 80, 196, 0.32))'
                      : 'drop-shadow(0 0 8px rgba(164, 183, 255, 0.65)) drop-shadow(0 0 24px rgba(164, 183, 255, 0.42))',
                  }}
                >
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d={VYORA_MARK_PATH}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                </svg>
              </Suspense>
            </div>
          </div>

          {/* Lower Editorial Lockup Framed Cleanly Over Sculpture Horizon */}
          <div className="relative z-10 mt-auto max-w-xl space-y-6">
            <div className="space-y-4">
              <h2 className="font-display text-3xl xl:text-[2.85rem] tracking-[-0.04em] leading-[1.03] text-balance">
                Predict next-quarter customer spend with{' '}
                <span className="whitespace-nowrap">
                  confidence
                  <DisplayPeriod className="text-accent" />
                </span>
              </h2>
              <p className="text-sm xl:text-base leading-relaxed max-w-md text-foreground-muted text-pretty">
                Next 90-day sales forecasts tested against past orders and simple comparison rules,
                all in one workspace.
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-5 text-xs text-foreground-subtle">
              <span>Returns Included</span>
              <span>Tested on Past Data</span>
            </div>
          </div>
        </section>
      )}

      {/* Right Open Architectural Entrance */}
      <main
        id="auth-main"
        className="flex-1 flex flex-col justify-between p-5 sm:p-10 lg:p-14 min-h-dvh lg:min-h-0 bg-background"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 pb-5 lg:pb-0 border-b lg:border-b-0 border-border select-none">
          <div className="flex lg:hidden items-center gap-3">
            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full py-0.5"
              aria-label="Vyora Home"
            >
              <VyoraStaticLogo variant="primary" size="sm" />
            </Link>
          </div>

          <div className="hidden lg:flex items-center">
            {isAuthSwitchable ? (
              <nav
                aria-label="Authentication mode"
                className="relative grid grid-cols-2 rounded-full border border-border bg-surface p-1"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-foreground shadow-xs transition-transform duration-180 ease-[cubic-bezier(0.23,1,0.32,1)]',
                    location.pathname === '/signup' ? 'translate-x-full' : 'translate-x-0',
                  )}
                />
                {[
                  { to: '/login', label: 'Sign in', key: 'login' as const },
                  { to: '/signup', label: 'Create account', key: 'signup' as const },
                ].map((tab) => {
                  const active = location.pathname === tab.to
                  return (
                    <Link
                      key={tab.to}
                      to={tab.to}
                      aria-current={active ? 'page' : undefined}
                      onPointerEnter={() => prefetchRoute(tab.key)}
                      className={cn(
                        'relative rounded-full px-4 py-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors duration-150 outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'text-background' : 'text-foreground-muted hover:text-foreground',
                      )}
                    >
                      <span className="relative z-10">{tab.label}</span>
                    </Link>
                  )
                })}
              </nav>
            ) : (
              <Link
                to="/login"
                onPointerEnter={() => prefetchRoute('login')}
                className="inline-flex items-center gap-2 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Sign In</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              onPointerEnter={() => prefetchRoute('landing')}
              className="lg:hidden text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
            >
              Homepage
            </Link>
            <ThemeToggle className="h-9 w-9 rounded-full" />
          </div>
        </div>

        {/* Centered Bespoke Form Surface (Unboxed Editorial Hierarchy) */}
        <div className="my-auto py-4 sm:py-6 w-full max-w-105 mx-auto space-y-5">
          <div className="flex lg:hidden items-center gap-2 text-xs text-foreground-subtle">
            <VyoraStaticSymbol size="xs" tone="monochrome" className="text-accent" />
            <span>Customer Revenue Intelligence</span>
          </div>

          {isAuthSwitchable && (
            <nav
              aria-label="Mobile authentication mode"
              className="relative grid lg:hidden grid-cols-2 rounded-full border border-border bg-surface p-1"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-foreground shadow-xs transition-transform duration-180 ease-[cubic-bezier(0.23,1,0.32,1)]',
                  location.pathname === '/signup' ? 'translate-x-full' : 'translate-x-0',
                )}
              />
              {[
                { to: '/login', label: 'Sign in', key: 'login' as const },
                { to: '/signup', label: 'Create account', key: 'signup' as const },
              ].map((tab) => {
                const active = location.pathname === tab.to
                return (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    aria-current={active ? 'page' : undefined}
                    onPointerEnter={() => prefetchRoute(tab.key)}
                    className={cn(
                      'relative rounded-full py-2 text-center text-xs font-medium transition-colors duration-150 outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'text-background' : 'text-foreground-muted hover:text-foreground',
                    )}
                  >
                    <span className="relative z-10">{tab.label}</span>
                  </Link>
                )
              })}
            </nav>
          )}

          <div key={location.pathname} className="animate-auth-enter">
            {children ?? <Outlet />}
          </div>
        </div>

        {/* Footer Strip */}
        <div className="pt-5 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-subtle select-none">
          <div className="flex items-center gap-3">
            <Link
              to="/privacy"
              onPointerEnter={() => prefetchRoute('privacy')}
              className="hover:text-foreground transition-colors"
            >
              Privacy
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              to="/terms"
              onPointerEnter={() => prefetchRoute('terms')}
              className="hover:text-foreground transition-colors"
            >
              Terms
            </Link>
          </div>
          <Link
            to="/"
            onPointerEnter={() => prefetchRoute('landing')}
            className="hover:text-foreground transition-colors"
          >
            Back to overview
          </Link>
        </div>
      </main>
    </div>
  )
}

export default AuthLayout
