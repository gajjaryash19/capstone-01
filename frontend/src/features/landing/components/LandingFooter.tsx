import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { VyoraLogo } from '@/components/brand/VyoraLogo'

const GITHUB_REPO_URL = 'https://github.com/gajjaryash19/capstone-01'

interface PlatformLinkItem {
  label: string
  to: string
  prefetchKey: 'overview' | 'customers' | 'predictions' | 'evaluation'
}

const PLATFORM_LINKS: PlatformLinkItem[] = [
  { label: 'Dashboard', to: '/app', prefetchKey: 'overview' },
  { label: 'Customer Intelligence', to: '/app/customers', prefetchKey: 'customers' },
  { label: 'Predictions', to: '/app/predictions', prefetchKey: 'predictions' },
  { label: 'Model Evaluation', to: '/app/evaluation', prefetchKey: 'evaluation' },
]

const EXPLORE_LINKS = [
  { label: 'About Vyora', href: '#hero-stage' },
  { label: 'Features', href: '#platform' },
  { label: 'Signals', href: '#understand-value' },
] as const

const navLinkClass =
  'group relative inline-flex items-center gap-1.5 text-sm text-foreground transition-colors duration-200 hover-fine:hover:text-accent after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-accent after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:after:scale-x-100 rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:text-accent'

/**
 * Full-section architectural closing finale integrating the conversion banner,
 * navigation directory, interactive oversized wordmark, and copyright footer into one
 * cohesive full-viewport band.
 */
