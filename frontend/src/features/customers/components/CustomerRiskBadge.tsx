import { Badge, type BadgeProps } from '@/components/ui/Badge'

const RISK_VARIANT: Record<string, BadgeProps['variant']> = {
  low: 'success',
  moderate: 'warning',
  high: 'destructive',
}

const RISK_LABELS: Record<'short' | 'full', Record<string, string>> = {
  short: {
    low: 'Low',
    moderate: 'Moderate',
    high: 'High',
  },
  full: {
    low: 'Low Risk',
    moderate: 'Moderate',
    high: 'High Risk',
  },
}

interface CustomerRiskBadgeProps {
  risk: string
  format?: 'short' | 'full' | 'lowercase'
  className?: string
}

/** Shared churn-risk status pill used across customer table, mobile cards, and quick inspect. */
export function CustomerRiskBadge({ risk, format = 'short', className }: CustomerRiskBadgeProps) {
  const normalized = risk.toLowerCase()
  const variant = RISK_VARIANT[normalized] ?? 'neutral'
  const label = format === 'lowercase' ? `${risk} risk` : (RISK_LABELS[format][normalized] ?? risk)
  const isFallback = format !== 'lowercase' && !RISK_LABELS[format][normalized]

  return (
    <Badge
      variant={variant}
      dot
      className={[format === 'lowercase' || isFallback ? 'capitalize' : '', className]
        .filter(Boolean)
        .join(' ')}
    >
      {label}
    </Badge>
  )
}
