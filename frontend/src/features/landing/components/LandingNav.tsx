import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { m, AnimatePresence } from 'motion/react'
import { gsap } from '@/lib/motion/gsap'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { prefersReducedMotion } from '@/lib/motion/device'
import { prefetchRoute } from '@/lib/router/prefetch'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'
import { ThemeSwitcher } from '@/components/navigation/ThemeToggle'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

interface NavLinkItem {
  label: string
  href: string
}

const navLinks: NavLinkItem[] = [
  { label: 'Overview', href: '#hero-stage' },
  { label: 'Methodology', href: '#why-vyora' },
  { label: 'Architecture', href: '#workflow' },
  { label: 'Sandbox', href: '#sandbox' },
  { label: 'Retention', href: '#retention' },
]

export interface LandingNavProps {
  isRevealed?: boolean
}

export function LandingNav({ isRevealed = true }: LandingNavProps) {
  const [isHidden, setIsHidden] = useState(false)
  const [activeHref, setActiveHref] = useState<string>('#hero-stage')
  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const menuPanelRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const firstMenuLinkRef = useRef<HTMLAnchorElement>(null)
  const hasAnimatedRef = useRef(false)
  const startedRevealedRef = useRef(isRevealed)
  const lastScrollYRef = useRef(0)
  const menuOpenRef = useRef(menuOpen)

  useEffect(() => {
    menuOpenRef.current = menuOpen
  }, [menuOpen])

  const { scrollTo, isReducedMotion } = useSmoothScroll()
  const { user, isLoading } = useAuth()
  const { resolvedTheme } = useTheme()

  useLayoutEffect(() => {
    if (!headerRef.current) return

    if (prefersReducedMotion() || startedRevealedRef.current) {
      gsap.set(headerRef.current, { opacity: 1, y: 0, clearProps: 'transform,opacity' })
      hasAnimatedRef.current = true
      return
    }
    if (!isRevealed) {
      gsap.set(headerRef.current, { y: -8 })
      return
    }
    if (hasAnimatedRef.current) return
    hasAnimatedRef.current = true

    gsap.to(headerRef.current, {
      y: 0,
      duration: 0.45,
      ease: 'vyoraEditorial',
      clearProps: 'transform',
    })
  }, [isRevealed])

  useEffect(() => {
    let rafId = 0
    let hiddenState = false

    const updateScrollState = () => {
      rafId = 0
      const y = window.scrollY
      const deltaY = y - lastScrollYRef.current
      lastScrollYRef.current = y

      let nextHidden = hiddenState
      if (y <= 48) {
        nextHidden = false
      } else if (deltaY > 6 && y > 72) {
        nextHidden = true
        if (menuOpenRef.current) {
          setMenuOpen(false)
        }
      } else if (deltaY < -12) {
        nextHidden = false
      }

      if (nextHidden !== hiddenState) {
        hiddenState = nextHidden
        setIsHidden(nextHidden)
      }
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateScrollState)
      }
    }

    lastScrollYRef.current = window.scrollY
    updateScrollState()
    window.addEventListener('scroll', onScroll, { passive: true })

    // Observe active section without querying DOM rects inside every scroll frame
    const sectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              if (window.scrollY < 48) {
                setActiveHref('#hero-stage')
                return
              }
              for (const entry of entries) {
                if (
                  entry.isIntersecting &&
                  entry.target instanceof HTMLElement &&
                  entry.target.id
                ) {
                  setActiveHref(`#${entry.target.id}`)
                }
              }
            },
            { rootMargin: '-32% 0px -58% 0px', threshold: 0 },
          )
        : null

    const observedIds = new Set<string>()
    const observeSections = () => {
      if (!sectionObserver) return true
      for (const item of navLinks) {
        if (observedIds.has(item.href)) continue
        const el = document.querySelector(item.href)
        if (el) {
          sectionObserver.observe(el)
          observedIds.add(item.href)
        }
      }
      return observedIds.size >= navLinks.length
    }

    let domObserver: MutationObserver | null = null
    if (sectionObserver && !observeSections() && typeof MutationObserver !== 'undefined') {
      domObserver = new MutationObserver(() => {
        if (observeSections()) {
          domObserver?.disconnect()
          domObserver = null
        }
      })
      domObserver.observe(document.body, { childList: true, subtree: true })
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      domObserver?.disconnect()
      sectionObserver?.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!menuOpen) return

    requestAnimationFrame(() => firstMenuLinkRef.current?.focus())

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        requestAnimationFrame(() => menuTriggerRef.current?.focus())
        return
      }
      if (e.key === 'Tab') {
        const scopeElements: HTMLElement[] = []
        if (menuTriggerRef.current) scopeElements.push(menuTriggerRef.current)
        if (menuPanelRef.current) {
          scopeElements.push(
            ...Array.from(
              menuPanelRef.current.querySelectorAll<HTMLElement>(
                'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
              ),
            ),
          )
        }
        if (!scopeElements.length) return
        const first = scopeElements[0]
        const last = scopeElements[scopeElements.length - 1]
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

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === '#hero-stage') {
      e.preventDefault()
      scrollTo(0)
      setActiveHref('#hero-stage')
      setMenuOpen(false)
      return
    }
    if (href.startsWith('#')) {
      e.preventDefault()
      scrollTo(href, { offset: -24 })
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

  const prefetchUpload = () => {
    prefetchRoute('appLayout')
    prefetchRoute('upload')
  }

  const cardMotion = (delay: number) => ({
    initial: isReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: isReducedMotion ? { opacity: 0 } : { opacity: 0, y: -5, scale: 0.97 },
    transition: {
      duration: isReducedMotion ? 0 : 0.22,
      delay: isReducedMotion ? 0 : delay,
      ease: [0.23, 1, 0.32, 1] as const,
    },
  })

  const rawName =
    typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name
      : user?.email?.split('@')[0]
  const firstName = rawName ? rawName.trim().split(/\s+/)[0] : 'Workspace'

  return (
    <>
      <AnimatePresence>
        {menuOpen && (
          <m.div
            key="landing-nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: isReducedMotion ? 0 : 0.2 }}
            onClick={() => {
              setMenuOpen(false)
              requestAnimationFrame(() => menuTriggerRef.current?.focus())
            }}
            aria-hidden="true"
            className="fixed inset-0 z-[49] bg-black/45"
          />
        )}
      </AnimatePresence>

      <header
        ref={headerRef}
        data-landing-header="true"
        onFocusCapture={() => setIsHidden(false)}
        className={cn(
          'pointer-events-none fixed inset-x-0 top-0 z-50 select-none px-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-7 sm:pt-[max(1.25rem,env(safe-area-inset-top))]',
          'transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          isHidden && !menuOpen
            ? '-translate-y-[calc(100%+1.5rem)] opacity-0'
            : 'translate-y-0 opacity-100',
        )}
      >
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-2">
          {/* Left: Only Borderless Logo */}
          <Link
            to="/"
            onClick={(e) => {
              e.preventDefault()
              scrollTo(0)
              setActiveHref('#hero-stage')
              setMenuOpen(false)
            }}
            className={cn(
              'pointer-events-auto inline-flex shrink-0 items-center rounded-md py-1.5 pr-1 sm:pr-2 transition-opacity hover:opacity-75 outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
              isHidden && !menuOpen && 'pointer-events-none',
            )}
            aria-label="Vyora Home"
          >
            <VyoraStaticLogo
              variant="primary"
              size="sm"
              wordmarkClassName="text-xs sm:text-[13px]"
            />
          </Link>

          {/* Right: Chapter Progress + Theme Toggle + Primary CTA + MENU Pill */}
          <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span
              aria-hidden="true"
              className="hidden md:inline-flex h-9 sm:h-10 items-center gap-2 rounded-full border border-border bg-surface/90 px-3.5 font-mono text-[11px] tabular-nums text-foreground-muted"
            >
              <span className="text-accent">
                0{Math.max(1, navLinks.findIndex((item) => item.href === activeHref) + 1)}
              </span>
              <span className="text-border-strong">/</span>
              <span>0{navLinks.length}</span>
            </span>

            <div
              className={cn('pointer-events-auto', isHidden && !menuOpen && 'pointer-events-none')}
            >
              <ThemeSwitcher className="h-9 w-9 sm:h-10 sm:w-10 border border-border-strong bg-surface-elevated/95 text-foreground shadow-xs hover-fine:hover:border-accent/60 hover-fine:hover:bg-surface-hover" />
            </div>

            <Link
              to={user ? '/app' : '/login'}
              onPointerEnter={() => (user ? prefetchApp() : prefetchAuth())}
              onFocus={() => (user ? prefetchApp() : prefetchAuth())}
              onClick={() => setMenuOpen(false)}
              aria-label={user ? 'Open Workspace' : 'Try Vyora'}
              className={cn(
                'pointer-events-auto group inline-flex h-9 sm:h-10 items-center gap-2 sm:gap-2.5 rounded-full bg-primary px-3 sm:px-5 text-[11px] font-medium uppercase tracking-[0.06em] text-primary-foreground shadow-xs transition-[background-color,color,transform] duration-200 hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.98] whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                isHidden && !menuOpen && 'pointer-events-none',
              )}
            >
              <span className="sm:hidden">{user ? 'App' : 'Try'}</span>
              <span className="hidden sm:inline">{user ? 'Open Workspace' : 'Try Vyora'}</span>
              <span
                aria-hidden="true"
                className={cn(
                  'h-1.5 w-1.5 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-125',
                  resolvedTheme === 'dark' ? 'bg-[#3350c4]' : 'bg-[#a4b7ff]',
                )}
              />
            </Link>

            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="landing-nav-menu-cards"
              className={cn(
                'pointer-events-auto group relative inline-flex h-9 sm:h-10 items-center gap-2 sm:gap-2.5 rounded-full border px-3 sm:px-4.5 text-[11px] font-medium uppercase tracking-[0.06em] transition-[background-color,border-color,color,box-shadow,transform] duration-200 active:scale-[0.98] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                menuOpen
                  ? 'border-border-strong bg-surface-elevated text-foreground shadow-md'
                  : 'border-border bg-surface text-foreground shadow-xs hover-fine:hover:border-border-strong hover-fine:hover:bg-surface-elevated hover-fine:hover:shadow-sm',
                isHidden && !menuOpen && 'pointer-events-none',
              )}
            >
              <span className="relative inline-flex h-[1.25em] overflow-hidden leading-[1.25em]">
                <span
                  aria-hidden="true"
                  className={cn(
                    'block transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    menuOpen ? '-translate-y-full' : 'translate-y-0 group-hover:-translate-y-[10%]',
                  )}
                >
                  MENU
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-0 top-0 block transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    menuOpen ? 'translate-y-0' : 'translate-y-full',
                  )}
                >
                  CLOSE
                </span>
              </span>

              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex h-3.5 w-3.5 items-center justify-center gap-[3px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                  menuOpen ? 'rotate-90' : 'rotate-0 hover-fine:group-hover:rotate-90',
                )}
              >
                <span className="h-[3.5px] w-[3.5px] rounded-full bg-current" />
                <span className="h-[3.5px] w-[3.5px] rounded-full bg-current" />
              </span>
            </button>

            {/* Stacked 3-Card Modular Popover Menu */}
            <AnimatePresence>
              {menuOpen && (
                <div
                  id="landing-nav-menu-cards"
                  ref={menuPanelRef}
                  role="dialog"
                  aria-label="Site Navigation"
                  className="pointer-events-auto absolute right-0 top-[calc(100%+0.625rem)] z-50 flex w-[calc(100vw-2rem)] sm:w-[320px] max-w-[360px] origin-top-right flex-col gap-2.5"
                >
                  {/* Card 1: Section Links with Active Accent Indicator */}
                  <m.nav
                    aria-label="Story sections"
                    {...cardMotion(0)}
                    className="rounded-2xl border border-border-strong bg-surface-elevated p-2.5 text-foreground shadow-popover"
                  >
                    <div
                      aria-hidden="true"
                      className="mb-1.5 flex items-center justify-between border-b border-border/70 px-3.5 pb-2 pt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-subtle"
                    >
                      <span>Chapters</span>
                      <span className="tabular-nums text-foreground-muted">
                        0{Math.max(1, navLinks.findIndex((item) => item.href === activeHref) + 1)} /
                        0{navLinks.length}
                      </span>
                    </div>
                    <ul className="flex flex-col gap-0.5">
                      {navLinks.map((link, idx) => {
                        const isActive = activeHref === link.href
                        return (
                          <li key={link.href}>
                            <a
                              ref={idx === 0 ? firstMenuLinkRef : undefined}
                              href={link.href}
                              onClick={(e) => handleNavClick(e, link.href)}
                              aria-current={isActive ? 'location' : undefined}
                              className={cn(
                                'group flex min-h-11 items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-medium uppercase tracking-[0.06em] transition-colors duration-150 outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                                isActive
                                  ? 'bg-surface-hover text-foreground'
                                  : 'text-foreground-muted hover:bg-surface-hover/65 hover:text-foreground',
                              )}
                            >
                              <span className="flex items-center gap-2.5 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none group-hover:translate-x-1">
                                <span
                                  aria-hidden="true"
                                  className="font-mono text-[10px] text-foreground-subtle tabular-nums"
                                >
                                  0{idx + 1}
                                </span>
                                <span>{link.label}</span>
                              </span>
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'h-1.5 w-1.5 rounded-full transition-all duration-200',
                                  isActive
                                    ? 'scale-100 bg-accent opacity-100'
                                    : 'scale-50 bg-accent opacity-0 group-hover:scale-100 group-hover:opacity-65',
                                )}
                              />
                            </a>
                          </li>
                        )
                      })}
                    </ul>
                  </m.nav>

                  {/* Card 2: Account Access / Quick Workspace Controls */}
                  <m.div
                    {...cardMotion(0.045)}
                    className="rounded-2xl border border-border-strong bg-surface-elevated p-5 text-foreground shadow-popover"
                  >
                    <p className="font-display text-base font-medium leading-snug tracking-tight text-foreground">
                      {user ? `Signed in · ${firstName}` : 'Customer Revenue Workspace'}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                      {user
                        ? 'Jump straight to portfolio forecasts or account security.'
                        : 'Upload transaction CSVs and inspect 90-day holdout accuracy.'}
                    </p>
                    <Link
                      to={user ? '/app' : '/login'}
                      onPointerEnter={() => (user ? prefetchApp() : prefetchAuth())}
                      onFocus={() => (user ? prefetchApp() : prefetchAuth())}
                      onClick={() => setMenuOpen(false)}
                      className="group mt-3.5 flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-medium text-foreground transition-colors duration-150 hover:border-border-strong hover:bg-surface-hover outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span>{user ? 'Open Dashboard' : 'Sign in to Workspace'}</span>
                      <ArrowRight
                        className="h-4 w-4 text-foreground transition-transform duration-200 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                    {!isLoading && (
                      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs">
                        <span className="text-foreground-muted">
                          {user ? 'Account controls' : 'New to Vyora?'}
                        </span>
                        <Link
                          to={user ? '/app/profile' : '/signup'}
                          onPointerEnter={() =>
                            user
                              ? prefetchRoute('profile')
                              : (prefetchRoute('authLayout'), prefetchRoute('signup'))
                          }
                          onClick={() => setMenuOpen(false)}
                          className="font-medium text-accent transition-colors hover:underline outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {user ? 'Profile & Security' : 'Create Account'}
                        </Link>
                      </div>
                    )}
                  </m.div>

                  {/* Card 3: Contrast Spotlight Action */}
                  <m.div {...cardMotion(0.09)} data-contrast="dark">
                    {user ? (
                      <Link
                        to="/app/upload"
                        onPointerEnter={prefetchUpload}
                        onFocus={prefetchUpload}
                        onClick={() => setMenuOpen(false)}
                        className="group flex items-center justify-between rounded-2xl border border-border-strong bg-surface px-5 py-4 text-foreground shadow-popover transition-colors duration-200 hover-fine:hover:border-accent/50 hover-fine:hover:bg-surface-elevated outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex items-center gap-3">
                          <VyoraStaticLogo variant="symbol" size="sm" tone="dark" />
                          <span className="text-xs font-medium uppercase tracking-[0.12em]">
                            Upload Orders CSV
                          </span>
                        </span>
                        <ArrowUpRight
                          className="h-4 w-4 text-accent transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    ) : (
                      <a
                        href="#sandbox"
                        onClick={(e) => handleNavClick(e, '#sandbox')}
                        className="group flex items-center justify-between rounded-2xl border border-border-strong bg-surface px-5 py-4 text-foreground shadow-popover transition-colors duration-200 hover-fine:hover:border-accent/50 hover-fine:hover:bg-surface-elevated outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex items-center gap-3">
                          <VyoraStaticLogo variant="symbol" size="sm" tone="dark" />
                          <span className="text-xs font-medium uppercase tracking-[0.12em]">
                            Live Cohort Sandbox
                          </span>
                        </span>
                        <ArrowRight
                          className="h-4 w-4 text-accent transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </a>
                    )}
                  </m.div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>
    </>
  )
}

export default LandingNav
