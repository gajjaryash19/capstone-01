import { lazy, Suspense, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { ThemeToggle } from '@/components/navigation/ThemeToggle'
import { useTheme } from '@/hooks/useTheme'
import { VyoraLogo } from '@/components/brand/VyoraLogo'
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
  const shouldReduceMotion = useReducedMotion()
  const { resolvedTheme } = useTheme()
  const isLightMode = resolvedTheme === 'light'

  const isAuthSwitchable = location.pathname === '/login' || location.pathname === '/signup'

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground">
      {/* Left Sculptural Analyst Gallery Panel (Minimal 2-surface architecture) */}
      <div
        className={cn(
          'hidden lg:flex lg:w-[48%] xl:w-[50%] relative overflow-hidden flex-col justify-between p-10 xl:p-14 border-r select-none transition-colors',
          isLightMode
            ? 'border-[#dfe3ec] bg-[#ffffff] text-[#111318]'
            : 'border-[#222634] bg-[#0f1218] text-[#f4f5f6]',
        )}
      >
        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <Link
            to="/"
            viewTransition
            onPointerEnter={() => prefetchRoute('landing')}
            className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full py-1 px-1.5 hover:opacity-80 transition-opacity"
            aria-label="Vyora Home"
          >
            <VyoraLogo variant="primary" size="sm" />
          </Link>

          <Link
            to="/"
            viewTransition
            onPointerEnter={() => prefetchRoute('landing')}
            className={cn(
              'group inline-flex items-center gap-2 rounded-full border backdrop-blur-xl px-4 py-1.5 text-xs font-medium transition-colors',
              isLightMode
                ? 'border-[#dfe3ec] bg-[#f6f7f9] text-[#111318] hover:border-[#4460d6]'
                : 'border-[#222634] bg-[#090a0f] text-[#d4d8e0] hover:text-white hover:border-[#a4b7ff]/50',
            )}
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span>Homepage</span>
          </Link>
        </div>

        {/* Centerpiece Masked DotGrid V Emblem */}
        <div className="relative z-10 flex-1 flex items-center justify-center py-6">
          <Suspense fallback={<div className="aspect-square w-[clamp(240px,28vw,390px)]" />}>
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
          </Suspense>
        </div>

        {/* Lower Editorial Lockup Framed Cleanly Over Sculpture Horizon */}
        <div className="relative z-10 mt-auto max-w-xl space-y-6">
          <div className="space-y-4">
            <h2 className="font-display text-3xl xl:text-[2.85rem] font-semibold tracking-[-0.04em] leading-[1.03] text-balance">
              Predict next-quarter customer spend with confidence
              <span className="text-accent">.</span>
            </h2>
            <p
              className={cn(
                'text-sm xl:text-base leading-relaxed max-w-md text-pretty',
                isLightMode ? 'text-[#505866]' : 'text-[#9aa1ac]',
              )}
            >
              90-day signed net-revenue forecasts, chronological baseline verification, and honest
              pipeline scoring in one workspace.
            </p>
          </div>

          <div
            className={cn(
              'flex items-center justify-between border-t pt-5 font-mono text-xs',
              isLightMode ? 'border-[#d2d7e3] text-[#505866]' : 'border-white/12 text-[#8d94a0]',
            )}
          >
            <span>Signed Net Ledger</span>
            <span>Out-of-Time Holdout</span>
          </div>
        </div>
      </div>

      {/* Right Open Architectural Entrance */}
      <div className="flex-1 flex flex-col justify-between p-5 sm:p-10 lg:p-14 min-h-screen lg:min-h-0 bg-background">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 pb-5 lg:pb-0 border-b lg:border-b-0 border-border select-none">
          <div className="flex lg:hidden items-center gap-3">
            <Link
              to="/"
              viewTransition
              onPointerEnter={() => prefetchRoute('landing')}
              className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full py-0.5"
              aria-label="Vyora Home"
            >
              <VyoraLogo variant="primary" size="sm" />
            </Link>
          </div>

          <div className="hidden lg:flex items-center">
            {isAuthSwitchable ? (
              <div
                role="navigation"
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
                      viewTransition
                      onPointerEnter={() => prefetchRoute(tab.key)}
                      className={cn(
                        'relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                        active ? 'text-background' : 'text-foreground-muted hover:text-foreground',
                      )}
                    >
                      {active && (
                        <motion.span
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
              </div>
            ) : (
              <Link
                to="/login"
                viewTransition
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
              viewTransition
              onPointerEnter={() => prefetchRoute('landing')}
              className="lg:hidden text-xs font-medium text-foreground-muted hover:text-foreground transition-colors"
            >
              Homepage
            </Link>
            <ThemeToggle className="h-9 w-9 rounded-full" />
          </div>
        </div>

        {/* Centered Bespoke Form Surface (Unboxed Editorial Hierarchy) */}
        <div className="my-auto py-6 sm:py-8 w-full max-w-[420px] mx-auto space-y-6">
          {isAuthSwitchable && (
            <div
              role="navigation"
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
                    viewTransition
                    onPointerEnter={() => prefetchRoute(tab.key)}
                    className={cn(
                      'relative rounded-full py-2 text-center text-xs font-medium transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'text-background' : 'text-foreground-muted hover:text-foreground',
                    )}
                  >
                    {active && (
                      <motion.span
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
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{
                duration: shouldReduceMotion ? 0.01 : 0.28,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer Strip */}
        <div className="pt-5 border-t border-border/70 flex items-center justify-between gap-2 font-mono text-xs uppercase tracking-[0.14em] text-foreground-subtle select-none">
          <span>Vyora Platform</span>
          <Link
            to="/"
            viewTransition
            onPointerEnter={() => prefetchRoute('landing')}
            className="hover:text-foreground transition-colors"
          >
            Back to overview
          </Link>
        </div>
      </div>
    </div>
  )
}

export default AuthLayout
