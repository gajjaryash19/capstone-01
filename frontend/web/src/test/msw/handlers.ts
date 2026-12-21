import { http, HttpResponse } from 'msw'
import { API_BASE_URL } from '@/config/constants'
import type {
  ActionCenterResponse,
  CustomerDetailResponse,
  CustomerSummaryResponse,
  DashboardSummaryResponse,
  DatasetListResponse,
  ModelEvaluationResponse,
  PaginatedResponse,
} from '@/services/analytics'
import type { CsvPreviewResponse, UploadJobResponse } from '@/services/uploads'

export const mockSummaryResponse: DashboardSummaryResponse = {
  cutoffDate: '2025-11-26',
  currency: 'GBP',
  totalCustomers: 2,
  historicalRevenue: 450,
  predictedClvTotal: 320,
  averageClv: 160,
  repeatPurchaseRate: 50,
  highValueCount: 1,
  atRiskCount: 0,
  kpis: [
    {
      id: 'historical-revenue',
      title: 'Historical net revenue',
      value: 'GBP 450.00',
      numericValue: 450,
      change: '',
      changeType: 'neutral',
      period: 'through cutoff',
      secondaryContext: 'Observed through 2025-11-26',
      icon: 'revenue',
    },
  ],
  trajectory: [],
  tierDistribution: [],
  segmentHealth: [],
  actionableInsights: [],
  modelMetadata: {
    name: 'RandomForestRegressor',
    version: 'user-csv-v1',
    lastRunTimestamp: '2025-11-27T10:00:00Z',
    trainingCohortSize: 2,
    cutoffDate: '2025-11-26',
    horizonDays: 90,
    evaluationStatus: 'available',
    policyVersion: 'dynamic-csv-v1',
    policyStatus: 'user_uploaded',
    currency: 'GBP',
  },
}

export const mockCustomersList: CustomerSummaryResponse[] = [
  {
    id: 'CUST-001',
    name: 'Ada Lovelace',
    email: 'ada@example.test',
    company: null,
    country: 'United Kingdom',
    segment: 'Champions',
    status: 'active',
    predictedClv: 210,
    historicalRevenue: 300,
    totalOrders: 4,
    averageOrderValue: 75,
    lastPurchaseDate: '2025-11-20',
    joinedDate: '2025-01-10',
    churnRisk: 'low',
    churnProbability: 0.12,
  },
  {
    id: 'CUST-002',
    name: 'Grace Hopper',
    email: 'grace@example.test',
    company: null,
    country: 'United States',
    segment: 'Loyal Customers',
    status: 'active',
    predictedClv: 110,
    historicalRevenue: 150,
    totalOrders: 2,
    averageOrderValue: 75,
    lastPurchaseDate: '2025-10-15',
    joinedDate: '2025-03-05',
    churnRisk: 'moderate',
    churnProbability: 0.34,
  },
]

export const mockCustomerDetail: CustomerDetailResponse = {
  ...mockCustomersList[0],
  rfm: {
    frequency: 4,
    recencyDays: 6,
    monetaryValue: 75,
    historicalRevenue: 300,
    snapshotDate: '2025-11-26',
    pActive: 0.88,
  },
  prediction: {
    modelRunId: 'csv_job123_2025-11-26',
    modelVersion: 'user-csv-v1',
    predicted90dRevenue: 210,
    predictedOrders: null,
    confidenceLow: null,
    confidenceHigh: null,
    cutoffDate: '2025-11-26',
    horizonDays: 90,
    generatedAt: '2025-11-27T10:00:00Z',
  },
}

export const mockModelEvaluation: ModelEvaluationResponse = {
  modelRunId: 'csv_job123_2025-11-26',
  modelName: 'RandomForestRegressor',
  version: 'user-csv-v1',
  cutoffDate: '2025-11-26',
  horizonDays: 90,
  dataSourceVersion: 'csv:sample.csv',
  policyVersion: 'dynamic-csv-v1',
  policyStatus: 'user_uploaded',
  currency: 'GBP',
  trainingCohortSize: 2,
  status: 'completed',
  splits: {
    test: [
      {
        metricName: 'RandomForestRegressor.MAE',
        metricValue: 18.4,
        sampleCount: 2,
        isBaseline: false,
      },
      { metricName: 'baseline_prev90.MAE', metricValue: 24.1, sampleCount: 2, isBaseline: true },
    ],
  },
  comparison: [
    {
      metric: 'MAE',
      baselineName: 'baseline_prev90',
      baseline: 24.1,
      model: 18.4,
      improvementPct: 23.65,
    },
  ],
  limitations: ['Evaluated on uploaded CSV split only.'],
}

export const mockPreviewResponse: CsvPreviewResponse = {
  filename: 'orders.csv',
  columns: ['customer_id', 'order_date', 'amount', 'country'],
  totalRows: 120,
  sampleRows: [
    {
      customer_id: 'C-101',
      order_date: '2025-10-01',
      amount: '149.50',
      country: 'United Kingdom',
    },
  ],
  suggestedMapping: {
    customerId: 'customer_id',
    invoiceDate: 'order_date',
    invoiceId: null,
    amountMode: 'line_total',
    amountColumn: 'amount',
    quantityColumn: null,
    unitPriceColumn: null,
    countryColumn: 'country',
    customerNameColumn: null,
    customerEmailColumn: null,
    segmentColumn: null,
    currencyColumn: null,
  },
}

