import { useState, useEffect, useRef, useCallback, Suspense } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AppSidebar } from '@/components/navigation/AppSidebar'
import { AppHeader } from '@/components/navigation/AppHeader'
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary'
import { LoadingState } from '@/components/feedback/LoadingState'
import { FloatingScrollIndicator } from '@/components/ui/FloatingScrollIndicator'
import { EASINGS, DURATION } from '@/styles/motion'
import { prefetchWorkspaceRoutes } from '@/lib/router/prefetch'

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const [prevPathname, setPrevPathname] = useState(location.pathname)
  const mainRef = useRef<HTMLElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const mobileTriggerRef = useRef<HTMLButtonElement>(null)
  const shouldReduceMotion = useReducedMotion()

  if (location.pathname !== prevPathname) {
    setPrevPathname(location.pathname)
    if (mobileOpen) {
      setMobileOpen(false)
    }
  }

  const closeMobileDrawer = useCallback((restoreFocus = false) => {
    setMobileOpen(false)
    if (restoreFocus) {
      requestAnimationFrame(() => {
        mobileTriggerRef.current?.focus()
      })
    }
  }, [])

  useEffect(() => {
    prefetchWorkspaceRoutes()
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen) {
        closeMobileDrawer(true)
      } else if (e.key === 'Tab' && mobileOpen && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
          ),
        )
        if (!focusables.length) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setCollapsed((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen, closeMobileDrawer])

  useEffect(() => {
    if (mobileOpen) {
      requestAnimationFrame(() => {
        drawerRef.current?.querySelector<HTMLElement>('[aria-label="Close navigation"]')?.focus()
      })
    }
  }, [mobileOpen])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  useEffect(() => {
    document.documentElement.classList.add('overflow-hidden')
    document.body.classList.add('overflow-hidden')
    return () => {
      document.documentElement.classList.remove('overflow-hidden')
      document.body.classList.remove('overflow-hidden')
    }
  }, [])

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [location.pathname])

  return (
    <div
      data-workspace="true"
      className="flex h-screen overflow-hidden bg-background text-foreground antialiased selection:bg-foreground selection:text-background"
    >
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Persistent Collapsible Sidebar */}
      <div className="hidden lg:flex lg:shrink-0">
        <AppSidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((prev) => !prev)} />
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            id="mobile-nav-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation Menu"
            className="fixed inset-0 z-50 flex lg:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: shouldReduceMotion ? 0.01 : 0.36,
                ease: EASINGS.drawer,
              }}
              className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
              onClick={() => closeMobileDrawer(true)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{
                duration: shouldReduceMotion ? 0.01 : DURATION.drawer,
                ease: EASINGS.drawer,
              }}
              className="relative z-50 flex w-64 max-w-[82vw] flex-col overscroll-contain will-change-transform"
            >
              <AppSidebar
                isMobile
                collapsed={false}
                onCloseMobile={() => closeMobileDrawer(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Shell */}
      <div
        className="flex flex-1 flex-col overflow-hidden min-w-0"
        inert={mobileOpen ? true : undefined}
      >
        <AppHeader
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          mobileTriggerRef={mobileTriggerRef}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
          onToggleMobile={() => setMobileOpen((prev) => !prev)}
        />
        <main
          id="workspace-main"
          tabIndex={-1}
          ref={mainRef}
          className="vyora-scrollbar-hidden relative flex-1 overflow-y-auto overflow-x-hidden bg-background p-4 sm:p-6 lg:p-8 scroll-smooth focus-visible:outline-2 focus-visible:outline-ring"
        >
          <FloatingScrollIndicator
            containerRef={mainRef}
            className="top-[calc(50%+1.75rem)]"
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{
                duration: shouldReduceMotion ? 0.01 : DURATION.normal,
                ease: EASINGS.out,
              }}
              className="mx-auto max-w-[1440px]"
            >
              <ErrorBoundary>
                <Suspense fallback={<LoadingState message="Loading module…" className="h-64" />}>
                  <Outlet />
                </Suspense>
              </ErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  )
}

export default AppLayout
