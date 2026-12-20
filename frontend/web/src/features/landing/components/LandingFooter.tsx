import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'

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
  { label: 'Why Vyora', href: '#why-vyora' },
  { label: 'How It Works', href: '#workflow' },
  { label: 'Live Sandbox', href: '#sandbox' },
] as const

const navLinkClass =
  'group relative inline-flex items-center gap-1.5 text-sm text-foreground transition-colors duration-200 hover-fine:hover:text-accent after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-accent after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:after:scale-x-100 rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:text-accent'

export function LandingFooter() {
  const footerRef = useRef<HTMLElement>(null)
  const footerInnerRef = useRef<HTMLDivElement>(null)
  const ctaHeadingRef = useRef<HTMLHeadingElement>(null)
  const ctaActionsRef = useRef<HTMLDivElement>(null)
  const ctaLinkRef = useRef<HTMLAnchorElement>(null)
  const columnsRef = useRef<HTMLDivElement>(null)
  const signatureRef = useRef<HTMLDivElement>(null)
  const signatureSvgRef = useRef<SVGSVGElement>(null)
  const spotlightGradRef = useRef<SVGRadialGradientElement>(null)
  const bottomBarRef = useRef<HTMLDivElement>(null)
  const horizonLineRef = useRef<HTMLDivElement>(null)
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

      if (footerInnerRef.current) {
        gsap.fromTo(
          footerInnerRef.current,
          { yPercent: -8 },
          {
            yPercent: 0,
            ease: 'none',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: footerRef.current,
              start: 'top bottom',
              end: 'top 35%',
              scrub: true,
            },
          },
        )
      }

      if (horizonLineRef.current) {
        gsap.fromTo(
          horizonLineRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: footerRef.current,
              start: 'center bottom',
              end: 'bottom bottom',
              scrub: true,
            },
          },
        )
      }

      if (signatureSvgRef.current) {
        gsap.fromTo(
          signatureSvgRef.current,
          { opacity: 0.35, y: 24, scale: 0.98 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: signatureRef.current,
              start: 'top 95%',
              end: 'bottom 88%',
              scrub: true,
            },
          },
        )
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
    let centerX = 0
    let centerY = 0

    const cacheRect = () => {
      const rect = cta.getBoundingClientRect()
      centerX = rect.left + rect.width / 2
      centerY = rect.top + rect.height / 2
    }

    const onMove = (e: MouseEvent) => {
      if (!centerX && !centerY) cacheRect()
      xTo((e.clientX - centerX) * 0.16)
      yTo((e.clientY - centerY) * 0.2)
    }
    const invalidateRect = () => {
      centerX = 0
      centerY = 0
    }
    const onLeave = () => {
      invalidateRect()
      xTo(0)
      yTo(0)
    }

    cta.addEventListener('mouseenter', cacheRect, { passive: true })
    cta.addEventListener('mousemove', onMove, { passive: true })
    cta.addEventListener('mouseleave', onLeave)
    window.addEventListener('scroll', invalidateRect, { passive: true })
    window.addEventListener('resize', invalidateRect, { passive: true })
    return () => {
      cta.removeEventListener('mouseenter', cacheRect)
      cta.removeEventListener('mousemove', onMove)
      cta.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('scroll', invalidateRect)
      window.removeEventListener('resize', invalidateRect)
    }
  }, [])

  useEffect(() => {
    const footerEl = footerRef.current
    const gradEl = spotlightGradRef.current
    if (!footerEl || !gradEl) return

    const applySpotlightX = (pctX: number) => {
      gradEl.setAttribute('cx', `${pctX.toFixed(2)}%`)
    }

    applySpotlightX(50)

    if (prefersReducedMotion() || isTouchOrMobileDevice()) return

    let rafId = 0
    let targetX = 50
    let currentX = 50
    let isRunning = false
    let cachedLeft = 0
    let cachedWidth = 0

    const cacheFooterRect = () => {
      const rect = footerEl.getBoundingClientRect()
      cachedLeft = rect.left
      cachedWidth = rect.width
    }

    const tick = () => {
      currentX += (targetX - currentX) * 0.1
      applySpotlightX(currentX)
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
      if (cachedWidth <= 0) cacheFooterRect()
      if (cachedWidth <= 0) return
      targetX = Math.max(8, Math.min(92, ((e.clientX - cachedLeft) / cachedWidth) * 100))
      startLoop()
    }

    const handlePointerLeave = () => {
      cachedWidth = 0
      targetX = 50
      startLoop()
    }

    footerEl.addEventListener('pointerenter', cacheFooterRect, { passive: true })
    footerEl.addEventListener('pointermove', handlePointerMove, { passive: true })
    footerEl.addEventListener('pointerleave', handlePointerLeave)
    window.addEventListener('resize', cacheFooterRect, { passive: true })
    return () => {
      footerEl.removeEventListener('pointerenter', cacheFooterRect)
      footerEl.removeEventListener('pointermove', handlePointerMove)
      footerEl.removeEventListener('pointerleave', handlePointerLeave)
      window.removeEventListener('resize', cacheFooterRect)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  const handleAnchor = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    scrollTo(href, { offset: href === '#hero-stage' ? 0 : -48 })
  }

  return (
    <footer
      ref={footerRef}
      id="footer"
      className="relative z-42 min-h-[76svh] flex flex-col justify-between overflow-hidden border-t border-border bg-surface text-foreground-muted"
    >
      <div
        ref={footerInnerRef}
        className="mx-auto w-full max-w-340 flex-1 flex flex-col justify-between px-5 sm:px-8 lg:px-12 pt-24 sm:pt-32 lg:pt-36 pb-10 sm:pb-12 gap-14 sm:gap-20"
      >
        {/* Closing Conversion Block */}
        <section
          aria-label="Enter the Vyora platform"
          className="space-y-8 sm:space-y-10 pb-12 sm:pb-14 border-b border-border"
        >
          <h2
            ref={ctaHeadingRef}
            className="font-display max-w-5xl text-[clamp(2.4rem,5.1vw,4.55rem)] font-semibold tracking-[-0.04em] leading-none text-foreground text-balance"
          >
            Understand Your Customers. <span className="text-accent">Forecast Next Quarter.</span>
          </h2>

          <div
            ref={ctaActionsRef}
            className="grid grid-cols-1 items-end gap-8 lg:grid-cols-12 lg:gap-12"
          >
            <p className="lg:col-span-6 max-w-xl text-base sm:text-lg leading-[1.65] text-foreground-muted text-pretty">
              Turn past order history into 90-day sales forecasts with returns included and honest
              accuracy checks against past months.
            </p>

            <div className="lg:col-span-6 flex flex-wrap items-center gap-3.5 lg:justify-end">
              {!user && (
                <Link
                  to="/signup"
                  onPointerEnter={() => {
                    prefetchRoute('authLayout')
                    prefetchRoute('signup')
                  }}
                  onFocus={() => {
                    prefetchRoute('authLayout')
                    prefetchRoute('signup')
                  }}
                  className="inline-flex h-12 items-center rounded-full border border-border-strong bg-background px-6 text-sm font-medium text-foreground transition-colors hover:border-accent/60 hover:bg-surface-hover outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Create Account
                </Link>
              )}

              <Link
                ref={ctaLinkRef}
                to={targetHref}
                onPointerEnter={prefetchTarget}
                onFocus={prefetchTarget}
                className="group relative inline-flex h-12 items-center gap-2.5 rounded-full bg-primary px-6 sm:px-7 text-sm font-medium text-primary-foreground transition-colors duration-200 hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>{user ? 'Open Workspace' : 'Try Vyora'}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 hover-fine:group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </section>

        {/* Directory Columns */}
        <div
          ref={columnsRef}
          className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-14 py-4 sm:py-6"
        >
          <div className="md:col-span-12 lg:col-span-5 min-w-0 flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <Link
                to="/"
                onClick={(e) => handleAnchor(e, '#hero-stage')}
                className="inline-flex items-center transition-opacity hover:opacity-80 outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm py-0.5"
                aria-label="Vyora Home"
              >
                <VyoraStaticLogo variant="primary" size="lg" />
              </Link>

              <p className="max-w-md text-base font-normal tracking-[-0.015em] leading-[1.55] text-foreground-muted">
                Customer revenue forecasting built for analysts, operators, and ecommerce teams.
              </p>
            </div>

            <div className="font-mono text-xs text-foreground-subtle">
              Orders &amp; Returns · 90-Day Sales Forecasts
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
                    to={targetHref}
                    onPointerEnter={prefetchTarget}
                    onFocus={prefetchTarget}
                    className={navLinkClass}
                  >
                    <span>{user ? 'Open Workspace' : 'Sign in'}</span>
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

        {/* Monumental Signature Wordmark & Copyright Bottom Bar */}
        <div className="space-y-6">
          <div
            ref={signatureRef}
            aria-hidden="true"
            className="relative pt-8 pb-4 sm:pt-10 sm:pb-5 border-t border-border select-none overflow-hidden"
          >
            <div className="relative mx-auto flex justify-center">
              <svg
                ref={signatureSvgRef}
                viewBox="0 0 1000 225"
                role="presentation"
                className="w-full h-auto overflow-visible"
              >
                <defs>
                  <radialGradient
                    ref={spotlightGradRef}
                    id="vyora-footer-spotlight"
                    cx="50%"
                    cy="78%"
                    r="52%"
                  >
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="1" />
                    <stop offset="54%" stopColor="var(--accent)" stopOpacity="0.48" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.2" />
                  </radialGradient>
                </defs>
                {/* Architectural frame registration crosshairs */}
                <g className="stroke-border-strong" strokeWidth="1" opacity="0.55">
                  <line x1="0" y1="0" x2="18" y2="0" />
                  <line x1="0" y1="0" x2="0" y2="18" />
                  <line x1="1000" y1="0" x2="982" y2="0" />
                  <line x1="1000" y1="0" x2="1000" y2="18" />
                  <line x1="500" y1="0" x2="500" y2="10" />
                  <line x1="500" y1="215" x2="500" y2="225" />
                </g>
                <text
                  x="500"
                  y="196"
                  textAnchor="middle"
                  fill="url(#vyora-footer-spotlight)"
                  className="font-display font-semibold uppercase"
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
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span>&copy; {currentYear} Vyora</span>
              <Link
                to="/privacy"
                onPointerEnter={() => prefetchRoute('privacy')}
                onFocus={() => prefetchRoute('privacy')}
                className="text-foreground-muted hover-fine:hover:text-accent transition-colors rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Privacy Policy
              </Link>
              <Link
                to="/terms"
                onPointerEnter={() => prefetchRoute('terms')}
                onFocus={() => prefetchRoute('terms')}
                className="text-foreground-muted hover-fine:hover:text-accent transition-colors rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Terms of Service
              </Link>
            </div>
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

      <div
        ref={horizonLineRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-0.5 origin-center bg-accent/55"
      />
    </footer>
  )
}

export default LandingFooter
