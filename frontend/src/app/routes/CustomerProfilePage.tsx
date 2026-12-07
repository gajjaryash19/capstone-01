import { useParams, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { DATA_MODE } from '@/config/constants'
import { analyticsService } from '@/services/analytics'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@/lib/formatters'
import { getStaggerContainer, getItemVariants } from '@/styles/motion'
import {
  MOCK_CUSTOMERS,
  CustomerProfileHeader,
  CustomerProfileKpiCards,
  CustomerValueAnalysisCard,
  CustomerPurchaseBehaviorCard,
  CustomerRetentionIntelligenceCard,
  CustomerAnalyticalInsightCard,
  CustomerNotFound,
} from '@/features/customers'

function LiveCustomerProfilePage() {
  const { customerId } = useParams<{ customerId: string }>()
  const navigate = useNavigate()
  const query = useQuery({
    queryKey: ['analytics', 'customer', customerId],
    queryFn: () => analyticsService.getCustomer(customerId ?? ''),
    enabled: Boolean(customerId),
  })
  const customer = query.data
  const currency = 'GBP'

  if (!customerId) {
    return <p className="p-6 text-sm text-muted-foreground">No customer ID was provided.</p>
  }

  if (query.isPending) {
    return (
      <p className="p-6 text-sm text-muted-foreground" role="status">
        Loading customer record…
      </p>
    )
  }

  if (query.error || !customer) {
    return (
      <Card className="p-6">
        <PageHeader
          title="Customer record unavailable"
          description={customerId ?? 'No customer ID'}
        />
        <p className="mt-4 text-sm text-destructive" role="alert">
          {query.error instanceof Error
            ? query.error.message
            : 'No customer record was returned by the API.'}
        </p>
        <div className="mt-4 flex gap-2">
          <Button variant="outline" onClick={() => void query.refetch()}>
            Retry
          </Button>
          <Button variant="outline" onClick={() => navigate('/app/customers')}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to customers
          </Button>
        </div>
      </Card>
    )
  }

  const fields: Array<[string, string]> = [
    ['Company', customer.company ?? 'Not available'],
    ['Email', customer.email ?? 'Not available'],
    ['Country', customer.country ?? 'Not available'],
    ['Source segment', customer.segment ?? 'Not available'],
    ['Status', customer.status ?? 'Not available'],
    ['First purchase', formatDate(customer.joinedDate)],
    ['Last purchase', formatDate(customer.lastPurchaseDate)],
    ['Observed purchase count', formatNumber(customer.totalOrders)],
    ['Historical net revenue', formatCurrency(customer.historicalRevenue, currency)],
    ['Average order value', formatCurrency(customer.averageOrderValue, currency)],
    ['Churn risk', customer.churnRisk ?? 'Not available'],
    [
      'Churn probability',
      customer.churnProbability === null
        ? 'Not available'
        : formatPercent(customer.churnProbability * 100),
    ],
    [
      'P(active)',
      customer.rfm?.pActive === null || customer.rfm?.pActive === undefined
        ? 'Not available'
        : formatPercent(customer.rfm.pActive * 100),
    ],
    ['RFM snapshot', formatDate(customer.rfm?.snapshotDate)],
  ]

  const metrics = [
    [
      'Predicted 90-day revenue',
      formatCurrency(customer.prediction?.predicted90dRevenue ?? null, currency),
    ],
    ['Historical net revenue', formatCurrency(customer.historicalRevenue, currency)],
    ['Distinct purchases', formatNumber(customer.rfm?.frequency ?? customer.totalOrders)],
    ['Days since last purchase', formatNumber(customer.rfm?.recencyDays ?? null)],
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5 sm:space-y-6"
    >
      <PageHeader
        title={customer.name ?? customer.id}
        description={`Customer record ${customer.id}. Monetary values are signed GBP net revenue.`}
        badge={
          <Badge variant="neutral" dot>
            Live API
          </Badge>
        }
        actions={
          <Button variant="outline" onClick={() => navigate('/app/customers')}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Customers
          </Button>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
          </Card>
        ))}
      </div>
      <Card className="p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Customer details</h2>
        <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 break-words text-sm">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card className="p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Model forecast</h2>
        {customer.prediction ? (
          <dl className="mt-4 grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Model</dt>
              <dd className="mt-1 text-sm">{customer.prediction.modelVersion}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Cutoff date</dt>
              <dd className="mt-1 text-sm">{formatDate(customer.prediction.cutoffDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Horizon</dt>
              <dd className="mt-1 text-sm">{formatNumber(customer.prediction.horizonDays)} days</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Confidence low</dt>
              <dd className="mt-1 text-sm">
                {formatCurrency(customer.prediction.confidenceLow, currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Confidence high</dt>
              <dd className="mt-1 text-sm">
                {formatCurrency(customer.prediction.confidenceHigh, currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Predicted orders</dt>
              <dd className="mt-1 text-sm">{formatNumber(customer.prediction.predictedOrders)}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            No forecast is available for this customer.
          </p>
        )}
      </Card>
      <p className="text-xs text-muted-foreground">
        Forecasts are fixed-horizon revenue proxies, not lifetime profit. Insights and customer
        classifications are not supplied by the live API.
      </p>
    </motion.div>
  )
}

function DemoCustomerProfilePage() {
  const { customerId } = useParams<{ customerId: string }>()
  const shouldReduceMotion = useReducedMotion()

  const customer = MOCK_CUSTOMERS.find((c) => c.id === customerId)

  if (!customer) {
    return (
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <CustomerNotFound customerId={customerId} />
      </motion.div>
    )
  }

  const containerVariants = getStaggerContainer(shouldReduceMotion, 0.05)
  const itemVariants = getItemVariants(shouldReduceMotion)

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-5 sm:space-y-6"
    >
      {/* Profile Header & Identity */}
      <motion.div variants={itemVariants}>
        <CustomerProfileHeader customer={customer} />
      </motion.div>

      {/* Profile KPI Cards */}
      <motion.section variants={itemVariants} aria-label="Customer KPI Summary">
        <CustomerProfileKpiCards customer={customer} />
      </motion.section>

      {/* Main Customer Valuation & Benchmark Analysis */}
      <motion.section variants={itemVariants} aria-label="Valuation and Benchmark Analysis">
        <CustomerValueAnalysisCard customer={customer} />
      </motion.section>

      {/* Behavioral Analysis & Retention Intelligence Grid */}
      <motion.div
        variants={itemVariants}
        className="grid gap-5 sm:gap-6 grid-cols-1 lg:grid-cols-2"
      >
        <CustomerPurchaseBehaviorCard customer={customer} />
        <CustomerRetentionIntelligenceCard customer={customer} />
      </motion.div>

      {/* Analytical Insight & Strategic Recommendation */}
      <motion.section variants={itemVariants} aria-label="Analytical Insights">
        <CustomerAnalyticalInsightCard customer={customer} />
      </motion.section>

      {/* Model Attribution and Evaluation Footer */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground pt-2 border-t border-border/60"
      >
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-foreground/60" />
          <span>Evaluation Engine: BG/NBD + Gamma-Gamma v2.4</span>
          <span>•</span>
          <span>Cohort Reference: 2026-11-19</span>
        </div>
        <div className="font-mono text-muted-foreground/80">
          Account Intelligence Record: {customer.id}
        </div>
      </motion.div>
    </motion.div>
  )
}

export function CustomerProfilePage() {
  return DATA_MODE === 'api' ? <LiveCustomerProfilePage /> : <DemoCustomerProfilePage />
}

export default CustomerProfilePage
