import { useEffect } from 'react'
import { ScrollTrigger } from '@/lib/motion/gsap'
import { LandingNav } from './components/LandingNav'
import { LandingHero } from './components/LandingHero'
import { LandingProblemSection } from './components/LandingProblemSection'
import { LandingClvValueSection } from './components/LandingClvValueSection'
import { LandingProductShowcase } from './components/LandingProductShowcase'
import { LandingRetentionSection } from './components/LandingRetentionSection'
import { LandingFooter } from './components/LandingFooter'
import { FloatingScrollIndicator } from '@/components/ui/FloatingScrollIndicator'

export interface LandingViewProps {
  isRevealed?: boolean
  onHeroFieldReady?: () => void
}

export function LandingView({ isRevealed = true, onHeroFieldReady }: LandingViewProps) {
  useEffect(() => {
    document.title = 'Vyora — 90-Day Customer Spend Intelligence'
    window.scrollTo({ top: 0, behavior: 'instant' })

    let cancelled = false
    let refreshTimer = 0
    const scheduleRefresh = (delayMs: number) => {
      window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        if (cancelled) return
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
      }, delayMs)
    }

    if ('fonts' in document && document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => {
        if (!cancelled) scheduleRefresh(40)
      })
    } else {
      scheduleRefresh(80)
    }

    return () => {
      cancelled = true
      window.clearTimeout(refreshTimer)
    }
  }, [])

  useEffect(() => {
    if (!isRevealed) return
    const timer = window.setTimeout(() => {
      ScrollTrigger.refresh(true)
    }, 80)
    return () => window.clearTimeout(timer)
  }, [isRevealed])

  return (
    <div className="min-h-screen bg-background text-foreground antialiased selection:bg-accent selection:text-accent-foreground flex flex-col overflow-x-clip">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to content
      </a>

      <LandingNav isRevealed={isRevealed} />
      <FloatingScrollIndicator />

      <main
        id="landing-main"
        tabIndex={-1}
        className="relative flex-1 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <LandingHero isRevealed={isRevealed} onFieldReady={onHeroFieldReady} />
        <LandingProblemSection />
        <LandingClvValueSection />
        <LandingProductShowcase />
        <LandingRetentionSection />
      </main>

      <LandingFooter />
    </div>
  )
}

export default LandingView
