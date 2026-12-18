import { apiClient } from '@/lib/api-client'

export type DateFormatChoice = 'auto' | 'day_first' | 'month_first'
export type DecimalSeparatorChoice = '.' | ','

export interface ValidationCheckItem {
  key: string
  label: string
  status: 'pass' | 'warn' | 'fail'
  metric: string
  message: string
}

export interface ValidationSamplePair {
  raw: string | null
  parsed: string | null
}

export interface ValidationReportResponse {
  verdict: 'pass' | 'warn' | 'fail'
  checks: ValidationCheckItem[]
  dateSamples: ValidationSamplePair[]
  amountSamples: ValidationSamplePair[]
  cleanRows: number
  rawRows: number
  customerCount: number
}

export type AmountMode = 'line_total' | 'quantity_x_price'

export interface CsvColumnMapping {
  customerId: string
  invoiceDate: string
  invoiceId: string | null
  amountMode: AmountMode
  amountColumn: string | null
  quantityColumn: string | null
  unitPriceColumn: string | null
  countryColumn: string | null
  customerNameColumn: string | null
  customerEmailColumn: string | null
  segmentColumn: string | null
  currencyColumn: string | null
  productColumn?: string | null
}

export interface SuggestedCsvMapping {
  customerId: string | null
  invoiceDate: string | null
  invoiceId: string | null
  amountMode: AmountMode
  amountColumn: string | null
  quantityColumn: string | null
  unitPriceColumn: string | null
  countryColumn: string | null
  customerNameColumn: string | null
  customerEmailColumn: string | null
  segmentColumn: string | null
  currencyColumn: string | null
  productColumn?: string | null
}

export interface SavedMappingPreferences {
  mapping: CsvColumnMapping
  currency: string
  dateFormat: DateFormatChoice
  decimalSeparator: DecimalSeparatorChoice
  source: 'exact_headers' | 'matching_columns'
}

export interface CsvPreviewResponse {
  filename: string
  columns: string[]
  totalRows: number
  sampleRows: Array<Record<string, string | null>>
  suggestedMapping: SuggestedCsvMapping
  savedPreferences?: SavedMappingPreferences | null
  validationReport?: ValidationReportResponse | null
}

export interface CsvAnalyzeRequest {
  filename: string
  csvText: string
  mapping: CsvColumnMapping
  currency: string
  horizonDays?: number
  dateFormat?: DateFormatChoice
  decimalSeparator?: DecimalSeparatorChoice
  datasetName?: string
}

export interface UploadSummaryNotes {
  raw_rows?: number
  clean_rows?: number
  dropped_missing_customer?: number
  dropped_invalid_date?: number
  dropped_invalid_amount?: number
  duplicate_rows_removed?: number
  date_min?: string
  date_max?: string
  [key: string]: unknown
}

export interface UploadDriftAlert {
  metric: string
  label: string
  previousValue: number
  currentValue: number
  relativeShiftPct: number
  message: string
}

export interface UploadDriftSummary {
  comparedRunId: string
  comparedDatasetId: string
  hasDrift: boolean
  alerts: UploadDriftAlert[]
}

export interface UploadJobResponse {
  jobId: string
  filename: string
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled'
  stage: string
  currency: string
  horizonDays: number
  rawRows: number | null
  cleanRows: number | null
  customersProcessed: number | null
  modelRunId: string | null
  cutoffDate: string | null
  evaluationMode: string | null
  summaryNotes: UploadSummaryNotes | null
  driftSummary?: UploadDriftSummary | null
  datasetId?: string | null
  validationReport?: ValidationReportResponse | null
  errorMessage: string | null
  canRetry?: boolean
  canCancel?: boolean
  createdAt: string
  completedAt: string | null
}

const UPLOAD_TIMEOUT_MS = 60_000

export const uploadsService = {
  previewCsv: (
    filename: string,
    csvText: string,
    options?: {
      mapping?: CsvColumnMapping
      dateFormat?: DateFormatChoice
      decimalSeparator?: DecimalSeparatorChoice
      horizonDays?: number
    },
  ) => {
    const body: Record<string, unknown> = { filename, csvText }
    if (options?.mapping) body.mapping = options.mapping
    if (options?.dateFormat) body.dateFormat = options.dateFormat
    if (options?.decimalSeparator) body.decimalSeparator = options.decimalSeparator
    if (options?.horizonDays !== undefined) body.horizonDays = options.horizonDays
    return apiClient<CsvPreviewResponse>('/api/v1/uploads/preview', {
      method: 'POST',
      body: JSON.stringify(body),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    })
  },

  analyzeCsv: (payload: CsvAnalyzeRequest) =>
    apiClient<UploadJobResponse>('/api/v1/uploads/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),

  listJobs: () => apiClient<UploadJobResponse[]>('/api/v1/uploads'),

  getJob: (jobId: string) =>
    apiClient<UploadJobResponse>(`/api/v1/uploads/${encodeURIComponent(jobId)}`),

  cancelJob: (jobId: string) =>
    apiClient<UploadJobResponse>(`/api/v1/uploads/${encodeURIComponent(jobId)}/cancel`, {
      method: 'POST',
    }),

  retryJob: (jobId: string) =>
    apiClient<UploadJobResponse>(`/api/v1/uploads/${encodeURIComponent(jobId)}/retry`, {
      method: 'POST',
    }),
}
