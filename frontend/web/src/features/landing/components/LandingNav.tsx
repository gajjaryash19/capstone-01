import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { m, AnimatePresence } from 'motion/react'
import { useDesktopGsap } from '../useDesktopGsap'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { prefersReducedMotion } from '@/lib/motion/device'
import { prefetchRoute } from '@/lib/router/prefetch'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'
import { ThemeSwitcher } from '@/components/navigation/ThemeToggle'
import { useAuth } from '@/context/AuthContext'
import { EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'

interface NavLinkItem {
  label: string
  href: string
}

const navLinks: NavLinkItem[] = [
  { label: 'Overview', href: '#hero-stage' },
  { label: 'Methodology', href: '#why-vyora' },
  { label: 'How It Works', href: '#workflow' },
  { label: 'Sandbox', href: '#sandbox' },
  { label: 'FAQ', href: '#retention' },
]

export interface LandingNavProps {
  isRevealed?: boolean
}

export function LandingNav({ isRevealed = true }: LandingNavProps) {
  const [isHidden, setIsHidden] = useState(false)
  const [pastHero, setPastHero] = useState(false)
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
  const gsap = useDesktopGsap()
  const { user, isLoading } = useAuth()

  useLayoutEffect(() => {
    if (!headerRef.current || !gsap) return

    if (prefersReducedMotion() || startedRevealedRef.current) {
      gsap.set(headerRef.current, { opacity: 1, y: 0, clearProps: 'transform,opacity' })
      hasAnimatedRef.current = true
      return
    }
    if (!isRevealed) {
      gsap.set(headerRef.current, { opacity: 0, y: -8 })
      return
    }
    if (hasAnimatedRef.current) return
    hasAnimatedRef.current = true

    gsap.to(headerRef.current, {
      opacity: 1,
      y: 0,
      duration: 0.6,
      delay: 0.42,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    })
  }, [gsap, isRevealed])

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
      } else if (deltaY > 6 && y > 88) {
        nextHidden = true
        if (menuOpenRef.current) setMenuOpen(false)
      } else if (deltaY < -12) {
        nextHidden = false
      }

      if (nextHidden !== hiddenState) {
        hiddenState = nextHidden
        setIsHidden(nextHidden)
      }

      const heroEl = document.getElementById('hero-stage')
      const nextPastHero = heroEl
        ? heroEl.getBoundingClientRect().bottom <= 0
        : y >= window.innerHeight
      setPastHero((prev) => (prev === nextPastHero ? prev : nextPastHero))

      // Hero is md:sticky so IntersectionObserver won't re-fire when returning above #why-vyora
      const nextSection = document.getElementById('why-vyora')
      const inHero =
        y <= 48 ||
        (nextSection
          ? nextSection.getBoundingClientRect().top > window.innerHeight * 0.45
          : y < window.innerHeight * 0.55)
      if (inHero) {
        setActiveHref((prev) => (prev === '#hero-stage' ? prev : '#hero-stage'))
      }
    }

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollState)
    }

    lastScrollYRef.current = window.scrollY
    updateScrollState()
    window.addEventListener('scroll', onScroll, { passive: true })

    const sectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const nextSection = document.getElementById('why-vyora')
              if (
                window.scrollY <= 48 ||
                (nextSection && nextSection.getBoundingClientRect().top > window.innerHeight * 0.45)
              ) {
                setActiveHref((prev) => (prev === '#hero-stage' ? prev : '#hero-stage'))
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
    const observableLinks = navLinks.filter((item) => item.href !== '#hero-stage')
    const observeSections = () => {
      if (!sectionObserver) return true
      for (const item of observableLinks) {
        if (observedIds.has(item.href)) continue
        const el = document.querySelector(item.href)
        if (el) {
          sectionObserver.observe(el)
          observedIds.add(item.href)
        }
      }
      return observedIds.size >= observableLinks.length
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

  return (
    <>
      <AnimatePresence>
        {menuOpen && (
          <m.div
            key="landing-nav-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: isReducedMotion ? 0 : 0.22 }}
            onClick={() => {
              setMenuOpen(false)
              requestAnimationFrame(() => menuTriggerRef.current?.focus())
            }}
            aria-hidden="true"
            className="fixed inset-0 z-49 bg-black/40 backdrop-blur-[2px]"
          />
        )}
      </AnimatePresence>

      <header
        ref={headerRef}
        data-landing-header="true"
        onFocusCapture={() => setIsHidden(false)}
        className="pointer-events-none fixed inset-x-0 top-0 z-50 select-none px-6 pt-[max(1rem,env(safe-area-inset-top))] sm:px-10 sm:pt-[max(1.25rem,env(safe-area-inset-top))] lg:px-14"
      >
        <m.div
          animate={
            isHidden && !menuOpen
              ? isReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -22, scale: 0.985, filter: 'blur(4px)' }
              : isReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
          }
          transition={{
            duration: isReducedMotion ? 0.14 : isHidden && !menuOpen ? 0.38 : 0.54,
            ease: isHidden && !menuOpen ? EASINGS.drawer : EASINGS.out,
          }}
          className="mx-auto flex w-full max-w-350 items-center justify-between gap-3 will-change-transform"
        >
          {/* Left: Clean Borderless Brand Wordmark */}
          <Link
            to="/"
            onClick={(e) => handleNavClick(e, '#hero-stage')}
            className={cn(
              'pointer-events-auto inline-flex shrink-0 items-center py-1 transition-opacity duration-200 hover:opacity-70 outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm',
              isHidden && !menuOpen && 'pointer-events-none',
            )}
            aria-label="Vyora Home"
          >
            <VyoraStaticLogo variant="primary" size="sm" wordmarkClassName="text-sm" />
          </Link>

          {/* Right: Sleek Minimal Floating Controls */}
          <div className="relative flex shrink-0 items-center gap-2">
            <div
              className={cn('pointer-events-auto', isHidden && !menuOpen && 'pointer-events-none')}
            >
              <ThemeSwitcher className="h-9 w-9 border border-border-strong/70 bg-background/80 backdrop-blur-md text-foreground transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:border-foreground/40 hover-fine:hover:bg-surface-elevated active:scale-[0.95]" />
            </div>

            <div
              aria-hidden={!pastHero}
              className={cn(
                'hidden sm:grid shrink-0 transition-[grid-template-columns,margin] motion-reduce:transition-none',
                pastHero
                  ? 'grid-cols-[1fr] ml-0 duration-460 ease-[cubic-bezier(0.22,1,0.36,1)]'
                  : 'grid-cols-[0fr] -ml-2 duration-320 ease-[cubic-bezier(0.32,0.72,0,1)] pointer-events-none',
              )}
            >
              <div className="min-w-0 overflow-hidden">
                <AnimatePresence initial={false}>
                  {pastHero && (
                    <m.div
                      key="nav-workspace-cta"
                      initial={
                        isReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, x: 10, scale: 0.94, filter: 'blur(3px)' }
                      }
                      animate={
                        isReducedMotion
                          ? { opacity: 1 }
                          : { opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }
                      }
                      exit={
                        isReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, x: 8, scale: 0.95, filter: 'blur(2px)' }
                      }
                      transition={{
                        duration: isReducedMotion ? 0.14 : 0.44,
                        delay: isReducedMotion ? 0 : 0.05,
                        ease: EASINGS.out,
                      }}
                      className="flex shrink-0"
                    >
                      <Link
                        to={user ? '/app' : '/login'}
                        onPointerEnter={() => (user ? prefetchApp() : prefetchAuth())}
                        onFocus={() => (user ? prefetchApp() : prefetchAuth())}
                        onClick={() => setMenuOpen(false)}
                        aria-label={user ? 'Open Workspace' : 'Try Vyora'}
                        className={cn(
                          'group pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4.5 text-xs font-medium text-primary-foreground transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.96] whitespace-nowrap outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                          isHidden && !menuOpen && 'pointer-events-none',
                        )}
                      >
                        <span>{user ? 'Open Workspace' : 'Try Vyora'}</span>
                        <m.span
                          initial={isReducedMotion ? false : { x: -3, opacity: 0 }}
                          animate={{ x: 0, opacity: 1 }}
                          transition={{
                            duration: isReducedMotion ? 0 : 0.34,
                            delay: isReducedMotion ? 0 : 0.14,
                            ease: EASINGS.out,
                          }}
                          className="inline-flex"
                        >
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </m.span>
                      </Link>
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="landing-nav-menu-panel"
              className={cn(
                'pointer-events-auto group relative inline-flex h-9 items-center justify-center gap-2.5 rounded-full border px-4 text-xs font-medium tracking-[0.04em] backdrop-blur-md transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.98] cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                menuOpen
                  ? 'border-foreground/40 bg-surface-elevated text-foreground'
                  : 'border-border-strong/70 bg-background/80 text-foreground hover-fine:hover:border-foreground/40 hover-fine:hover:bg-surface-elevated',
                isHidden && !menuOpen && 'pointer-events-none',
              )}
            >
              <span className="inline-grid items-center justify-items-center overflow-hidden h-[1.25em] leading-[1.25em]">
                <span
                  aria-hidden="true"
                  className={cn(
                    'col-start-1 row-start-1 flex h-[1.25em] items-center transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    menuOpen ? 'translate-y-[-120%] opacity-0' : 'translate-y-0 opacity-100',
                  )}
                >
                  Menu
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'col-start-1 row-start-1 flex h-[1.25em] items-center transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    menuOpen ? 'translate-y-0 opacity-100' : 'translate-y-[120%] opacity-0',
                  )}
                >
                  Close
                </span>
              </span>

              <span
                aria-hidden="true"
                className="relative inline-flex h-3 w-3 shrink-0 items-center justify-center"
              >
                <span
                  className={cn(
                    'absolute h-px w-3 bg-current transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    menuOpen ? 'translate-y-0 rotate-45' : '-translate-y-0.5',
                  )}
                />
                <span
                  className={cn(
                    'absolute h-px w-3 bg-current transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    menuOpen ? 'translate-y-0 -rotate-45' : 'translate-y-0.5',
                  )}
                />
              </span>
            </button>

            {/* Single Refined Architectural Menu Panel (Replaces 3 stacked cards) */}
            <AnimatePresence>
              {menuOpen && (
                <m.div
                  id="landing-nav-menu-panel"
                  ref={menuPanelRef}
                  role="dialog"
                  aria-label="Site Navigation"
                  initial={isReducedMotion ? false : { opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={isReducedMotion ? undefined : { opacity: 0, y: -6, scale: 0.98 }}
                  transition={{
                    duration: isReducedMotion ? 0 : 0.24,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  style={{ transformOrigin: 'top right' }}
                  className="pointer-events-auto absolute right-0 top-[calc(100%+0.75rem)] z-50 w-[min(calc(100vw-2.5rem),320px)] rounded-2xl border border-border-strong bg-surface/95 backdrop-blur-xl p-6 text-foreground shadow-popover"
                >
                  <nav aria-label="Story sections" className="divide-y divide-border/70">
                    {navLinks.map((link, idx) => {
                      const isActive = activeHref === link.href
                      return (
                        <m.a
                          key={link.href}
                          ref={idx === 0 ? firstMenuLinkRef : undefined}
                          href={link.href}
                          onClick={(e) => handleNavClick(e, link.href)}
                          aria-current={isActive ? 'location' : undefined}
                          initial={isReducedMotion ? false : { opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: isReducedMotion ? 0 : 0.3,
                            delay: isReducedMotion ? 0 : 0.04 + idx * 0.032,
                            ease: EASINGS.out,
                          }}
                          className="group flex items-baseline justify-between py-3.5 outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                        >
                          <span
                            className={cn(
                              'font-display text-xl tracking-tight transition-[color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-0.5',
                              isActive
                                ? 'text-accent'
                                : 'text-foreground hover-fine:group-hover:text-accent',
                            )}
                          >
                            {link.label}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-xs tabular-nums text-foreground-subtle"
                          >
                            0{idx + 1}
                          </span>
                        </m.a>
                      )
                    })}
                  </nav>

                  {!isLoading && (
                    <m.div
                      initial={isReducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: isReducedMotion ? 0 : 0.32,
                        delay: isReducedMotion ? 0 : 0.2,
                        ease: EASINGS.out,
                      }}
                      className="mt-5 pt-5 border-t border-border flex flex-col gap-2.5"
                    >
                      <Link
                        to={user ? '/app' : '/login'}
                        onPointerEnter={() => (user ? prefetchApp() : prefetchAuth())}
                        onFocus={() => (user ? prefetchApp() : prefetchAuth())}
                        onClick={() => setMenuOpen(false)}
                        className="group flex sm:hidden h-10 items-center justify-between rounded-full bg-primary px-4.5 text-xs font-medium text-primary-foreground transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.97]"
                      >
                        <span>{user ? 'Open Workspace' : 'Sign in'}</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </Link>

                      <Link
                        to={user ? '/app/profile' : '/signup'}
                        onPointerEnter={() =>
                          user
                            ? prefetchRoute('profile')
                            : (prefetchRoute('authLayout'), prefetchRoute('signup'))
                        }
                        onClick={() => setMenuOpen(false)}
                        className="group flex h-10 items-center justify-between rounded-full border border-border-strong bg-surface-elevated px-4.5 text-xs font-medium text-foreground transition-[background-color,border-color,color,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] sm:border-transparent sm:bg-primary sm:text-primary-foreground hover-fine:hover:border-accent hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.97]"
                      >
                        <span>{user ? 'Profile & Settings' : 'Create Account'}</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </m.div>
                  )}
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </m.div>
      </header>
    </>
  )
}

export default LandingNav
