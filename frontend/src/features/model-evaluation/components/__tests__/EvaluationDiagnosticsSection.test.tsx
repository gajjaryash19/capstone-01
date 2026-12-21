import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { EvaluationDiagnosticsSection } from '@/features/model-evaluation/components/EvaluationDiagnosticsSection'
import type { ModelEvaluationDiagnostics, ModelRunHistoryItem } from '@/services/analytics'

vi.mock('@/hooks/useChartTheme', () => ({
  useChartTheme: () => ({
    series2: '#3350c4',
    grid: '#e8e7e2',
    axis: '#5c5c66',
  }),
}))

const diagnostics: ModelEvaluationDiagnostics = {
  gainsLift: [
    {
      stage: 'test',
      model: 'xgboost',
      decile: 2,
      customerShare: 0.2,
      cumulativeRevenueCapture: 0.5,
      liftVsRandom: 2.5,
      customersIncluded: 20,
    },
    {
      stage: 'test',
      model: 'xgboost',
      decile: 5,
      customerShare: 0.5,
      cumulativeRevenueCapture: null,
      liftVsRandom: null,
      customersIncluded: 50,
    },
  ],
  spearmanRank: 0.85,
  intervalCoverage80: 0.75,
  bootstrapComparisons: [
    {
      baselineName: 'baseline_mean',
      metric: 'mae',
      meanImprovement: 2.5,
      ciLow: 1.5,
      ciHigh: 3.5,
      pModelBetter: 0.99,
      significant: true,
      nResamples: 200,
    },
    {
      baselineName: 'baseline_last_90d',
      metric: 'mae',
      meanImprovement: 0.2,
      ciLow: -0.5,
      ciHigh: 0.9,
      pModelBetter: 0.6,
      significant: false,
      nResamples: 200,
    },
  ],
  classifierVsRules: {
    sampleCount: 50,
    positiveRate: 0.2,
    classifierModel: 'Logistic regression',
    classifierRocAuc: 0.85,
    classifierBrier: 0.2,
    classifierAccuracy: 0.82,
    ruleBasedRocAuc: 0.7,
    ruleBasedBrier: 0.3,
    ruleBasedAccuracy: 0.7,
  },
  permutationImportance: [{ feature: 'total_spend', label: 'Total spend', importance: 0.5 }],
  rollingWindows: [
    {
      window: 'Rolling (2024-01-01)',
      evaluationEndExclusive: '2024-03-31',
      sampleCount: 42,
      mae: 23,
      rmse: 34,
      bias: -7,
      previous90Mae: 26,
    },
    { window: 'validation', sampleCount: 40, mae: 20, rmse: 35 },
  ],
}

const runs: ModelRunHistoryItem[] = [
  {
    modelRunId: 'run-001',
    datasetId: 'dataset-001',
    modelName: 'XGBoost',
    version: 'v2',
    cutoffDate: '2025-01-31',
    horizonDays: 90,
    currency: 'USD',
    trainingCohortSize: 100,
    status: 'completed',
    seed: 42,
    dataHash: 'abcdef1234567890',
    artifactHash: 'fedcba0987654321',
    artifactSizeBytes: 1234,
    createdAt: '2025-02-01',
  },
]

describe('EvaluationDiagnosticsSection', () => {
  it('renders evaluation diagnostics and saved model provenance', () => {
    render(<EvaluationDiagnosticsSection diagnostics={diagnostics} runs={runs} currency="USD" />)

    expect(screen.getByText('Top 20% Revenue Capture')).toBeInTheDocument()
    expect(screen.getByText('Cumulative Gains Curve')).toBeInTheDocument()
    expect(screen.getByText('Bootstrap Statistical Check (95% CI)')).toBeInTheDocument()
    expect(screen.getByText('Statistically significant')).toBeInTheDocument()
    expect(screen.getByText('Inconclusive')).toBeInTheDocument()
    expect(screen.getByText('Trained Buy Classifier vs Rule-Based Risk')).toBeInTheDocument()
    expect(screen.getByText('until 2024-03-31')).toBeInTheDocument()
    expect(screen.getByText('Prior 90d MAE')).toBeInTheDocument()
    expect(screen.getByText('Temporal Holdout Windows')).toBeInTheDocument()
    expect(screen.getByText('Saved Model Run History')).toBeInTheDocument()
    expect(screen.getByText('run-001')).toBeInTheDocument()
  })

  it('shows empty values when capture and optional metrics are unavailable', () => {
    const { container } = render(
      <EvaluationDiagnosticsSection
        diagnostics={{
          gainsLift: [
            {
              stage: 'test',
              model: 'xgboost',
              decile: 2,
              customerShare: 0.2,
              cumulativeRevenueCapture: null,
              liftVsRandom: null,
              customersIncluded: 20,
            },
          ],
          spearmanRank: null,
          intervalCoverage80: null,
        }}
        runs={[]}
        currency="USD"
      />,
    )

    expect(
      screen.getByText('Needs positive holdout sales to compute cumulative capture.'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(3)
    expect(
      container.querySelector(
        '[aria-label="Cumulative gains chart showing future sales capture by customer decile"]',
      ),
    ).not.toBeInTheDocument()
  })

  it('renders nothing when no diagnostics or run history are available', () => {
    const { container } = render(<EvaluationDiagnosticsSection runs={[]} currency="USD" />)

    expect(container).toBeEmptyDOMElement()
  })
})
