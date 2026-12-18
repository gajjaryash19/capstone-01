import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  Menu,
  PanelLeft,
  LogOut,
  Search,
  User as UserIcon,
  Home,
  SlidersHorizontal,
  BookOpen,
  Database,
  ChevronDown,
  Check,
  Upload,
} from 'lucide-react'
import { useLocation, Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { m, AnimatePresence, useReducedMotion } from 'motion/react'
import { prefetchRoute } from '@/lib/router/prefetch'
import { analyticsService } from '@/services/analytics'
import { setActiveDatasetId, useActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { Badge } from '@/components/ui/Badge'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { ThemeSwitcher } from '@/components/navigation/ThemeToggle'
import { WorkspaceLookupDialog } from '@/components/navigation/WorkspaceLookupDialog'
import { useAuth } from '@/context/AuthContext'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { useSmoothNavigate } from '@/experience/SceneTransitionContext'
import { ONBOARDING_DISMISSED_KEY } from '@/components/feedback/FirstTimeGuideCard'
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

function readGuideDismissed(): boolean {
  try {
    return (
      typeof window !== 'undefined' && window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1'
    )
  } catch {
    return false
  }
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
  const queryClient = useQueryClient()
  const selectedDatasetId = useActiveDatasetId()
  const datasetsQuery = useQuery({
    queryKey: ['datasets', 'list'],
    queryFn: analyticsService.getDatasets,
    enabled: Boolean(user),
    staleTime: 30_000,
  })
  const datasets = datasetsQuery.data?.datasets ?? []
  const currentDatasetId = selectedDatasetId ?? datasetsQuery.data?.activeDatasetId ?? null
  const activeDataset =
    datasets.find((d) => d.datasetId === currentDatasetId) ?? datasets[0] ?? null
  const reducedMotionPreference = useExperienceStore((s) => s.reducedMotionPreference)
  const setReducedMotionPreference = useExperienceStore((s) => s.setReducedMotionPreference)

  const [lookupOpen, setLookupOpen] = useState(false)
  const [guideDismissed, setGuideDismissed] = useState<boolean>(readGuideDismissed)
  const lookupTriggerRef = useRef<HTMLButtonElement>(null)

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

  const handleToggleGuide = () => {
    const next = !guideDismissed
    setGuideDismissed(next)
    try {
      if (next) {
        window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1')
      } else {
        window.localStorage.removeItem(ONBOARDING_DISMISSED_KEY)
      }
    } catch {
      // Ignore storage failures in restricted browsers
    }
  }

  const handleSignOut = () => {
    if (sceneTransition) {
      sceneTransition.smoothNavigate('/login', {
        replace: true,
        beforeNavigate: async () => {
          await signOut()
        },
      })
    } else {
      void signOut().then(() => navigate('/login', { replace: true }))
    }
  }

  useEffect(() => {
    const tabTitle =
      location.pathname === '/app' || location.pathname === '/app/'
        ? 'Vyora — Overview'
        : `${currentTitle} — Vyora`
    document.title = tabTitle
  }, [location.pathname, currentTitle])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setLookupOpen((prev) => !prev)
        return
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        const active = document.activeElement as HTMLElement | null
        const isTypingTarget =
          active?.tagName === 'INPUT' ||
          active?.tagName === 'TEXTAREA' ||
          active?.tagName === 'SELECT' ||
          active?.isContentEditable
        if (!isTypingTarget) {
          e.preventDefault()
          setLookupOpen(true)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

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
          className="rounded-md p-2 min-h-10 min-w-10 flex items-center justify-center text-muted-foreground hover:bg-muted/60 hover:text-foreground lg:hidden cursor-pointer transition-colors"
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
                <m.span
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
                </m.span>
              </AnimatePresence>
            </>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <m.span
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
              </m.span>
            </AnimatePresence>
          )}
        </nav>
      </div>

      {/* Concise Header Controls: Dataset Switcher + Quick Lookup + Unified User Account Menu */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {user && datasets.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Switch active dataset: ${activeDataset?.name ?? 'Dataset'}${activeDataset?.currency ? ` ${activeDataset.currency}` : ''}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 sm:px-3 py-1 min-h-8.5 max-w-41.25 sm:max-w-57.5 text-xs text-foreground-muted hover-fine:hover:border-border-strong hover-fine:hover:text-foreground transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Database className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span className="truncate font-medium text-foreground">
                {activeDataset?.name ?? 'Dataset'}
              </span>
              {activeDataset?.currency && (
                <span className="hidden lg:inline font-mono text-[10px] text-foreground-subtle shrink-0">
                  {activeDataset.currency}
                </span>
              )}
              <ChevronDown className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="w-80 bg-popover border-border-strong p-2 space-y-1 shadow-popover"
            >
              <DropdownMenuLabel className="px-2 py-1 text-[11px] font-medium text-foreground-subtle">
                Active Store Dataset
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-border" />
              {datasets.map((ds) => {
                const isSelected = ds.datasetId === activeDataset?.datasetId
                return (
                  <DropdownMenuItem
                    key={ds.datasetId}
                    onClick={() => {
                      setActiveDatasetId(ds.datasetId)
                      void queryClient.invalidateQueries({ queryKey: ['analytics'] })
                    }}
                    className="flex items-start justify-between gap-2 px-2.5 py-2 text-xs rounded-sm cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-foreground truncate">{ds.name}</span>
                        <Badge
                          variant={ds.isDemo ? 'neutral' : 'accent'}
                          className="text-[10px] py-0 px-1.5"
                        >
                          {ds.isDemo ? 'Demo' : 'Uploaded'}
                        </Badge>
                      </div>
                      <div className="font-mono text-[10px] text-foreground-muted">
                        {ds.currency} · {ds.horizonDays}d · {ds.customerCount.toLocaleString()}{' '}
                        customers
                      </div>
                    </div>
                    {isSelected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-accent mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                  </DropdownMenuItem>
                )
              })}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                onClick={() => navigate('/app/upload')}
                onPointerEnter={() => prefetchRoute('upload')}
                className="flex items-center gap-2 px-2.5 py-2 text-xs text-foreground rounded-sm cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Upload new CSV…</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate('/app/profile#workspace-datasets')}
                onPointerEnter={() => prefetchRoute('profile')}
                className="flex items-center gap-2 px-2.5 py-2 text-xs text-foreground-muted rounded-sm cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dataset settings &amp; currency</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <SimpleTooltip content="Search customers or jump to a view (/ or Ctrl+K)">
          <button
            ref={lookupTriggerRef}
            type="button"
            onClick={() => setLookupOpen(true)}
            aria-label="Open workspace lookup"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-2.5 sm:px-3 py-1 min-h-8.5 text-xs text-foreground-muted hover-fine:hover:border-border-strong hover-fine:hover:text-foreground transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Lookup</span>
            <kbd className="hidden md:inline font-mono text-[10px] text-foreground-subtle">/</kbd>
          </button>
        </SimpleTooltip>

        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-describedby="account-menu-description"
              className="flex items-center gap-2 rounded-full border border-border bg-surface p-1 min-h-9 min-w-9 md:pr-3 text-xs text-foreground hover:border-border-strong transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground text-background font-mono text-xs font-semibold">
                {userInitials}
              </div>
              <span className="text-xs font-medium max-w-30 truncate hidden md:inline">
                {rawDisplayName}
              </span>
              <span id="account-menu-description" className="sr-only">
                Account menu
              </span>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="w-72 bg-popover border-border-strong p-2 space-y-1.5 shadow-popover"
            >
              {/* User Identity */}
              <DropdownMenuLabel className="px-2 py-1.5 font-normal">
                <div className="text-xs font-medium text-foreground truncate">{rawDisplayName}</div>
                {user.email && (
                  <div className="mt-0.5 text-[11px] font-mono text-foreground-muted truncate">
                    {user.email}
                  </div>
                )}
              </DropdownMenuLabel>

              <DropdownMenuSeparator className="bg-border" />

              {/* Theme Switcher directly in Navbar Menu */}
              <div className="px-2 py-1.5 space-y-1.5">
                <span className="block text-[11px] font-medium text-foreground-subtle">
                  Appearance
                </span>
                <ThemeSwitcher variant="segmented" className="w-full justify-between" />
              </div>

              {/* Motion & Guide Preferences directly in Navbar Menu */}
              <div className="px-2 py-1 space-y-1">
                <div className="flex items-center justify-between gap-2 py-1">
                  <span className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Motion</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setReducedMotionPreference(
                        reducedMotionPreference === 'reduce' ? 'no-preference' : 'reduce',
                      )
                    }
                    className="rounded-full border border-border bg-background/70 px-2.5 py-0.5 font-mono text-[11px] text-foreground hover:border-border-strong hover:bg-primary-light/70 cursor-pointer transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {reducedMotionPreference === 'reduce' ? 'Reduced' : 'Full'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 py-1">
                  <span className="inline-flex items-center gap-1.5 text-xs text-foreground-muted">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Setup Guide</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleGuide}
                    className="rounded-full border border-border bg-background/70 px-2.5 py-0.5 font-mono text-[11px] text-foreground hover:border-border-strong hover:bg-primary-light/70 cursor-pointer transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {guideDismissed ? 'Hidden' : 'Visible'}
                  </button>
                </div>
              </div>

              <DropdownMenuSeparator className="bg-border" />

              <DropdownMenuItem
                onClick={() => navigate('/app/profile')}
                onPointerEnter={() => prefetchRoute('profile')}
                className="text-xs justify-between gap-2 text-foreground"
              >
                <span className="inline-flex items-center gap-2">
                  <UserIcon
                    className="h-3.5 w-3.5 text-current opacity-65 transition-opacity group-hover:opacity-100 group-data-highlighted:opacity-100"
                    aria-hidden="true"
                  />
                  <span>Profile &amp; Account Security</span>
                </span>
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-accent opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-data-highlighted:opacity-100"
                />
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() =>
                  sceneTransition ? sceneTransition.smoothNavigate('/') : navigate('/')
                }
                onPointerEnter={() => prefetchRoute('landing')}
                className="text-xs justify-between gap-2 text-foreground"
              >
                <span className="inline-flex items-center gap-2">
                  <Home
                    className="h-3.5 w-3.5 text-current opacity-65 transition-opacity group-hover:opacity-100 group-data-highlighted:opacity-100"
                    aria-hidden="true"
                  />
                  <span>Homepage</span>
                </span>
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-accent opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-data-highlighted:opacity-100"
                />
              </DropdownMenuItem>

              <DropdownMenuSeparator className="bg-border" />

              <DropdownMenuItem
                onClick={handleSignOut}
                className="text-xs text-destructive hover:bg-destructive/12 hover:text-destructive focus:bg-destructive/12 focus:text-destructive data-highlighted:bg-destructive/12 data-highlighted:text-destructive flex items-center gap-2"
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
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-border-strong transition-colors"
          >
            <UserIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            <span>Sign In</span>
          </Link>
        )}
      </div>

      <WorkspaceLookupDialog
        open={lookupOpen}
        onOpenChange={setLookupOpen}
        triggerRef={lookupTriggerRef}
      />
    </header>
  )
}

export default AppHeader
