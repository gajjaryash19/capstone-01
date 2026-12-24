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
          title="Smaller customer lists can swing more. Look at patterns over several weeks before making big changes."
        >
          Small list ({formatNumber(totalCustomers)} customers — rougher estimates)
        </Badge>
      )}
      {isFallbackRate && (
        <Badge
          variant="warning"
          dot
          title="This file does not cover enough months to train a full forecast, so Vyora uses each customer's past daily average."
        >
          Short date range (using daily average)
        </Badge>
      )}
      {showRuleBasedNote && (
        <Badge
          variant="neutral"
          title="Customer groups and risk labels use simple rules based on recent orders. Expected 90-day sales come from the forecast model."
        >
          Simple-rule groups &amp; risk
        </Badge>
      )}
    </div>
  )
}
