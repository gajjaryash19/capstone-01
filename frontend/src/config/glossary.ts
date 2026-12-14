export const GLOSSARY_DEFINITIONS = {
  expected_90d:
    'Expected spend in the next 90 days: signed net revenue (orders minus returns) forecasted after the cutoff date. Not total lifetime value or profit.',
  cutoff_date:
    'Cutoff date: the reference date splitting history from the 90-day test window. Only orders before this date build features, preventing data leakage.',
  rule_risk:
    'Rule-based risk score: tier assigned from recency, order frequency, and net spend thresholds — not a trained churn ML model.',
  p_active:
    'Chance still buying (rule-based): heuristic estimate derived from how recently the buyer ordered compared to their cadence.',
  rfm: 'RFM stands for Recency (days since last order), Frequency (order count), and Monetary (signed historical net spend).',
  mae: 'Average miss in money (MAE): mean absolute gap between predicted 90-day spend and actual holdout spend. Lower is better.',
  rmse: 'Miss size weighting large errors (RMSE): root mean squared error; penalizes large misses more heavily than small ones. Lower is better.',
  baseline:
    'Simple baseline guess: naive rules (last 90 days of spend and historical daily rate) shown beside the model to test real lift.',
} as const

export type GlossaryTermKey = keyof typeof GLOSSARY_DEFINITIONS
