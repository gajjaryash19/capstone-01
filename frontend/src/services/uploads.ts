import { apiClient } from '@/lib/api-client'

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
}

export interface CsvPreviewResponse {
  filename: string
  columns: string[]
  totalRows: number
  sampleRows: Array<Record<string, string | null>>
  suggestedMapping: SuggestedCsvMapping
}

export interface CsvAnalyzeRequest {
  filename: string
  csvText: string
  mapping: CsvColumnMapping
  currency: string
  horizonDays?: number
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

export interface UploadJobResponse {
  jobId: string
  filename: string
  status: 'queued' | 'processing' | 'completed' | 'failed'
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
  errorMessage: string | null
  createdAt: string
  completedAt: string | null
}

const UPLOAD_TIMEOUT_MS = 60_000

export const uploadsService = {
  previewCsv: (filename: string, csvText: string) =>
    apiClient<CsvPreviewResponse>('/api/v1/uploads/preview', {
      method: 'POST',
      body: JSON.stringify({ filename, csvText }),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),

  analyzeCsv: (payload: CsvAnalyzeRequest) =>
    apiClient<UploadJobResponse>('/api/v1/uploads/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: UPLOAD_TIMEOUT_MS,
    }),

  listJobs: () => apiClient<UploadJobResponse[]>('/api/v1/uploads'),

  getJob: (jobId: string) =>
    apiClient<UploadJobResponse>(`/api/v1/uploads/${encodeURIComponent(jobId)}`),
}
