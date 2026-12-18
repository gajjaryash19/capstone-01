import { Badge } from '@/components/ui/Badge'
import { formatNumber } from '@/lib/formatters'

interface ConfidenceQualityBadgesProps {
  totalCustomers?: number | null
  evaluationStatus?: string | null
  showRuleBasedNote?: boolean
  className?: string
}

export function ConfidenceQualityBadges({
  totalCustomers,
  evaluationStatus,
  showRuleBasedNote = false,
  className = '',
}: ConfidenceQualityBadgesProps) {
  const isSmallDataset =
    totalCustomers !== null &&
    totalCustomers !== undefined &&
    totalCustomers > 0 &&
    totalCustomers < 50
  const isFallbackRate =
    evaluationStatus === 'fallback_rate_only' || evaluationStatus === 'short_history'

  if (!isSmallDataset && !isFallbackRate && !showRuleBasedNote) {
    return null
  }

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${className}`.trim()}
      aria-label="Forecast confidence and scoring method notes"
    >
      {isSmallDataset && (
        <Badge
          variant="warning"
          dot
          title="Smaller customer lists have wider swings. Look at patterns across several weeks before taking big actions."
        >
          Small dataset ({formatNumber(totalCustomers)} customers — noisier patterns)
        </Badge>
      )}
      {isFallbackRate && (
        <Badge
          variant="warning"
          dot
          title="This dataset covers too short a time span for holdout model training, so Vyora uses historical daily spend rate."
        >
          Short-history estimate (daily spend rate)
        </Badge>
      )}
      {showRuleBasedNote && (
        <Badge
          variant="neutral"
          title="Segments and risk labels come from simple recency and order rules. Expected 90-day spend uses the forecast model."
        >
          Rule-based segments &amp; risk
        </Badge>
      )}
    </div>
  )
}
