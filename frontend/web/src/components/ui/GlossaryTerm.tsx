import { HelpCircle } from 'lucide-react'
import { SimpleTooltip } from '@/components/ui/Tooltip'
import { GLOSSARY_DEFINITIONS, type GlossaryTermKey } from '@/config/glossary'
import { cn } from '@/lib/utils'

interface GlossaryTermProps {
  termKey: GlossaryTermKey
  label: string
  className?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
}

export function GlossaryTerm({ termKey, label, className, side = 'top' }: GlossaryTermProps) {
  const definition = GLOSSARY_DEFINITIONS[termKey]

  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <span>{label}</span>
      <SimpleTooltip
        content={<span className="block max-w-xs leading-relaxed">{definition}</span>}
        side={side}
      >
        <button
          type="button"
          aria-label={`Explain ${label}`}
          className="inline-flex h-6 w-6 items-center justify-center rounded-full text-foreground-subtle hover-fine:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-help shrink-0"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </SimpleTooltip>
    </span>
  )
}
