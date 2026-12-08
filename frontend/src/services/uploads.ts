import { API_BASE_URL } from '@/config/constants'
import { ApiError, apiClient } from '@/lib/api-client'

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
  summaryNotes: Record<string, unknown> | null
  errorMessage: string | null
  createdAt: string
  completedAt: string | null
}

async function postLongRequest<T>(endpoint: string, body: unknown): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`
  const controller = new AbortController()
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 60_000)

  try {
    const response = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const text = await response.text()
      let message = `Request failed (${response.status})`
      try {
        const parsed = JSON.parse(text) as { error?: { message?: string }; detail?: string }
        message = parsed?.error?.message || parsed?.detail || message
      } catch {
        if (text) message = text.slice(0, 240)
      }
      throw new ApiError(message, response.status)
    }

    return (await response.json()) as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('Upload timed out. Try a smaller CSV file.', 408, 'TIMEOUT')
    }
    throw error
  } finally {
    globalThis.clearTimeout(timeoutId)
  }
}

export const uploadsService = {
  previewCsv: (filename: string, csvText: string) =>
    postLongRequest<CsvPreviewResponse>('/api/v1/uploads/preview', { filename, csvText }),

  analyzeCsv: (payload: CsvAnalyzeRequest) =>
    postLongRequest<UploadJobResponse>('/api/v1/uploads/analyze', payload),

  listJobs: () => apiClient<UploadJobResponse[]>('/api/v1/uploads'),

  getJob: (jobId: string) =>
    apiClient<UploadJobResponse>(`/api/v1/uploads/${encodeURIComponent(jobId)}`),
}
