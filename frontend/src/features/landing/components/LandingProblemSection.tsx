import { useRef } from 'react'
import { ArrowDownRight } from 'lucide-react'
import { gsap } from '@/lib/motion/gsap'
import { useGsapAnimation } from '@/lib/motion/useGsapAnimation'
import { prefersReducedMotion } from '@/lib/motion/device'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

interface ManifestoWord {
  text: string
  accent?: boolean
}

const MANIFESTO_WORDS: ManifestoWord[] = [
  { text: 'Past' },
  { text: 'order' },
  { text: 'totals' },
  { text: 'tell' },
  { text: 'you' },
  { text: 'what' },
  { text: 'happened' },
  { text: 'yesterday.' },
  { text: 'Vyora' },
  { text: 'models' },
  { text: 'what' },
  { text: 'each' },
  { text: 'customer' },
  { text: 'is' },
  { text: 'likely', accent: true },
  { text: 'to', accent: true },
  { text: 'spend', accent: true },
  { text: 'across' },
  { text: 'the' },
  { text: 'next' },
  { text: '90', accent: true },
  { text: 'days—', accent: true },
  { text: 'tested' },
  { text: 'on' },
  { text: 'months' },
  { text: 'it' },
  { text: 'has' },
  { text: 'never' },
  { text: 'seen.' },
]

export function LandingProblemSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const manifestoRef = useRef<HTMLHeadingElement>(null)
  const { scrollTo } = useSmoothScroll()
  const { resolvedTheme } = useTheme()

  useGsapAnimation(
    () => {
      if (!sectionRef.current || !manifestoRef.current) return
      const wordEls = manifestoRef.current.querySelectorAll<HTMLElement>('[data-word]')
      if (!wordEls.length) return

      if (prefersReducedMotion()) {
        gsap.set(wordEls, { clearProps: 'color,opacity' })
        return
      }

      const styles = getComputedStyle(document.documentElement)
      const mutedInk = styles.getPropertyValue('--foreground-subtle').trim() || '#8b93a3'
      const primaryInk = styles.getPropertyValue('--foreground').trim() || '#f4f5f6'
      const accentInk = styles.getPropertyValue('--accent').trim() || '#a4b7ff'

      gsap.set(wordEls, { opacity: 1, color: mutedInk })

      const targetColor = (_i: number, el: HTMLElement) =>
        el.dataset.accent === '1' ? accentInk : primaryInk

      const mm = gsap.matchMedia()
      mm.add('(min-width: 768px)', () => {
        gsap.to(wordEls, {
          color: targetColor,
          stagger: 0.04,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 76%',
            end: 'center 42%',
            scrub: 0.45,
          },
        })
      })

      mm.add('(max-width: 767px)', () => {
        gsap.to(wordEls, {
          color: targetColor,
          duration: 0.5,
          stagger: 0.025,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            once: true,
          },
        })
      })
    },
    { scope: sectionRef, dependencies: [resolvedTheme] },
  )

  return (
    <section
      id="problem"
      ref={sectionRef}
      aria-label="Core forecasting manifesto"
      className={cn(
        'relative z-10 -mt-8 scroll-mt-24 rounded-t-[28px] sm:rounded-t-[36px] border-t border-border bg-surface text-foreground pt-24 pb-24 sm:pt-32 sm:pb-32 lg:pt-36 lg:pb-36 transition-colors',
      )}
    >
      <div className="mx-auto max-w-[1360px] px-5 sm:px-8 lg:px-12 space-y-16 sm:space-y-24">
        <h2
          ref={manifestoRef}
          className="font-display max-w-5xl text-[clamp(2rem,4.5vw,4.15rem)] font-semibold tracking-[-0.04em] leading-[1.08]"
        >
          {MANIFESTO_WORDS.map((word, idx) => (
            <span key={idx}>
              <span
                data-word
                data-accent={word.accent ? '1' : '0'}
                className={cn('inline-block', word.accent && 'text-accent')}
              >
                {word.text}
              </span>{' '}
            </span>
          ))}
        </h2>

        {/* Asymmetric Dual Scope Footer */}
        <div className="grid grid-cols-1 items-end gap-8 border-t border-border pt-8 sm:pt-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-2">
            <div className="font-mono text-xs text-accent">Scope and horizon</div>
            <p className="text-sm sm:text-base leading-[1.68] text-foreground-muted text-pretty">
              Vyora forecasts 90 days of signed net revenue—gross orders minus returns and
              cancellations. It does not claim infinite lifetime value or invent profit figures
              where margins are unknown.
            </p>
          </div>

          <div className="md:col-span-5 space-y-2">
            <div className="font-mono text-xs text-accent">Empirical validation</div>
            <p className="text-sm sm:text-base leading-[1.68] text-foreground-muted text-pretty">
              Every trained cohort forecast sits directly beside naive historical averages in the
              evaluation view so teams judge real incremental lift for themselves.
            </p>
          </div>

          <div className="md:col-span-2 flex md:justify-end">
            <button
              type="button"
              onClick={() => scrollTo('#understand-value', { offset: -64 })}
              className="group inline-flex items-center gap-2 rounded-full border border-border-strong px-4 py-2 text-xs font-medium text-foreground transition-colors cursor-pointer whitespace-nowrap hover-fine:hover:bg-foreground hover-fine:hover:text-background hover-fine:hover:border-transparent active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Five signals</span>
              <ArrowDownRight
                className="h-3.5 w-3.5 transition-transform duration-200 hover-fine:group-hover:translate-x-0.5 hover-fine:group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

export default LandingProblemSection
