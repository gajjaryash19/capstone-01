import { useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation, revealClipHeading } from '@/lib/motion/useGsapAnimation'
import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/hooks/useTheme'
import { prefetchRoute } from '@/lib/router/prefetch'
import { cn } from '@/lib/utils'

export function LandingCtaSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const actionWrapRef = useRef<HTMLDivElement>(null)
  const ctaLinkRef = useRef<HTMLAnchorElement>(null)
  const { user } = useAuth()
  const { resolvedTheme } = useTheme()
  const isLightMode = resolvedTheme === 'light'

  useGsapAnimation(
    () => {
      if (!sectionRef.current || prefersReducedMotion()) return

      if (headingRef.current) {
        revealClipHeading(headingRef.current, {
          duration: 0.78,
          scrollTrigger: {
            trigger: headingRef.current,
            start: 'top 86%',
            once: true,
          },
        })
      }

      if (actionWrapRef.current) {
        gsap.from(actionWrapRef.current, {
          opacity: 0,
          y: 16,
          duration: 0.6,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 84%',
            once: true,
          },
        })
      }
    },
    { scope: sectionRef },
  )

  useEffect(() => {
    const cta = ctaLinkRef.current
    if (!cta || prefersReducedMotion() || isTouchOrMobileDevice()) return

    const xTo = gsap.quickTo(cta, 'x', { duration: 0.35, ease: 'power3.out' })
    const yTo = gsap.quickTo(cta, 'y', { duration: 0.35, ease: 'power3.out' })

    const onMove = (e: MouseEvent) => {
      const rect = cta.getBoundingClientRect()
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.2
      xTo(dx)
      yTo(dy)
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

  return (
    <section
      ref={sectionRef}
      aria-label="Enter the Vyora platform"
      className={cn(
        'relative z-[60] -mt-8 rounded-t-[28px] sm:rounded-t-[40px] lg:rounded-t-[48px] py-20 sm:py-28 lg:py-32',
        isLightMode ? 'bg-[#eef0f5] text-[#111318]' : 'bg-[#12151b] text-[#f4f5f6]',
      )}
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-10 sm:space-y-12">
        <h2
          ref={headingRef}
          className="font-display max-w-4xl text-[clamp(2.5rem,5.8vw,5.25rem)] font-semibold tracking-[-0.044em] leading-[0.96] text-balance"
        >
          Understand Your Customers.{' '}
          <span className={isLightMode ? 'text-[#4460d6]' : 'text-[#a4b7ff]'}>
            Unlock Their Value.
          </span>
        </h2>

        <div
          ref={actionWrapRef}
          className={cn(
            'grid grid-cols-1 items-end gap-8 border-t pt-8 sm:pt-10 lg:grid-cols-12 lg:gap-12',
            isLightMode ? 'border-[#d2d7e3]' : 'border-white/12',
          )}
        >
          <p
            className={cn(
              'lg:col-span-6 max-w-xl text-base sm:text-lg leading-[1.68] text-pretty',
              isLightMode ? 'text-[#505866]' : 'text-[#9aa1ac]',
            )}
          >
            Turn customer transaction history into 90-day forward revenue insight, transparent churn
            monitoring, and prioritized action.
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
                className={cn(
                  'inline-flex h-12 sm:h-13 items-center rounded-full border px-6 text-sm font-medium transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                  isLightMode
                    ? 'border-[#c5ccd9] text-[#111318] hover:border-[#111318]/40 hover:bg-[#ffffff]'
                    : 'border-white/20 text-[#f4f5f6] hover:border-white/45 hover:bg-white/10',
                )}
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
              className={cn(
                'group relative inline-flex h-12 sm:h-13 items-center gap-3.5 rounded-full pl-7 pr-2.5 sm:pl-8 sm:pr-2.5 text-sm font-medium transition-colors duration-200 active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                isLightMode
                  ? 'bg-[#111318] text-white hover:bg-[#4460d6]'
                  : 'bg-white text-[#08090b] hover:bg-[#a4b7ff]',
              )}
            >
              <span>{user ? 'Open Workspace' : 'Explore Vyora'}</span>
              <span
                aria-hidden="true"
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5',
                  isLightMode
                    ? 'bg-[#4460d6] text-white group-hover:bg-white group-hover:text-[#111318]'
                    : 'bg-[#a4b7ff] text-[#08090b] group-hover:bg-[#08090b] group-hover:text-white',
                )}
              >
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingCtaSection
