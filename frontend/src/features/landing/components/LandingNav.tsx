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
      if (e.key === 'Escape' && menuOpen) {
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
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
        className="pointer-events-none fixed inset-x-0 top-0 z-50 select-none px-3.5 pt-3.5 sm:px-6 sm:pt-4"
      >
        <div
          className={cn(
            'pointer-events-auto relative mx-auto flex h-12 max-w-[980px] items-center justify-between gap-2 rounded-full border transition-all duration-300 lg:grid lg:grid-cols-[1fr_auto_1fr]',
            'px-3.5 sm:px-4',
            isScrolled
              ? 'border-border-strong bg-surface/95 shadow-lg backdrop-blur-2xl'
              : 'border-border/75 bg-surface/75 backdrop-blur-xl',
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
                  initial={
                    isReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 0, width: 0, scale: 0.92, marginLeft: 0 }
                  }
                  animate={{ opacity: 1, width: 'auto', scale: 1 }}
                  exit={isReducedMotion ? { opacity: 0 } : { opacity: 0, width: 0, scale: 0.92 }}
                  transition={{
                    duration: isReducedMotion ? 0 : 0.28,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="flex items-center overflow-hidden"
                >
                  <Link
                    to={user ? '/app' : '/login'}
                    viewTransition
                    onPointerEnter={() => (user ? prefetchApp() : prefetchAuth())}
                    onFocus={() => (user ? prefetchApp() : prefetchAuth())}
                    className="group inline-flex h-8 items-center gap-2 rounded-full bg-foreground px-3.5 sm:pl-3.5 sm:pr-1.5 text-xs font-medium text-background transition-colors duration-200 hover:bg-accent hover:text-accent-foreground whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{user ? 'Open App' : 'Explore Vyora'}</span>
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-background group-hover:text-foreground"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="inline-flex lg:hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors hover:bg-surface-hover cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={isReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={isReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: isReducedMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-40 flex flex-col justify-between overflow-y-auto bg-background/95 px-5 pt-24 pb-8 backdrop-blur-xl lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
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
