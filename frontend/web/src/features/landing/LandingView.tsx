import { lazy, startTransition, Suspense, useEffect, useState } from 'react'
import { LandingNav } from './components/LandingNav'
import { LandingHero } from './components/LandingHero'
import { FloatingScrollIndicator } from '@/components/ui/FloatingScrollIndicator'

const LandingProblemSection = lazy(() =>
  import('./components/LandingProblemSection').then((m) => ({ default: m.LandingProblemSection })),
)
const LandingClvValueSection = lazy(() =>
  import('./components/LandingClvValueSection').then((m) => ({
    default: m.LandingClvValueSection,
  })),
)
const LandingProductShowcase = lazy(() =>
  import('./components/LandingProductShowcase').then((m) => ({
    default: m.LandingProductShowcase,
  })),
)
const LandingRetentionSection = lazy(() =>
  import('./components/LandingRetentionSection').then((m) => ({
    default: m.LandingRetentionSection,
  })),
)
const LandingFooter = lazy(() =>
  import('./components/LandingFooter').then((m) => ({ default: m.LandingFooter })),
)

export interface LandingViewProps {
  isRevealed?: boolean
  onHeroFieldReady?: () => void
}

function BelowFoldFallback() {
  return <div className="min-h-[85svh]" aria-hidden="true" />
}

export function LandingView({ isRevealed = true, onHeroFieldReady }: LandingViewProps) {
  const [mountStage, setMountStage] = useState<number>(0)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })

    // Stage below-the-fold sections using React concurrent transitions so cold Hero paint stays responsive
    let cancelled = false
    const timers: number[] = []

    const advanceStage = (target: number) => {
      if (cancelled) return
      startTransition(() => {
        setMountStage((prev) => Math.max(prev, target))
      })
    }

    const flushAllStages = () => {
      advanceStage(3)
    }

    // On small screens the hero fills the viewport. Start fetching the remaining
    // sections on navigation intent, before a tap, keyboard jump or scroll lands.
    const intentEvents = ['pointerdown', 'keydown', 'focusin', 'click', 'wheel']
    if (window.matchMedia('(max-width: 768px)').matches && !window.location.hash) {
      for (const event of intentEvents) {
        window.addEventListener(event, flushAllStages, { passive: true, once: true })
      }
    } else {
      timers.push(window.setTimeout(() => advanceStage(1), 60))
      timers.push(window.setTimeout(() => advanceStage(2), 180))
      timers.push(window.setTimeout(() => advanceStage(3), 320))
    }

    window.addEventListener('scroll', flushAllStages, { passive: true, once: true })
    window.addEventListener('hashchange', flushAllStages, { passive: true, once: true })

    return () => {
      cancelled = true
      timers.forEach((t) => window.clearTimeout(t))
      for (const event of intentEvents) window.removeEventListener(event, flushAllStages)
      window.removeEventListener('scroll', flushAllStages)
      window.removeEventListener('hashchange', flushAllStages)
    }
  }, [])

  useEffect(() => {
    if (mountStage < 3) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled) return
      void import('@/lib/motion/gsap').then(({ ScrollTrigger }) => {
        if (cancelled) return
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
      })
    }, 180)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [mountStage, isRevealed])

  return (
    <div className="min-h-svh bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground flex flex-col overflow-x-clip">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-60 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to content
      </a>

      <LandingNav isRevealed={isRevealed} />
      <FloatingScrollIndicator />

      {/* Whisper-subtle analog film grain across Stage surfaces */}
      <div
        aria-hidden="true"
        className="vyora-stage-grain pointer-events-none fixed inset-0 z-55"
      />

      <main
        id="landing-main"
        tabIndex={-1}
        className="relative z-10 flex-1 bg-background lg:[@media(min-height:740px)]:rounded-b-[32px] lg:[@media(min-height:740px)]:border-b lg:[@media(min-height:740px)]:border-border/80 lg:[@media(min-height:740px)]:shadow-[0_28px_72px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-ring"
      >
        <LandingHero isRevealed={isRevealed} onFieldReady={onHeroFieldReady} />

        {mountStage >= 1 ? (
          <Suspense fallback={<BelowFoldFallback />}>
            <LandingProblemSection />
          </Suspense>
        ) : (
          <BelowFoldFallback />
        )}

        {mountStage >= 1 ? (
          <Suspense fallback={<BelowFoldFallback />}>
            <LandingClvValueSection />
          </Suspense>
        ) : (
          <BelowFoldFallback />
        )}

        {mountStage >= 2 ? (
          <Suspense fallback={<BelowFoldFallback />}>
            <LandingProductShowcase />
          </Suspense>
        ) : (
          <BelowFoldFallback />
        )}

        {mountStage >= 3 ? (
          <Suspense fallback={<BelowFoldFallback />}>
            <LandingRetentionSection />
          </Suspense>
        ) : (
          <BelowFoldFallback />
        )}
      </main>

      {mountStage >= 3 && (
        <Suspense fallback={<BelowFoldFallback />}>
          <LandingFooter />
        </Suspense>
      )}
    </div>
  )
}

export default LandingView
