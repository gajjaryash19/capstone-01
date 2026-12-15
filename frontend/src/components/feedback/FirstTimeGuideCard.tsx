import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { prefetchRoute } from '@/lib/router/prefetch'

const ONBOARDING_DISMISSED_KEY = 'vyora_onboarding_dismissed'

const GUIDE_STEPS = [
  {
    step: '01',
    title: 'Upload an orders CSV (or try sample data)',
    detail: 'Map customer ID, order date, and net amount (or quantity × unit price).',
  },
  {
    step: '02',
    title: 'Inspect cleaning & missing-row counts',
    detail: 'Verify kept rows, dropped missing IDs, invalid dates/amounts, and date range.',
  },
  {
    step: '03',
    title: 'Check 90-day forecasts against baselines',
    detail: 'Compare expected spend, rule-based segments, and recorded scope limitations.',
  },
] as const

function readDismissedFlag(): boolean {
  try {
    return (
      typeof window !== 'undefined' && window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1'
    )
  } catch {
    return false
  }
}

function writeDismissedFlag(dismissed: boolean) {
  try {
    if (typeof window === 'undefined') return
    if (dismissed) {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1')
    } else {
      window.localStorage.removeItem(ONBOARDING_DISMISSED_KEY)
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

interface FirstTimeGuideCardProps {
  defaultOpen?: boolean
  showActions?: boolean
}

export function FirstTimeGuideCard({ defaultOpen, showActions = true }: FirstTimeGuideCardProps) {
  const [dismissed, setDismissed] = useState<boolean>(() =>
    defaultOpen !== undefined ? !defaultOpen : readDismissedFlag(),
  )

  const handleDismiss = () => {
    setDismissed(true)
    writeDismissedFlag(true)
  }

  const handleRestore = () => {
    setDismissed(false)
    writeDismissedFlag(false)
  }

  if (dismissed) {
    return (
      <div className="flex justify-end">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleRestore}
          className="h-7 gap-1.5 text-xs text-foreground-muted hover:text-foreground"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Show 3-Step Quick Guide</span>
        </Button>
      </div>
    )
  }

  return (
    <Card className="p-5 space-y-4 bg-surface/60">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-medium text-accent">First-Time Guide · 3 Steps</div>
          <h2 className="font-display text-sm sm:text-base font-semibold tracking-tight text-foreground">
            How Vyora works in 3 steps
          </h2>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss 3-step guide"
          className="rounded-md min-h-[28px] min-w-[28px] flex items-center justify-center text-foreground-muted hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {GUIDE_STEPS.map((item) => (
          <li
            key={item.step}
            className="rounded-lg border border-border/75 bg-background/70 p-4 space-y-1.5"
          >
            <div className="font-mono text-xs font-medium text-accent">{item.step}</div>
            <div className="text-xs sm:text-sm font-medium text-foreground">{item.title}</div>
            <p className="text-xs leading-relaxed text-foreground-muted">{item.detail}</p>
          </li>
        ))}
      </ol>

      {showActions && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button asChild size="sm">
            <Link to="/app/upload?sample=1" onPointerEnter={() => prefetchRoute('upload')}>
              <Sparkles className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Try Sample CSV
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/upload" onPointerEnter={() => prefetchRoute('upload')}>
              Upload Your Own CSV
            </Link>
          </Button>
        </div>
      )}
    </Card>
  )
}
