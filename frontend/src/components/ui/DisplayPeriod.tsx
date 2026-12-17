import { cn } from '@/lib/utils'

export interface DisplayPeriodProps {
  className?: string
  decorativeOnly?: boolean
}

/**
 * Optical geometric circular full stop for `Bricolage Grotesque` display headlines.
 * Replaces the typeface's boxy squircle period glyph with an analytically anti-aliased
 * SVG circle locked cleanly to the baseline and stroke weight.
 */
export function DisplayPeriod({ className, decorativeOnly = false }: DisplayPeriodProps) {
  return (
    <span
      className={cn(
        'relative inline-block ml-[0.042em] mr-[0.015em] align-baseline select-text',
        className,
      )}
    >
      {!decorativeOnly && <span className="sr-only">.</span>}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="block w-[0.142em] h-[0.142em] translate-y-[0.003em] overflow-visible"
      >
        <circle cx="12" cy="12" r="11.2" fill="currentColor" />
      </svg>
    </span>
  )
}

/**
 * Replaces '.' punctuation within a single inline display string run with
 * `<DisplayPeriod decorativeOnly />`, gluing each preceding word cleanly so
 * periods never orphan-wrap or lose baseline alignment.
 */
export function DisplayTextWithPeriods({ text }: { text: string }) {
  if (!text.includes('.')) return text

  const segments = text.split('.')
  return (
    <>
      {segments.map((segment, index) => {
        const hasPeriodAfter = index < segments.length - 1
        if (!hasPeriodAfter) {
          return segment || null
        }
        return (
          <span key={index} className="whitespace-nowrap">
            {segment}
            <DisplayPeriod decorativeOnly />
          </span>
        )
      })}
    </>
  )
}
