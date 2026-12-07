import { useEffect, useRef, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { prefetchRoute } from '@/lib/router/prefetch'
import { ValoraLogo } from '@/components/brand/ValoraLogo'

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
  { label: 'About Valora', href: '#hero-stage' },
  { label: 'Features', href: '#platform' },
] as const

const navLinkClass =
  'group relative inline-flex items-center gap-1.5 text-sm text-foreground transition-colors duration-200 hover:text-accent after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-accent after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.16,1,0.3,1)] hover:after:scale-x-100 focus-visible:outline-none focus-visible:text-accent'

export function LandingFooter() {
  const footerRef = useRef<HTMLElement>(null)
  const columnsRef = useRef<HTMLDivElement>(null)
  const signatureRef = useRef<HTMLDivElement>(null)
  const bottomBarRef = useRef<HTMLDivElement>(null)
  const { scrollTo } = useSmoothScroll()

  const currentYear = new Date().getFullYear()

  // Editorial entrance animations synced with global ScrollTrigger motion architecture
  useGsapAnimation(
    () => {
      if (!footerRef.current || prefersReducedMotion()) return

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
            trigger: footerRef.current,
            start: 'top 82%',
            once: true,
          },
        })
      }

      if (bottomBarRef.current) {
        gsap.from(bottomBarRef.current, {
          opacity: 0,
          y: 10,
          duration: 0.55,
          delay: 0.08,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: footerRef.current,
            start: 'top 82%',
            once: true,
          },
        })
      }
    },
    { scope: footerRef },
  )

  // Cursor-reactive horizon glow driven via rAF + CSS variables (zero React re-renders)
  useEffect(() => {
    const footerEl = footerRef.current
    if (!footerEl) return

    footerEl.style.setProperty('--glow-x', '50%')
    footerEl.style.setProperty('--glow-y', '94%')
    footerEl.style.setProperty('--glow-intensity', '0.68')

    if (prefersReducedMotion() || isTouchOrMobileDevice()) {
      return
    }

    let rafId = 0
    let targetX = 50
    let targetY = 94
    let targetIntensity = 0.68
    let currentX = 50
    let currentY = 94
    let currentIntensity = 0.68
    let isRunning = false

    const tick = () => {
      currentX += (targetX - currentX) * 0.1
      currentY += (targetY - currentY) * 0.1
      currentIntensity += (targetIntensity - currentIntensity) * 0.08

      footerEl.style.setProperty('--glow-x', `${currentX.toFixed(2)}%`)
      footerEl.style.setProperty('--glow-y', `${currentY.toFixed(2)}%`)
      footerEl.style.setProperty('--glow-intensity', currentIntensity.toFixed(3))

      const settled =
        Math.abs(targetX - currentX) < 0.08 &&
        Math.abs(targetY - currentY) < 0.08 &&
        Math.abs(targetIntensity - currentIntensity) < 0.005

      if (settled) {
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
      if (rect.width <= 0 || rect.height <= 0) return

      const clampedX = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100))
      const clampedY = Math.max(55, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))

      targetX = clampedX
      targetY = clampedY
      targetIntensity = 1
      startLoop()
    }

    const handlePointerLeave = () => {
      targetX = 50
      targetY = 94
      targetIntensity = 0.68
      startLoop()
    }

    footerEl.addEventListener('pointermove', handlePointerMove, { passive: true })
    footerEl.addEventListener('pointerleave', handlePointerLeave)

    return () => {
      footerEl.removeEventListener('pointermove', handlePointerMove)
      footerEl.removeEventListener('pointerleave', handlePointerLeave)
      if (rafId) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [])

  const handleAnchor = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault()
    scrollTo(href, { offset: href === '#hero-stage' ? 0 : -64 })
  }

  return (
    <footer className="border-t border-border/70 bg-background text-foreground-muted">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-8 sm:py-16 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
          {/* Pure Typographic Brand Identity */}
          <div className="md:col-span-5 space-y-4">
            <Link
              to="/"
              className="inline-block text-sm font-medium tracking-[0.28em] uppercase text-foreground"
              aria-label="Valora Home"
            >
              Valora
            </Link>
            <p className="max-w-sm text-xs sm:text-[13px] leading-relaxed text-foreground-muted">
              Customer Lifetime Value Intelligence built on temporal holdout verification, signed
              net revenue accounting, and transparent 90-day projections.
            </p>
          </div>

          {/* Narrative Sections */}
          <div className="md:col-span-2 space-y-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle block">
              Narrative
            </span>
            <ul className="space-y-2 text-xs sm:text-[13px] text-foreground">
              <li>
                <a
                  href="#problem"
                  onClick={(e) => handleAnchor(e, '#problem')}
                  className="hover:text-accent transition-colors"
                >
                  Why Value Matters
                </a>
              </li>
              <li>
                <a
                  href="#understand-value"
                  onClick={(e) => handleAnchor(e, '#understand-value')}
                  className="hover:text-accent transition-colors"
                >
                  What CLV Reveals
                </a>
              </li>
              <li>
                <a
                  href="#retention-risk"
                  onClick={(e) => handleAnchor(e, '#retention-risk')}
                  className="hover:text-accent transition-colors"
                >
                  Customer Behavior
                </a>
              </li>
              <li>
                <a
                  href="#decisions"
                  onClick={(e) => handleAnchor(e, '#decisions')}
                  className="hover:text-accent transition-colors"
                >
                  Confident Decisions
                </a>
              </li>
            </ul>
          </div>

          {/* Platform Workspace */}
          <div className="md:col-span-2 space-y-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle block">
              Platform
            </span>
            <ul className="space-y-2 text-xs sm:text-[13px] text-foreground">
              <li>
                <Link
                  to="/app"
                  onPointerEnter={() => prefetchRoute('overview')}
                  className="hover:text-accent transition-colors"
                >
                  CLV Overview
                </Link>
              </li>
              <li>
                <Link
                  to="/app/customers"
                  onPointerEnter={() => prefetchRoute('customers')}
                  className="hover:text-accent transition-colors"
                >
                  Customer Directory
                </Link>
              </li>
              <li>
                <Link
                  to="/app/predictions"
                  onPointerEnter={() => prefetchRoute('predictions')}
                  className="hover:text-accent transition-colors"
                >
                  Predictions
                </Link>
              </li>
            </ul>
          </div>

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-16 sm:pt-20 lg:pt-24 pb-8 sm:pb-10">
        {/* B & C: Asymmetrical Brand Identity + Real Navigation Groups */}
        <div
          ref={columnsRef}
          className="grid grid-cols-1 md:grid-cols-12 gap-12 lg:gap-16 pb-16 sm:pb-20 lg:pb-24"
        >
          {/* B. Prominent Brand Identity Area */}
          <div className="md:col-span-12 lg:col-span-5 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <Link
                to="/"
                onClick={(e) => handleAnchor(e, '#hero-stage')}
                className="inline-flex items-center transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm py-0.5"
                aria-label="Valora Home"
              >
                <ValoraLogo variant="primary" size="lg" />
              </Link>

              <p className="max-w-md text-lg sm:text-xl font-normal tracking-[-0.02em] leading-[1.45] text-foreground">
                Customer intelligence designed to reveal the value behind every relationship.
              </p>
            </div>

            <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-foreground-subtle">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              <span>Signed Net Ledger &amp; 90-Day Forecast Engine</span>
            </div>
          </div>

          {/* C. Navigation Groups (Verified Routes Only) */}
          <nav
            aria-label="Footer navigation"
            className="md:col-span-12 lg:col-span-6 lg:col-start-7 grid grid-cols-2 sm:grid-cols-3 gap-10 sm:gap-8"
          >
            {/* Platform */}
            <div className="space-y-4">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-foreground-subtle">
                Platform
              </h3>
              <ul className="space-y-3">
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

            {/* Explore */}
            <div className="space-y-4">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-foreground-subtle">
                Explore
              </h3>
              <ul className="space-y-3">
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

            {/* Connect */}
            <div className="space-y-4 col-span-2 sm:col-span-1">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-foreground-subtle">
                Connect
              </h3>
              <ul className="space-y-3">
                <li>
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={navLinkClass}
                  >
                    <span>GitHub</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-foreground-subtle transition-all duration-200 group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </a>
                </li>
                <li>
                  <Link
                    to="/login"
                    onPointerEnter={() => prefetchRoute('login')}
                    onFocus={() => prefetchRoute('login')}
                    className={navLinkClass}
                  >
                    <span>Sign in</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 text-foreground-subtle transition-all duration-200 group-hover:text-accent group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        {/* D. Oversized Signature Wordmark Integrated with Interactive Spotlight Glow */}
        <div
          ref={signatureRef}
          aria-hidden="true"
          className="relative py-4 sm:py-6 border-t border-border/80 dark:border-border/50 select-none overflow-hidden"
        >
          <div className="relative flex justify-center">
            {/* Base restrained structural wordmark */}
            <span className="block w-full text-center font-sans font-semibold uppercase leading-[0.82] tracking-[-0.055em] text-[clamp(3.75rem,17.8vw,16.5rem)] text-foreground/[0.09] dark:text-foreground/[0.07]">
              VALORA
            </span>

            {/* Cursor-illuminated luminous typography layer */}
            <span
              className="pointer-events-none absolute inset-0 block w-full text-center font-sans font-semibold uppercase leading-[0.82] tracking-[-0.055em] text-[clamp(3.75rem,17.8vw,16.5rem)] bg-gradient-to-b from-foreground/90 via-foreground/55 to-accent/85 dark:from-foreground/85 dark:via-foreground/45 dark:to-accent/70 bg-clip-text text-transparent"
              style={{
                maskImage:
                  'radial-gradient(38% 120% at var(--glow-x) 82%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.42) 48%, rgba(0,0,0,0.12) 100%)',
                WebkitMaskImage:
                  'radial-gradient(38% 120% at var(--glow-x) 82%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.42) 48%, rgba(0,0,0,0.12) 100%)',
              }}
            >
              VALORA
            </span>
          </div>
        </div>

        {/* E. Restrained Bottom Bar */}
        <div
          ref={bottomBarRef}
          className="pt-6 border-t border-border/85 dark:border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-foreground-muted dark:text-foreground-subtle"
        >
          <span>&copy; {currentYear} Valora</span>
          <span className="text-foreground-muted">Customer Lifetime Value Intelligence</span>
        </div>
      </div>

      {/* Specular Interactive Horizon Glow Beam along the Very Bottom Edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[3px] dark:hidden"
        style={{
          background:
            'radial-gradient(45% 100% at var(--glow-x) 50%, var(--foreground) 0%, color-mix(in srgb, var(--foreground) 45%, transparent) 50%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden h-[2px] dark:block"
        style={{
          background:
            'radial-gradient(34% 100% at var(--glow-x) 50%, var(--accent) 0%, color-mix(in srgb, var(--accent) 30%, transparent) 45%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 blur-xl opacity-35 dark:hidden"
        style={{
          background:
            'radial-gradient(45% 100% at var(--glow-x) 100%, var(--foreground) 0%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden h-16 blur-xl dark:block"
        style={{
          opacity: 'calc(var(--glow-intensity) * 0.55)',
          background:
            'radial-gradient(40% 100% at var(--glow-x) 100%, var(--accent) 0%, transparent 72%)',
        }}
      />
    </footer>
  )
}

export default LandingFooter
