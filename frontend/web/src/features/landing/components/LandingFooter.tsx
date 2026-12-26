import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUp, ArrowUpRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { useAuth } from '@/context/AuthContext'
import { prefetchRoute } from '@/lib/router/prefetch'
import { VyoraStaticLogo, VyoraStaticSymbol } from '@/components/brand/VyoraStaticLogo'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'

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
  { label: 'FAQ', href: '#retention' },
] as const

const navLinkClass =
  'group relative inline-flex items-center gap-1.5 text-sm text-foreground/90 transition-colors duration-200 hover-fine:hover:text-foreground after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-foreground/55 after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:after:scale-x-100 rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

export function LandingFooter() {
  const footerRef = useRef<HTMLElement>(null)
  const closingRef = useRef<HTMLDivElement>(null)
  const ctaRef = useRef<HTMLAnchorElement>(null)
  const ctaInnerRef = useRef<HTMLSpanElement>(null)
  const columnsRef = useRef<HTMLDivElement>(null)
  const signatureBoxRef = useRef<HTMLDivElement>(null)
  const signatureSvgRef = useRef<SVGSVGElement>(null)
  const shimmerLayerRef = useRef<SVGTextElement>(null)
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

      const mainEl = document.getElementById('landing-main')
      const revealTrigger = mainEl ?? footerRef.current
      const revealEnd = () => `+=${footerRef.current?.offsetHeight ?? 560}`

      if (closingRef.current) {
        gsap.from(closingRef.current.children, {
          opacity: 0,
          y: 18,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: revealTrigger,
            start: 'bottom 98%',
            once: true,
          },
        })
      }

      if (columnsRef.current) {
        gsap.from(columnsRef.current.children, {
          opacity: 0,
          y: 14,
          duration: 0.58,
          stagger: 0.07,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: revealTrigger,
            start: 'bottom 92%',
            once: true,
          },
        })
      }

      if (horizonLineRef.current) {
        gsap.fromTo(
          horizonLineRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: revealTrigger,
              start: 'bottom 84%',
              end: revealEnd,
              scrub: true,
            },
          },
        )
      }

      if (signatureSvgRef.current) {
        gsap.fromTo(
          signatureSvgRef.current,
          { opacity: 0.78, y: 16 },
          {
            opacity: 1,
            y: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: revealTrigger,
              start: 'bottom 90%',
              end: revealEnd,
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
            trigger: revealTrigger,
            start: 'bottom 76%',
            once: true,
          },
        })
      }
    },
    { scope: footerRef },
  )

  // Wide, feather-soft horizontal gallery sheen tracked strictly over the VYORA wordmark
  useEffect(() => {
    const bandEl = signatureBoxRef.current
    const svgEl = signatureSvgRef.current
    const gradEl = spotlightGradRef.current
    const shimmerEl = shimmerLayerRef.current
    if (!bandEl || !svgEl || !gradEl || !shimmerEl) return

    const applyLight = (x: number, y: number, strength: number) => {
      gradEl.setAttribute('cx', x.toFixed(1))
      gradEl.setAttribute('cy', y.toFixed(1))
      shimmerEl.style.opacity = strength.toFixed(3)
    }

    applyLight(500, 96, 0)

    if (prefersReducedMotion() || isTouchOrMobileDevice()) return

    let rafId = 0
    let targetX = 500
    let targetY = 96
    let targetStrength = 0
    let currentX = 500
    let currentY = 96
    let currentStrength = 0
    let isRunning = false
    let cachedRect: DOMRect | null = null

    const cacheRect = () => {
      cachedRect = svgEl.getBoundingClientRect()
    }

    const invalidateRect = () => {
      cachedRect = null
    }

    const tick = () => {
      currentX += (targetX - currentX) * 0.08
      currentY += (targetY - currentY) * 0.08
      currentStrength += (targetStrength - currentStrength) * 0.08
      applyLight(currentX, currentY, currentStrength)
      if (
        Math.abs(targetX - currentX) < 0.4 &&
        Math.abs(targetY - currentY) < 0.4 &&
        Math.abs(targetStrength - currentStrength) < 0.005
      ) {
        currentX = targetX
        currentY = targetY
        currentStrength = targetStrength
        applyLight(currentX, currentY, currentStrength)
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
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      if (!cachedRect || cachedRect.width <= 0 || cachedRect.height <= 0) cacheRect()
      if (!cachedRect || cachedRect.width <= 0 || cachedRect.height <= 0) return
      const nx = Math.max(0, Math.min(1, (e.clientX - cachedRect.left) / cachedRect.width))
      const ny = Math.max(0, Math.min(1, (e.clientY - cachedRect.top) / cachedRect.height))
      // Map into SVG userSpace (1000×188) and constrain y near the letterforms' optical center
      targetX = nx * 1000
      targetY = 48 + ny * 92
      targetStrength = 1
      startLoop()
    }

    const handlePointerLeave = () => {
      invalidateRect()
      targetStrength = 0
      startLoop()
    }

    bandEl.addEventListener('pointerenter', cacheRect, { passive: true })
    bandEl.addEventListener('pointermove', handlePointerMove, { passive: true })
    bandEl.addEventListener('pointerleave', handlePointerLeave)
    window.addEventListener('resize', invalidateRect, { passive: true })
    window.addEventListener('scroll', invalidateRect, { passive: true })
    return () => {
      bandEl.removeEventListener('pointerenter', cacheRect)
      bandEl.removeEventListener('pointermove', handlePointerMove)
      bandEl.removeEventListener('pointerleave', handlePointerLeave)
      window.removeEventListener('resize', invalidateRect)
      window.removeEventListener('scroll', invalidateRect)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  // Nested differential magnetic pull on closing CTA pill using GSAP quickTo
  useEffect(() => {
    const cta = ctaRef.current
    const inner = ctaInnerRef.current
    if (!cta || !inner || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const outerX = gsap.quickTo(cta, 'x', { duration: 0.42, ease: 'power3.out' })
    const outerY = gsap.quickTo(cta, 'y', { duration: 0.42, ease: 'power3.out' })
    const innerX = gsap.quickTo(inner, 'x', { duration: 0.42, ease: 'power3.out' })
    const innerY = gsap.quickTo(inner, 'y', { duration: 0.42, ease: 'power3.out' })

    let centerX = 0
    let centerY = 0

    const cacheRect = () => {
      const rect = cta.getBoundingClientRect()
      centerX = rect.left + rect.width / 2
      centerY = rect.top + rect.height / 2
    }

    const invalidate = () => {
      centerX = 0
      centerY = 0
    }

    const onMove = (e: MouseEvent) => {
      if (!centerX && !centerY) cacheRect()
      const dx = e.clientX - centerX
      const dy = e.clientY - centerY
      outerX(dx * 0.14)
      outerY(dy * 0.18)
      innerX(dx * 0.05)
      innerY(dy * 0.065)
    }

    const onLeave = () => {
      invalidate()
      outerX(0)
      outerY(0)
      innerX(0)
      innerY(0)
    }

    cta.addEventListener('mouseenter', cacheRect, { passive: true })
    cta.addEventListener('mousemove', onMove, { passive: true })
    cta.addEventListener('mouseleave', onLeave)
    window.addEventListener('scroll', invalidate, { passive: true })
    window.addEventListener('resize', invalidate, { passive: true })
    return () => {
      cta.removeEventListener('mouseenter', cacheRect)
      cta.removeEventListener('mousemove', onMove)
      cta.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('scroll', invalidate)
      window.removeEventListener('resize', invalidate)
      gsap.killTweensOf([cta, inner])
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
      className="relative z-0 lg:[@media(min-height:800px)]:sticky lg:[@media(min-height:780px)]:bottom-0 flex flex-col justify-between overflow-hidden border-t border-border bg-surface text-foreground-muted"
    >
      {/* Whisper vertical surface gradient lending quiet depth to the closing cover */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-b from-background/45 via-transparent to-foreground/2"
      />

      <div className="relative mx-auto w-full max-w-360 flex-1 flex flex-col justify-between px-6 sm:px-10 lg:px-14 pt-10 sm:pt-12 lg:pt-14 pb-6 sm:pb-7">
        {/* Band 1 — Peak-End Closing Statement & Magnetic Action */}
        <div
          ref={closingRef}
          className="grid grid-cols-1 lg:grid-cols-12 items-end gap-6 lg:gap-10 pb-8 sm:pb-10 border-b border-border"
        >
          <div className="lg:col-span-8 space-y-2.5">
            <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
              Next 90 days
            </span>
            <h2 className="font-display text-[clamp(2.15rem,4.4vw,3.9rem)] tracking-[-0.044em] leading-1.0 text-foreground text-balance">
              Know what comes{' '}
              <span className="whitespace-nowrap">
                next
                <DisplayPeriod className="text-accent" />
              </span>
            </h2>
          </div>

          <div className="lg:col-span-4 flex flex-wrap items-center lg:justify-end gap-5 sm:gap-6">
            <a
              href="#sandbox"
              onClick={(e) => handleAnchor(e, '#sandbox')}
              data-cursor-label="Preview"
              className="group relative inline-flex h-10 items-center text-sm text-foreground-muted transition-colors duration-200 hover-fine:hover:text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
            >
              <span className="relative">
                View sandbox
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 inset-x-0 h-px origin-left scale-x-0 bg-foreground/55 transition-transform duration-250 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:scale-x-100"
                />
              </span>
            </a>

            <Link
              ref={ctaRef}
              to={targetHref}
              data-cursor-label="Open"
              onPointerEnter={prefetchTarget}
              onFocus={prefetchTarget}
              className="group inline-flex h-12 items-center rounded-full bg-primary px-7 text-sm font-medium text-primary-foreground transition-[background-color,color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground active:scale-[0.97] will-change-transform outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <span
                ref={ctaInnerRef}
                className="inline-flex items-center gap-2.5 will-change-transform"
              >
                <span>{user ? 'Open Workspace' : 'Try Vyora'}</span>
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </div>
        </div>

        {/* Band 2 — Precision Swiss Directory Grid */}
        <div
          ref={columnsRef}
          className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 py-8 sm:py-10"
        >
          <div className="md:col-span-12 lg:col-span-5 min-w-0 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <Link
                to="/"
                onClick={(e) => handleAnchor(e, '#hero-stage')}
                className="inline-flex items-center transition-opacity hover:opacity-80 outline-hidden focus-visible:ring-2 focus-visible:ring-ring rounded-sm py-0.5"
                aria-label="Vyora Home"
              >
                <VyoraStaticLogo variant="primary" size="md" />
              </Link>

              <p className="max-w-sm text-sm leading-[1.65] text-foreground-muted text-pretty">
                90-day signed net revenue forecasting built for clarity, honesty, and repeatable
                checks.
              </p>
            </div>

            <p className="font-mono text-[11px] leading-relaxed text-foreground-subtle">
              Deterministic Python pipeline · Signed-ledger benchmark · UCI Online Retail II
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="md:col-span-12 lg:col-span-6 lg:col-start-7 min-w-0 grid grid-cols-2 sm:grid-cols-3 gap-8 text-foreground"
          >
            <div className="space-y-4">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-subtle">
                Platform
              </h3>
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

            <div className="space-y-4">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-subtle">
                Explore
              </h3>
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

            <div className="space-y-4 col-span-2 sm:col-span-1">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.14em] text-foreground-subtle">
                Connect
              </h3>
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

        {/* Band 3 — Sculptural Titanium-Gradient Monumental Wordmark */}
        <div>
          <div
            ref={signatureBoxRef}
            aria-hidden="true"
            className="relative py-5 sm:py-6 border-t border-border select-none overflow-hidden"
          >
            <svg
              ref={signatureSvgRef}
              viewBox="0 0 1000 188"
              preserveAspectRatio="xMidYMid meet"
              role="presentation"
              className="block w-full h-[clamp(96px,27svh,600px)] overflow-visible"
            >
              <defs>
                {/* Base vertical sculptural sheen — calm and gallery-grade at rest */}
                <linearGradient id="vyora-footer-base" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.22" />
                  <stop offset="58%" stopColor="var(--foreground)" stopOpacity="0.09" />
                  <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0.025" />
                </linearGradient>
                {/* Wide, feather-soft pure monochrome sheen strictly in userSpace */}
                <radialGradient
                  ref={spotlightGradRef}
                  id="vyora-footer-spotlight"
                  gradientUnits="userSpaceOnUse"
                  cx="500"
                  cy="96"
                  r="420"
                >
                  <stop offset="0%" stopColor="var(--foreground)" stopOpacity="0.52" />
                  <stop offset="38%" stopColor="var(--foreground)" stopOpacity="0.22" />
                  <stop offset="72%" stopColor="var(--foreground)" stopOpacity="0.05" />
                  <stop offset="100%" stopColor="var(--foreground)" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Layer 1: Calm brushed vertical gradient wordmark */}
              <text
                x="500"
                y="168"
                textAnchor="middle"
                fill="url(#vyora-footer-base)"
                className="font-display uppercase"
                style={{ fontSize: '216px', letterSpacing: '-0.036em' }}
              >
                VYORA
              </text>

              {/* Layer 2: Wide feathered pearl sheen fading smoothly in on wordmark hover */}
              <text
                ref={shimmerLayerRef}
                x="500"
                y="168"
                textAnchor="middle"
                fill="url(#vyora-footer-spotlight)"
                className="font-display uppercase"
                style={{ fontSize: '216px', letterSpacing: '-0.036em', opacity: 0 }}
              >
                VYORA
              </text>
            </svg>
          </div>

          {/* Band 4 — Grounded Colophon Bottom Bar */}
          <div
            ref={bottomBarRef}
            className="pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-3 items-center gap-4 text-xs text-foreground-subtle"
          >
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <span className="tabular-nums">&copy; {currentYear} Vyora</span>
              <Link
                to="/privacy"
                onPointerEnter={() => prefetchRoute('privacy')}
                onFocus={() => prefetchRoute('privacy')}
                className="text-foreground-muted hover-fine:hover:text-foreground transition-colors rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                Privacy Policy
              </Link>
              <Link
                to="/terms"
                onPointerEnter={() => prefetchRoute('terms')}
                onFocus={() => prefetchRoute('terms')}
                className="text-foreground-muted hover-fine:hover:text-foreground transition-colors rounded-xs outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                Terms of Service
              </Link>
            </div>

            <div className="hidden sm:flex justify-center" aria-hidden="true">
              <VyoraStaticSymbol size="xs" tone="monochrome" className="opacity-55" />
            </div>

            <div className="flex sm:justify-end">
              <button
                type="button"
                onClick={() => scrollTo(0)}
                className="group inline-flex items-center gap-2.5 text-foreground-muted hover-fine:hover:text-foreground transition-colors cursor-pointer rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <span>Back to top</span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background/60 transition-[border-color,background-color] duration-200 hover-fine:group-hover:border-border-strong hover-fine:group-hover:bg-background"
                >
                  <ArrowUp className="h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover-fine:group-hover:-translate-y-0.5" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        ref={horizonLineRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-px origin-center bg-border-strong"
      />
    </footer>
  )
}

export default LandingFooter
