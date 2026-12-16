import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { ThemeToggle } from '@/components/navigation/ThemeToggle'
import { gsap } from '@/lib/motion/gsap'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { prefersReducedMotion } from '@/lib/motion/device'
import { prefetchRoute } from '@/lib/router/prefetch'
import { VyoraLogo } from '@/components/brand/VyoraLogo'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

interface NavLinkItem {
  label: string
  href: string
}

const navLinks: NavLinkItem[] = [
  { label: 'Why Value', href: '#problem' },
  { label: 'Forecast', href: '#understand-value' },
  { label: 'Platform', href: '#platform' },
  { label: 'Decisions', href: '#decisions' },
  { label: 'Behavior', href: '#retention-risk' },
]

export interface LandingNavProps {
  isRevealed?: boolean
}

export function LandingNav({ isRevealed = true }: LandingNavProps) {
  const [isScrolled, setIsScrolled] = useState(false)
  const [showNavCta, setShowNavCta] = useState(false)
  const [activeHref, setActiveHref] = useState<string>('')
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const menuDialogRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const closeDialogBtnRef = useRef<HTMLButtonElement>(null)
  const hasAnimatedRef = useRef(false)
  const startedRevealedRef = useRef(isRevealed)
  const { scrollTo, isReducedMotion } = useSmoothScroll()
  const { user, isLoading } = useAuth()

  useLayoutEffect(() => {
    if (!headerRef.current) return

    if (prefersReducedMotion() || startedRevealedRef.current) {
      gsap.set(headerRef.current, { opacity: 1, y: 0, clearProps: 'transform,opacity' })
      hasAnimatedRef.current = true
      return
    }
    if (!isRevealed) {
      gsap.set(headerRef.current, { opacity: 0, y: -14 })
      return
    }
    if (hasAnimatedRef.current) return
    hasAnimatedRef.current = true

    gsap.to(headerRef.current, {
      opacity: 1,
      y: 0,
      duration: 0.52,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    })
  }, [isRevealed])

  useEffect(() => {
    let rafId = 0

    const updateScrollState = () => {
      rafId = 0
      const y = window.scrollY
      setIsScrolled(y > 24)

      const secondSection = document.querySelector('#problem')
      if (secondSection instanceof HTMLElement) {
        const rect = secondSection.getBoundingClientRect()
        setShowNavCta(rect.top <= window.innerHeight * 0.55)
      } else {
        setShowNavCta(y > window.innerHeight * 0.6)
      }

      const offsetY = y + 160
      let current = ''
      for (const item of navLinks) {
        const el = document.querySelector(item.href)
        if (el instanceof HTMLElement && el.offsetTop <= offsetY) {
          current = item.href
        }
      }
      setActiveHref(current)
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScrollState)
      }
    }

    updateScrollState()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!menuOpen) return
      if (e.key === 'Escape') {
        setMenuOpen(false)
        requestAnimationFrame(() => menuTriggerRef.current?.focus())
        return
      }
      if (e.key === 'Tab' && menuDialogRef.current) {
        const focusables = Array.from(
          menuDialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    if (menuOpen) {
      requestAnimationFrame(() => closeDialogBtnRef.current?.focus())
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith('#')) {
      e.preventDefault()
      scrollTo(href, { offset: -76 })
      setActiveHref(href)
      setMenuOpen(false)
    }
  }

  const prefetchAuth = () => {
    prefetchRoute('authLayout')
    prefetchRoute('login')
  }

  const prefetchApp = () => {
    prefetchRoute('appLayout')
    prefetchRoute('overview')
  }

  return (
    <>
      <header
        ref={headerRef}
        data-landing-header="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 select-none px-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-6 sm:pt-[max(1rem,env(safe-area-inset-top))]"
      >
        <div
          className={cn(
            'pointer-events-auto relative mx-auto flex h-12 max-w-[980px] items-center justify-between gap-2 rounded-full border transition-[background-color,border-color,box-shadow] duration-300 lg:grid lg:grid-cols-[1fr_auto_1fr]',
            'px-3.5 sm:px-4',
            isScrolled
              ? 'border-border-strong bg-surface shadow-sm'
              : 'border-border bg-surface/95',
          )}
        >
          {/* Brand Identity */}
          <Link
            to="/"
            onClick={() => {
              scrollTo(0)
              setActiveHref('')
              setMenuOpen(false)
            }}
            className="inline-flex shrink-0 items-center justify-self-start rounded-full px-1.5 py-1 transition-opacity hover:opacity-80 outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Vyora Home"
          >
            <VyoraLogo variant="primary" size="sm" />
          </Link>

          {/* Center Navigation Links */}
          <nav
            aria-label="Story sections"
            className="hidden lg:flex items-center justify-self-center gap-0.5"
          >
            {navLinks.map((link) => {
              const isActive = activeHref === link.href
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  aria-current={isActive ? 'location' : undefined}
                  className={cn(
                    'relative rounded-full px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-200 outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                    isActive
                      ? 'text-foreground'
                      : 'text-foreground-muted hover:bg-surface-hover/60 hover:text-foreground',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="landing-nav-pill"
                      transition={
                        isReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 380, damping: 32 }
                      }
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border border-border/80 bg-background/80 shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </a>
              )
            })}
          </nav>

          {/* Action Cluster */}
          <div className="flex shrink-0 items-center justify-self-end gap-1.5 sm:gap-2">
            <ThemeToggle className="h-8 w-8 rounded-full" />

            {!isLoading && !user && (
              <Link
                to="/login"
                viewTransition
                onPointerEnter={prefetchAuth}
                onFocus={prefetchAuth}
                className="hidden sm:inline-flex h-8 items-center rounded-full px-3 text-xs font-medium text-foreground-muted transition-colors hover:bg-surface-hover hover:text-foreground whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in
              </Link>
            )}

            <AnimatePresence initial={false}>
              {showNavCta && (
                <motion.div
                  initial={isReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={isReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={{
                    duration: isReducedMotion ? 0 : 0.18,
                    ease: [0.23, 1, 0.32, 1],
                  }}
                  className="flex items-center origin-right"
                >
                  <Link
                    to={user ? '/app' : '/login'}
                    viewTransition
                    onPointerEnter={() => (user ? prefetchApp() : prefetchAuth())}
                    onFocus={() => (user ? prefetchApp() : prefetchAuth())}
                    className="group inline-flex h-8 items-center gap-2 rounded-full bg-foreground px-3.5 sm:pl-3.5 sm:pr-1.5 text-xs font-medium text-background transition-colors duration-200 hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.98] whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{user ? 'Open App' : 'Explore Vyora'}</span>
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform duration-200 hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:bg-background hover-fine:group-hover:text-foreground"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="inline-flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors hover-fine:hover:bg-surface-hover cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {menuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            ref={menuDialogRef}
            initial={isReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={isReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: isReducedMotion ? 0 : 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="fixed inset-0 z-50 flex flex-col justify-between overflow-y-auto overscroll-contain bg-background/98 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            <div className="flex items-center justify-between pb-4">
              <VyoraLogo variant="primary" size="sm" />
              <button
                ref={closeDialogBtnRef}
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  requestAnimationFrame(() => menuTriggerRef.current?.focus())
                }}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors hover:bg-surface-hover cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex flex-col space-y-1 border-t border-border/60 pt-4">
              {navLinks.map((link, idx) => {
                const isActive = activeHref === link.href
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link.href)}
                    className={cn(
                      'flex items-center justify-between border-b border-border/50 py-4 font-display text-2xl font-medium tracking-tight transition-colors',
                      isActive ? 'text-accent' : 'text-foreground hover:text-accent',
                    )}
                  >
                    <span>{link.label}</span>
                    <span className="font-mono text-xs text-foreground-subtle">0{idx + 1}</span>
                  </a>
                )
              })}
            </nav>

            <div className="space-y-3 border-t border-border pt-8">
              {!isLoading && !user && (
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/login"
                    viewTransition
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    viewTransition
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    Create Account
                  </Link>
                </div>
              )}
              {user && (
                <Link
                  to="/app"
                  viewTransition
                  onClick={() => setMenuOpen(false)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-foreground text-sm font-medium text-background transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  <span>Open Dashboard</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default LandingNav