export function LandingFooter() {
  const footerRef = useRef<HTMLElement>(null)
  const ctaHeadingRef = useRef<HTMLHeadingElement>(null)
  const ctaActionsRef = useRef<HTMLDivElement>(null)
  const ctaLinkRef = useRef<HTMLAnchorElement>(null)
  const columnsRef = useRef<HTMLDivElement>(null)
  const signatureRef = useRef<HTMLDivElement>(null)
  const bottomBarRef = useRef<HTMLDivElement>(null)
  const { scrollTo } = useSmoothScroll()
  const { user } = useAuth()

  const currentYear = new Date().getFullYear()
  const targetHref = user ? '/app' : '/login'

  const prefetchTarget = () => {
    if (user) {
      prefetchRoute('appLayout')
      prefetchRoute('overview')
    } else {
      prefetchRoute('authLayout')
      prefetchRoute('login')
    }
  }

  useGsapAnimation(
    () => {
      if (!footerRef.current || prefersReducedMotion()) return

      if (ctaHeadingRef.current) {
        revealClipHeading(ctaHeadingRef.current, {
          duration: 0.78,
          scrollTrigger: {
            trigger: ctaHeadingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      if (ctaActionsRef.current) {
        gsap.from(ctaActionsRef.current, {
          opacity: 0,
          y: 16,
          duration: 0.6,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 82%',
            once: true,
          },
        })
      }

      if (columnsRef.current) {
        gsap.from(columnsRef.current.children, {
          opacity: 0,
          y: 16,
          duration: 0.6,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: columnsRef.current,
            start: 'top 88%',
            once: true,
          },
        })
      }

      if (signatureRef.current) {
        revealClipHeading(signatureRef.current, {
          duration: 0.85,
          y: 28,
          scrollTrigger: {
            trigger: signatureRef.current,
            start: 'top 88%',
            once: true,
          },
        })
      }

      if (bottomBarRef.current) {
        gsap.from(bottomBarRef.current, {
          opacity: 0,
          y: 10,
          duration: 0.55,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 62%',
            once: true,
          },
        })
      }
    },
    { scope: footerRef },
  )

  useEffect(() => {
    const cta = ctaLinkRef.current
    if (!cta || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(cta, 'x', { duration: 0.35, ease: 'power3.out' })
    const yTo = gsap.quickTo(cta, 'y', { duration: 0.35, ease: 'power3.out' })

    const onMove = (e: MouseEvent) => {
      const rect = cta.getBoundingClientRect()
      xTo((e.clientX - (rect.left + rect.width / 2)) * 0.16)
      yTo((e.clientY - (rect.top + rect.height / 2)) * 0.2)
    }
    const onLeave = () => {
      xTo(0)
      yTo(0)
    }

    cta.addEventListener('mousemove', onMove)
    cta.addEventListener('mouseleave', onLeave)
    return () => {
      cta.removeEventListener('mousemove', onMove)
      cta.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  useEffect(() => {
    const footerEl = footerRef.current
    if (!footerEl) return

    footerEl.style.setProperty('--glow-x', '50%')
    footerEl.style.setProperty('--glow-y', '94%')

    if (prefersReducedMotion() || isTouchOrMobileDevice()) return

    let rafId = 0
    let targetX = 50
    let currentX = 50
    let isRunning = false

    const tick = () => {
      currentX += (targetX - currentX) * 0.1
      footerEl.style.setProperty('--glow-x', `${currentX.toFixed(2)}%`)
      if (Math.abs(targetX - currentX) < 0.08) {
        isRunning = false
        rafId = 0
        return
      }
      rafId = window.requestAnimationFrame(tick)
    }

    const startLoop = () => {
      if (!isRunning) {
        isRunning = true
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handlePointerMove = (e: PointerEvent) => {
      const rect = footerEl.getBoundingClientRect()
      if (rect.width <= 0) return
      targetX = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100))
      startLoop()
    }

    const handlePointerLeave = () => {
      targetX = 50
      startLoop()
    }

    footerEl.addEventListener('pointermove', handlePointerMove, { passive: true })
    footerEl.addEventListener('pointerleave', handlePointerLeave)
    return () => {
      footerEl.removeEventListener('pointermove', handlePointerMove)
      footerEl.removeEventListener('pointerleave', handlePointerLeave)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  const handleAnchor = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    scrollTo(href, { offset: href === '#hero-stage' ? 0 : -64 })
  }

  return (
    <footer
      ref={footerRef}
      id="footer"
      className="relative z-[70] min-h-[118svh] sm:min-h-[126svh] flex flex-col justify-between overflow-hidden border-t border-border bg-background text-foreground-muted"
    >
      <div className="mx-auto w-full max-w-[1360px] flex-1 flex flex-col justify-between px-5 sm:px-8 lg:px-12 pt-28 sm:pt-36 lg:pt-44 pb-10 sm:pb-12 gap-14 sm:gap-20 lg:gap-24">
        {/* A. Integrated Closing Call to Action */}
        <section
          aria-label="Enter the Vyora platform"
          className="space-y-8 sm:space-y-10 pb-12 sm:pb-16 border-b border-border"
        >
          <h2
            ref={ctaHeadingRef}
            className="font-display max-w-5xl text-[clamp(2.5rem,5.4vw,4.85rem)] font-semibold tracking-[-0.04em] leading-[0.98] text-foreground text-balance"
          >
            Understand Your Customers. <span className="text-accent">Unlock Their Value.</span>
          </h2>

          <div
            ref={ctaActionsRef}
            className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12 lg:gap-12"
          >
            <p className="lg:col-span-6 max-w-xl text-base sm:text-lg leading-[1.65] text-foreground-muted text-pretty">
              Turn customer transaction history into 90-day forward revenue insight, transparent
              churn monitoring, and prioritized action.
            </p>

            <div className="lg:col-span-6 flex flex-wrap items-center gap-3.5 lg:justify-end">
              {!user && (
                <Link
                  to="/signup"
                  viewTransition
                  onPointerEnter={() => {
                    prefetchRoute('authLayout')
                    prefetchRoute('signup')
                  }}
                  onFocus={() => {
                    prefetchRoute('authLayout')
                    prefetchRoute('signup')
                  }}
                  className="inline-flex h-12 items-center rounded-full border border-border-strong bg-surface px-6 text-sm font-medium text-foreground transition-colors hover:border-foreground/40 hover:bg-surface-hover outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Create Account
                </Link>
              )}

              <Link
                ref={ctaLinkRef}
                to={targetHref}
                viewTransition
                onPointerEnter={prefetchTarget}
                onFocus={prefetchTarget}
                className="group relative inline-flex h-12 items-center gap-3.5 rounded-full bg-foreground pl-7 pr-2.5 sm:pl-8 text-sm font-medium text-background transition-colors duration-200 hover:bg-accent hover:text-accent-foreground active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{user ? 'Open Workspace' : 'Explore Vyora'}</span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:bg-background group-hover:text-foreground"
                >
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* B & C. Brand Summary & Directory Columns */}
        <div
          ref={columnsRef}
          className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14 py-4 sm:py-6"
        >
          <div className="md:col-span-12 lg:col-span-5 min-w-0 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <Link
                to="/"
                onClick={(e) => handleAnchor(e, '#hero-stage')}
                className="inline-flex items-center transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm py-0.5"
                aria-label="Vyora Home"
              >
                <VyoraLogo variant="primary" size="lg" />
              </Link>

              <p className="max-w-md text-base sm:text-lg font-normal tracking-[-0.015em] leading-[1.5] text-foreground-muted">
                Customer intelligence built for analysts, retail sellers, and store operators.
              </p>
            </div>

            <div className="flex items-center gap-3 font-mono text-xs text-foreground-subtle">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              <span>Signed Net Ledger &amp; 90-Day Forecast Engine</span>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="md:col-span-12 lg:col-span-6 lg:col-start-7 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-8 text-foreground"
          >
            <div className="space-y-3.5">
              <h3 className="text-xs font-medium text-foreground-subtle">Platform</h3>
              <ul className="space-y-2.5">
                {PLATFORM_LINKS.map((item) => (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      viewTransition
                      onPointerEnter={() => {
                        prefetchRoute('appLayout')
                        prefetchRoute(item.prefetchKey)
                      }}
                      onFocus={() => {
                        prefetchRoute('appLayout')
                        prefetchRoute(item.prefetchKey)
                      }}
                      className={navLinkClass}
                    >
                      <span className="transition-transform duration-200 group-hover:translate-x-0.5">
                        {item.label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3.5">
              <h3 className="text-xs font-medium text-foreground-subtle">Explore</h3>
              <ul className="space-y-2.5">
                {EXPLORE_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      onClick={(e) => handleAnchor(e, item.href)}
                      className={navLinkClass}
                    >
                      <span className="transition-transform duration-200 group-hover:translate-x-0.5">
                        {item.label}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3.5 col-span-2 sm:col-span-1">
              <h3 className="text-xs font-medium text-foreground-subtle">Connect</h3>
              <ul className="space-y-2.5">
                <li>
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={navLinkClass}
                  >
                    <span>GitHub</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-foreground-subtle transition-[color,transform] duration-200 group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </a>
                </li>
                <li>
                  <Link
                    to="/login"
                    viewTransition
                    onPointerEnter={() => {
                      prefetchRoute('authLayout')
                      prefetchRoute('login')
                    }}
                    onFocus={() => {
                      prefetchRoute('authLayout')
                      prefetchRoute('login')
                    }}
                    className={navLinkClass}
                  >
                    <span>Sign in</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 text-foreground-subtle transition-[color,transform] duration-200 group-hover:text-accent group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        {/* D & E. Monumental Cursor-Lit Signature Wordmark & Copyright Bottom Bar */}
        <div className="space-y-6">
          <div
            ref={signatureRef}
            aria-hidden="true"
            className="relative pt-8 pb-4 sm:pt-12 sm:pb-6 border-t border-border select-none overflow-hidden"
          >
            <div className="relative mx-auto flex justify-center">
              <svg
                viewBox="0 0 1000 225"
                role="presentation"
                className="w-full h-auto overflow-visible"
                style={{
                  maskImage:
                    'radial-gradient(46% 135% at var(--glow-x) 78%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.48) 54%, rgba(0,0,0,0.18) 100%)',
                  WebkitMaskImage:
                    'radial-gradient(46% 135% at var(--glow-x) 78%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.48) 54%, rgba(0,0,0,0.18) 100%)',
                }}
              >
                <text
                  x="500"
                  y="196"
                  textAnchor="middle"
                  className="fill-accent font-display font-semibold uppercase"
                  style={{ fontSize: '238px', letterSpacing: '-0.045em' }}
                >
                  VYORA
                </text>
              </svg>
            </div>
          </div>

          <div
            ref={bottomBarRef}
            className="pt-5 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs text-foreground-subtle"
          >
            <span>&copy; {currentYear} Vyora</span>
            <button
              type="button"
              onClick={() => scrollTo(0)}
              className="text-foreground hover-fine:hover:text-accent transition-colors cursor-pointer text-left sm:text-right rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Back to top &uarr;
            </button>
          </div>
        </div>
      </div>

      {/* Crisp Horizon Hairline Rule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-accent/45"
      />
    </footer>
  )
}

export default LandingFooter