export const mockCompletedJob: UploadJobResponse = {
  jobId: 'job-completed-1',
  filename: 'orders.csv',
  status: 'completed',
  stage: 'completed',
  currency: 'USD',
  horizonDays: 90,
  rawRows: 120,
  cleanRows: 112,
  customersProcessed: 38,
  modelRunId: 'csv_jobcomp_2025-10-30',
  cutoffDate: '2025-10-30',
  evaluationMode: 'out_of_time_rf',
  summaryNotes: {
    raw_rows: 120,
    clean_rows: 112,
    dropped_missing_customer: 5,
    dropped_invalid_date: 2,
    dropped_invalid_amount: 1,
    duplicate_rows_removed: 0,
  },
  errorMessage: null,
  createdAt: '2025-11-01T09:30:00Z',
  completedAt: '2025-11-01T09:30:05Z',
}

export const mockDatasetsResponse: DatasetListResponse = {
  workspaceName: 'My Store Workspace',
  activeDatasetId: 'demo-uci-retail-v1',
  activeOwnerId: 'system',
  datasets: [
    {
      datasetId: 'demo-uci-retail-v1',
      ownerId: 'system',
      name: 'Demo: Online Retail II (Reference)',
      sourceFilename: 'online_retail_II.xlsx',
      currency: 'GBP',
      horizonDays: 90,
      dateMin: '2009-12-01',
      dateMax: '2011-12-10',
      status: 'ready',
      customerCount: 2,
      modelRunId: 'csv_job123_2025-11-26',
      isDemo: true,
      isEditable: false,
      createdAt: '2025-11-27T10:00:00Z',
    },
  ],
}

export const mockActionsResponse: ActionCenterResponse = {
  datasetId: 'demo-uci-retail-v1',
  currency: 'GBP',
  cutoffDate: '2025-11-26',
  bestGoingQuiet: [
    {
      email: 'grace@example.test',
      customerId: 'CUST-002',
      name: 'Grace Hopper',
      country: 'United States',
      segment: 'Loyal Customers',
      churnRisk: 'moderate',
      recencyDays: 42,
      totalOrders: 2,
      historicalRevenue: 150,
      predictedClv: 110,
      pActive: 0.66,
      reason: 'Ordered 2 times before (GBP 150.00), now quiet for 42 days.',
    },
  ],
  likelyToBuySoon: [
    {
      customerId: 'CUST-001',
      name: 'Ada Lovelace',
      country: 'United Kingdom',
      segment: 'Champions',
      churnRisk: 'low',
      recencyDays: 6,
      totalOrders: 4,
      historicalRevenue: 300,
      predictedClv: 210,
      pActive: 0.88,
      reason: 'Bought 4 times recently (last 6 days ago); strong 90-day outlook.',
    },
  ],
  sleepingCustomers: [],
}

export const defaultHandlers = [
  http.get(`${API_BASE_URL}/health`, () => HttpResponse.json({ status: 'ok' })),
  http.get(`${API_BASE_URL}/api/v1/system`, () =>
    HttpResponse.json({ app_name: 'Vyora', version: '0.1.0', status: 'ok' }),
  ),
  http.get(`${API_BASE_URL}/api/v1/datasets`, () => HttpResponse.json(mockDatasetsResponse)),
  http.patch(`${API_BASE_URL}/api/v1/datasets/:datasetId`, () =>
    HttpResponse.json(mockDatasetsResponse.datasets[0]),
  ),
  http.delete(
    `${API_BASE_URL}/api/v1/datasets/:datasetId`,
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.delete(`${API_BASE_URL}/api/v1/workspace`, () =>
    HttpResponse.json({
      status: 'deleted',
      datasetsDeleted: 0,
      uploadJobsDeleted: 0,
      customersDeleted: 0,
    }),
  ),
  http.get(`${API_BASE_URL}/api/v1/audit-logs`, () => HttpResponse.json({ events: [] })),
  http.get(`${API_BASE_URL}/api/v1/actions`, () => HttpResponse.json(mockActionsResponse)),
  http.get(`${API_BASE_URL}/api/v1/summary`, () => HttpResponse.json(mockSummaryResponse)),
  http.get(`${API_BASE_URL}/api/v1/customers`, () => {
    const payload: PaginatedResponse<CustomerSummaryResponse> = {
      items: mockCustomersList,
      total: mockCustomersList.length,
      page: 1,
      pageSize: 10,
      totalPages: 1,
    }
    return HttpResponse.json(payload)
  }),
  http.get(`${API_BASE_URL}/api/v1/customers/:customerId`, () =>
    HttpResponse.json(mockCustomerDetail),
  ),
  http.get(`${API_BASE_URL}/api/v1/model/evaluation`, () => HttpResponse.json(mockModelEvaluation)),
  http.get(`${API_BASE_URL}/api/v1/model/runs`, () => HttpResponse.json({ runs: [] })),
  http.get(`${API_BASE_URL}/api/v1/workspace/members`, () => HttpResponse.json({ members: [] })),
  http.get(`${API_BASE_URL}/api/v1/uploads`, () => HttpResponse.json([mockCompletedJob])),
  http.post(`${API_BASE_URL}/api/v1/uploads/preview`, () => HttpResponse.json(mockPreviewResponse)),
  http.post(`${API_BASE_URL}/api/v1/uploads/analyze`, () =>
    HttpResponse.json({ ...mockCompletedJob, status: 'queued', stage: 'queued' }, { status: 202 }),
  ),
  http.get(`${API_BASE_URL}/api/v1/uploads/:jobId`, ({ params }) =>
    HttpResponse.json({ ...mockCompletedJob, jobId: String(params.jobId) }),
  ),
]
