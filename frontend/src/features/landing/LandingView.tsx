import { useEffect } from 'react'
import { ScrollTrigger } from '@/lib/motion/gsap'
import { LandingNav } from './components/LandingNav'
import { LandingHero } from './components/LandingHero'
import { LandingProblemSection } from './components/LandingProblemSection'
import { LandingClvValueSection } from './components/LandingClvValueSection'
import { LandingRetentionSection } from './components/LandingRetentionSection'
import { LandingDataJourneySection } from './components/LandingDataJourneySection'
import { LandingProductShowcase } from './components/LandingProductShowcase'
import { LandingCtaSection } from './components/LandingCtaSection'
import { LandingFooter } from './components/LandingFooter'

export interface LandingViewProps {
  isRevealed?: boolean
}

export function LandingView({ isRevealed = true }: LandingViewProps) {
  useEffect(() => {
    document.title = 'Valora — Customer Lifetime Value Intelligence'
    window.scrollTo({ top: 0, behavior: 'instant' })

    const timer = setTimeout(() => {
      ScrollTrigger.refresh()
    }, 120)

    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="min-h-screen bg-background text-foreground antialiased selection:bg-foreground selection:text-background flex flex-col overflow-x-clip">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-foreground focus:shadow-lg"
      >
        Skip to content
      </a>
      <LandingNav isRevealed={isRevealed} />
      <main id="landing-main" tabIndex={-1} className="flex-1 outline-none">
        <LandingHero isRevealed={isRevealed} />
        <LandingProblemSection />
        <LandingClvValueSection />
        <LandingRetentionSection />
        <LandingDataJourneySection />
        <LandingProductShowcase />
        <LandingCtaSection />
      </main>
      <LandingFooter />
    </div>
  )
}

export default LandingView
