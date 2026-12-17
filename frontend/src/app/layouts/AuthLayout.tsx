import { useEffect, useState, lazy, Suspense, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { m, AnimatePresence, useReducedMotion } from 'motion/react'
import { ThemeToggle } from '@/components/navigation/ThemeToggle'
import { useTheme } from '@/hooks/useTheme'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { prefetchRoute } from '@/lib/router/prefetch'
import { EASINGS, DURATION } from '@/styles/motion'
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
  const shouldReduceMotion = useReducedMotion()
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground">
      {/* Left Sculptural Analyst Gallery Panel */}
      <div className="hidden lg:flex lg:w-[48%] xl:w-[50%] relative overflow-hidden flex-col justify-between p-10 xl:p-14 border-r border-border bg-surface text-foreground select-none transition-colors">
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
          <Suspense fallback={<div className="aspect-square w-[clamp(240px,28vw,390px)]" />}>
            {isDesktopPanel && (
              <LazyVyoraDotMark
                size="clamp(240px, 28vw, 390px)"
                tone={isLightMode ? 'light' : 'dark'}
                dotSize={4.5}
                gap={14}
                proximity={150}
                shockRadius={320}
                glow={0.55}
                swell={0.85}
                intro={true}
              />
            )}
          </Suspense>
        </div>

        {/* Lower Editorial Lockup Framed Cleanly Over Sculpture Horizon */}
        <div className="relative z-10 mt-auto max-w-xl space-y-6">
          <div className="space-y-4">
            <h2 className="font-display text-3xl xl:text-[2.85rem] font-semibold tracking-[-0.04em] leading-[1.03] text-balance">
              Predict next-quarter customer spend with{' '}
              <span className="whitespace-nowrap">
                confidence
                <DisplayPeriod className="text-accent" />
              </span>
            </h2>
            <p className="text-sm xl:text-base leading-relaxed max-w-md text-foreground-muted text-pretty">
              90-day signed net-revenue forecasts, chronological baseline verification, and honest
              pipeline scoring in one workspace.
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-5 font-mono text-xs text-foreground-subtle">
            <span>Signed Net Ledger</span>
            <span>Out-of-Time Holdout</span>
          </div>
        </div>
      </div>

      {/* Right Open Architectural Entrance */}
      <main
        id="auth-main"
        className="flex-1 flex flex-col justify-between p-5 sm:p-10 lg:p-14 min-h-screen lg:min-h-0 bg-background"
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
                className="inline-flex items-center rounded-full border border-border bg-surface p-1 gap-1"
              >
                {[
                  { to: '/login', label: 'Sign in', key: 'login' as const },
                  { to: '/signup', label: 'Create account', key: 'signup' as const },
                ].map((tab) => {
                  const active = location.pathname === tab.to
                  return (
                    <Link
                      key={tab.to}
                      to={tab.to}
                      onPointerEnter={() => prefetchRoute(tab.key)}
                      className={cn(
                        'relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'text-background' : 'text-foreground-muted hover:text-foreground',
                      )}
                    >
                      {active && (
                        <m.span
                          layoutId="auth-mode-pill"
                          transition={
                            shouldReduceMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 420, damping: 34 }
                          }
                          aria-hidden="true"
                          className="absolute inset-0 rounded-full bg-foreground shadow-xs"
                        />
                      )}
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
        <div className="my-auto py-4 sm:py-6 w-full max-w-[420px] mx-auto space-y-5">
          {isAuthSwitchable && (
            <nav
              aria-label="Mobile authentication mode"
              className="grid lg:hidden grid-cols-2 rounded-full border border-border bg-surface p-1 gap-1"
            >
              {[
                { to: '/login', label: 'Sign in', key: 'login' as const },
                { to: '/signup', label: 'Create account', key: 'signup' as const },
              ].map((tab) => {
                const active = location.pathname === tab.to
                return (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    onPointerEnter={() => prefetchRoute(tab.key)}
                    className={cn(
                      'relative rounded-full py-2 text-center text-xs font-medium transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'text-background' : 'text-foreground-muted hover:text-foreground',
                    )}
                  >
                    {active && (
                      <m.span
                        layoutId="auth-mode-pill-mobile"
                        transition={
                          shouldReduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 34 }
                        }
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-foreground shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </Link>
                )
              })}
            </nav>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={location.pathname}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{
                duration: shouldReduceMotion ? 0.01 : DURATION.normal,
                ease: EASINGS.out,
              }}
            >
              {children}
            </m.div>
          </AnimatePresence>
        </div>

        {/* Footer Strip */}
        <div className="pt-5 border-t border-border/70 flex items-center justify-between gap-2 font-mono text-xs text-foreground-subtle select-none">
          <span>Vyora Platform</span>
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
