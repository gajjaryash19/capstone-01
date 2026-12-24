export const GLOSSARY_DEFINITIONS = {
  expected_90d:
    'Estimated sales from this customer over the next 90 days, with returns subtracted. This is not profit or lifetime value.',
  cutoff_date:
    'The last day of past orders we look at before predicting the next 90 days. Newer orders are kept separate so the check stays fair.',
  rule_risk:
    'Risk level based on simple rules: how long since their last order, how often they buy, and how much they spent. It is not a separate AI model.',
  p_active:
    'A simple guess at whether this buyer is likely to come back, based on how long it has been since their last order compared to their usual gap.',
  rfm: 'Your customer summary: how recently they bought, how many orders they placed, and how much they spent after returns.',
  mae: 'How far off forecasts were on average, in your currency. Lower is better.',
  rmse: 'An error score that counts big misses more heavily than small ones. Lower is better.',
  baseline:
    'Simple guesses (like repeating their last 90 days of spend or average daily spend) shown beside our forecast so you can see if the model actually helps.',
} as const

export type GlossaryTermKey = keyof typeof GLOSSARY_DEFINITIONS
