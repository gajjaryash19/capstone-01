import { useEffect, type RefObject } from 'react'
import { Menu, PanelLeft, Wifi, WifiOff, LogOut, User as UserIcon } from 'lucide-react'
import { useLocation, Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import { prefetchRoute } from '@/lib/router/prefetch'
import { systemService } from '@/services/system'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { ThemeToggle } from '@/components/navigation/ThemeToggle'
import { useAuth } from '@/context/AuthContext'
import { useSmoothNavigate } from '@/experience/SceneTransitionContext'
import { EASINGS, DURATION } from '@/styles/motion'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/Dropdown'

interface AppHeaderProps {
  onToggleMobile: () => void
  onToggleCollapse?: () => void
  collapsed?: boolean
  mobileOpen?: boolean
  mobileTriggerRef?: RefObject<HTMLButtonElement | null>
}

const pageTitles: Record<string, string> = {
  '/app': 'Overview',
  '/app/': 'Overview',
  '/app/customers': 'Customers',
  '/app/evaluation': 'Model Evaluation',
  '/app/segments': 'Segments',
  '/app/predictions': 'Predictions',
  '/app/insights': 'Insights',
  '/app/upload': 'Upload CSV',
  '/app/profile': 'Profile & Settings',
  '/app/settings': 'Profile & Settings',
  '/overview': 'Overview',
  '/customers': 'Customers',
  '/evaluation': 'Model Evaluation',
  '/segments': 'Segments',
  '/predictions': 'Predictions',
  '/insights': 'Insights',
  '/upload': 'Upload CSV',
  '/profile': 'Profile & Settings',
  '/settings': 'Profile & Settings',
}

export function AppHeader({
  onToggleMobile,
  onToggleCollapse,
  collapsed = false,
  mobileOpen = false,
  mobileTriggerRef,
}: AppHeaderProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const sceneTransition = useSmoothNavigate()
  const shouldReduceMotion = useReducedMotion()
  const { user, signOut } = useAuth()
  const isCustomerDetail =
    location.pathname.startsWith('/app/customers/') || location.pathname.startsWith('/customers/')
  const currentTitle = isCustomerDetail
    ? 'Customer Profile'
    : pageTitles[location.pathname] || 'Overview'

  const rawDisplayName =
    (user?.user_metadata?.full_name as string | undefined)?.trim() ||
    (user?.user_metadata?.name as string | undefined)?.trim() ||
    user?.email?.split('@')[0] ||
    ''
  const nameParts = rawDisplayName.split(/\s+/).filter(Boolean)
  const userInitials =
    nameParts.length >= 2
      ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
      : rawDisplayName.slice(0, 2).toUpperCase() || 'U'

  const handleSignOut = async () => {
    await signOut()
    if (sceneTransition) {
      sceneTransition.smoothNavigate('/login', { replace: true })
    } else {
      navigate('/login', { replace: true, viewTransition: true })
    }
  }

  useEffect(() => {
    const tabTitle =
      location.pathname === '/app' || location.pathname === '/app/'
        ? 'Vyora — Overview'
        : `${currentTitle} — Vyora`
    document.title = tabTitle
  }, [location.pathname, currentTitle])

  const {
    data: health,
    isSuccess,
    isError,
  } = useQuery({
    queryKey: ['system-health'],
    queryFn: systemService.getHealth,
    refetchInterval: 30000,
    retry: false,
  })

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 sm:px-6 select-none transition-colors duration-150">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          ref={mobileTriggerRef}
          type="button"
          onClick={onToggleMobile}
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          className="rounded-md p-2 min-h-[40px] min-w-[40px] flex items-center justify-center text-muted-foreground hover:bg-muted/60 hover:text-foreground lg:hidden cursor-pointer transition-colors"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        {onToggleCollapse && (
          <SimpleTooltip
            content={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
          >
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:flex rounded-md p-1.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors cursor-pointer"
            >
              <PanelLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </SimpleTooltip>
        )}

        <nav aria-label="Breadcrumbs" className="flex items-center gap-2 text-xs min-w-0">
          <Link
            to="/app"
            className="text-foreground-muted hover:text-foreground transition-colors hidden sm:inline font-medium"
          >
            Vyora
          </Link>
          <span
            className="text-foreground-subtle/60 hidden sm:inline select-none"
            aria-hidden="true"
          >
            /
          </span>

          {isCustomerDetail ? (
            <>
              <Link
                to="/app/customers"
                className="text-foreground-muted hover:text-foreground transition-colors hidden sm:inline"
              >
                Customers
              </Link>
              <span
                className="text-foreground-subtle/60 hidden sm:inline select-none"
                aria-hidden="true"
              >
                /
              </span>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={currentTitle}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: 2 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : DURATION.micro,
                    ease: EASINGS.out,
                  }}
                  className="font-medium text-foreground inline-block truncate"
                >
                  {currentTitle}
                </motion.span>
              </AnimatePresence>
            </>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={currentTitle}
                initial={shouldReduceMotion ? false : { opacity: 0, y: -2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: 2 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : DURATION.micro,
                  ease: EASINGS.out,
                }}
                className="font-medium text-foreground inline-block truncate"
              >
                {currentTitle}
              </motion.span>
            </AnimatePresence>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <Link
          to="/"
          onPointerEnter={() => prefetchRoute('landing')}
          className="text-xs text-foreground-muted hover:text-foreground transition-colors hidden md:inline-flex items-center px-2 py-1 rounded-md hover:bg-muted/40"
        >
          Homepage
        </Link>

        <ThemeToggle className="h-8 w-8" />

        {/* Quiet API Status Indicator */}
        <SimpleTooltip
          content={
            isSuccess
              ? `Backend Status: ${health?.status}`
              : isError
                ? 'Backend disconnected'
                : 'Connecting to backend…'
          }
        >
          <div
            role="status"
            aria-label={
              isSuccess
                ? `API status: ready (${health?.status ?? 'ok'})`
                : isError
                  ? 'API status: disconnected'
                  : 'API status: connecting'
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 min-h-[32px] text-xs font-medium text-foreground-muted"
          >
            {isSuccess ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-success shrink-0" aria-hidden="true" />
                <Wifi className="h-3 w-3 text-foreground-muted shrink-0 hidden sm:inline" aria-hidden="true" />
                <span className="text-foreground hidden sm:inline">API Ready</span>
              </>
            ) : isError ? (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-warning shrink-0" aria-hidden="true" />
                <WifiOff className="h-3 w-3 text-warning shrink-0 hidden sm:inline" aria-hidden="true" />
                <span className="text-foreground hidden sm:inline">API Offline</span>
              </>
            ) : (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Connecting</span>
              </>
            )}
          </div>
        </SimpleTooltip>

        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Account menu${rawDisplayName ? ` for ${rawDisplayName}` : ''}`}
              className="flex items-center gap-2 rounded-full border border-border bg-surface p-1 min-h-[36px] min-w-[36px] md:pr-2.5 text-xs text-foreground hover:border-border-strong transition-colors cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-accent"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background font-mono text-xs font-semibold">
                {userInitials}
              </div>
              <span className="text-xs font-medium max-w-[120px] truncate hidden md:inline">
                {rawDisplayName}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-56 bg-surface border-border p-1.5 space-y-1"
            >
              <DropdownMenuLabel className="text-xs text-muted-foreground pb-1">
                <div className="text-foreground font-medium truncate">{rawDisplayName}</div>
                {user.email && (
                  <div className="text-xs text-muted-foreground/80 truncate font-mono">
                    {user.email}
                  </div>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                onClick={() => navigate('/app/profile')}
                className="cursor-pointer text-xs flex items-center gap-2"
              >
                <UserIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Profile &amp; Settings</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleSignOut}
                className="cursor-pointer text-xs text-destructive focus:text-destructive focus:bg-destructive/10 flex items-center gap-2"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Link
            to="/login"
            onPointerEnter={() => prefetchRoute('login')}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-border-strong transition-colors"
          >
            <UserIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Sign In</span>
          </Link>
        )}
      </div>
    </header>
  )
}

export default AppHeader
