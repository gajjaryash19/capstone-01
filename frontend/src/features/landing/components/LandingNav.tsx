import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { ThemeToggle } from '@/components/navigation/ThemeToggle'
import { gsap } from '@/lib/motion/gsap'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { prefersReducedMotion } from '@/lib/motion/device'
import { prefetchRoute } from '@/lib/router/prefetch'
import { ValoraLogo } from '@/components/brand/ValoraLogo'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

interface NavLinkItem {
  label: string
  href: string
}

const navLinks: NavLinkItem[] = [
  { label: 'Why Value', href: '#problem' },
  { label: 'CLV', href: '#understand-value' },
  { label: 'Behavior', href: '#retention-risk' },
  { label: 'Decisions', href: '#decisions' },
  { label: 'Platform', href: '#platform' },
]

export interface LandingNavProps {
  isRevealed?: boolean
}

export function LandingNav({ isRevealed = true }: LandingNavProps) {
  const [isScrolled, setIsScrolled] = useState(false)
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
      gsap.set(headerRef.current, { opacity: 0, y: -12 })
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
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 32)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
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
      scrollTo(href, { offset: -64 })
      setMenuOpen(false)
    }
  }

  return (
    <>
      <header
        ref={headerRef}
        data-landing-header="true"
        className={cn(
          'fixed top-0 left-0 right-0 z-50 select-none transition-[background-color,border-color,padding] duration-300',
          isScrolled
            ? 'border-b border-border/75 bg-background/85 backdrop-blur-xl py-3'
            : 'border-b border-transparent bg-transparent py-4 sm:py-5',
        )}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-12">
          {/* Primary Valora Brand Identity */}
          <Link
            to="/"
            onClick={() => {
              scrollTo(0)
              setMenuOpen(false)
            }}
            className="inline-flex items-center outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm py-0.5 transition-opacity hover:opacity-80 shrink-0"
            aria-label="Valora Home"
          >
            <ValoraLogo variant="primary" size="sm" />
          </Link>

          {/* Unboxed Architectural Navigation Links */}
          <nav
            aria-label="Story sections"
            className="hidden lg:flex items-center gap-7 text-xs font-medium tracking-[0.02em]"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => handleNavClick(e, link.href)}
                className="text-foreground-muted hover:text-foreground transition-colors whitespace-nowrap py-1"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Minimal Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle className="h-8 w-8 rounded-full" />

            {!isLoading && !user && (
              <Link
                to="/login"
                onPointerEnter={() => prefetchRoute('login')}
                className="hidden sm:inline-flex h-8 items-center px-3 text-xs font-medium text-foreground-muted hover:text-foreground transition-colors whitespace-nowrap"
              >
                Sign in
              </Link>
            )}

            <Link
              to={user ? '/app' : '/login'}
              onPointerEnter={() => prefetchRoute(user ? 'overview' : 'login')}
              className="group inline-flex h-8 items-center gap-1.5 rounded-full bg-foreground px-2.5 sm:px-4 text-[11px] sm:text-xs font-medium text-background hover:bg-accent hover:text-accent-foreground transition-colors whitespace-nowrap"
            >
              <span>{user ? 'Open App' : 'Explore Valora'}</span>
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent group-hover:bg-accent-foreground transition-colors hidden sm:inline-block"
                aria-hidden="true"
              />
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-foreground hover:bg-surface-elevated transition-colors cursor-pointer shrink-0"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={isReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={isReducedMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-background/95 backdrop-blur-xl pt-24 pb-8 px-6 lg:hidden flex flex-col justify-between overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            <nav className="flex flex-col space-y-2 border-t border-border/60 pt-4">
              {navLinks.map((link, idx) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className="flex items-center justify-between py-4 border-b border-border/50 text-xl font-medium tracking-tight text-foreground hover:text-accent transition-colors"
                >
                  <span>{link.label}</span>
                  <span className="font-mono text-xs text-foreground-subtle">0{idx + 1}</span>
                </a>
              ))}
            </nav>

            <div className="space-y-3 pt-8 border-t border-border">
              {!isLoading && !user && (
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-surface text-sm font-medium text-foreground"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background"
                  >
                    Create Account
                  </Link>
                </div>
              )}
              {user && (
                <Link
                  to="/app"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-foreground text-sm font-medium text-background"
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
