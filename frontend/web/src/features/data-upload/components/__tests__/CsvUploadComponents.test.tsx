import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { mockCompletedJob, mockPreviewResponse } from '@/test/msw/handlers'
import { server } from '@/test/msw/server'
import { CsvDropzone } from '../CsvDropzone'
import { CsvUploadView } from '../CsvUploadView'
import { UploadJobStatusCard } from '../UploadJobStatusCard'

vi.mock('@/lib/supabase', () => ({
  getSupabase: async () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
      refreshSession: async () => ({ data: { session: null }, error: null }),
    },
  }),
}))

function renderUploadView() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CsvUploadView />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('CsvUploadView and upload job status components', () => {
  it('handles dropped files, sample selection, loading, and validation messages', async () => {
    const user = userEvent.setup()
    const onSelectFile = vi.fn()
    const onUseSampleData = vi.fn()
    const file = new File(['id,date,amount'], 'orders.csv', { type: 'text/csv' })

    const { rerender } = render(
      <CsvDropzone
        disabled={false}
        isLoading={false}
        loadedFilename={null}
        errorMsg="Please choose a valid file."
        onSelectFile={onSelectFile}
        onUseSampleData={onUseSampleData}
      />,
    )

    const dropArea = screen.getByText('Drop a transaction CSV file here').parentElement
    if (!dropArea) throw new Error('CSV drop area was not rendered.')
    fireEvent.dragOver(dropArea)
    expect(dropArea).toHaveClass('border-accent')
    fireEvent.dragLeave(dropArea)
    expect(dropArea).not.toHaveClass('border-accent')
    fireEvent.drop(dropArea, { dataTransfer: { files: [file] } })
    expect(onSelectFile).toHaveBeenCalledWith(file)

    expect(screen.getByRole('alert')).toHaveTextContent('Please choose a valid file.')
    await user.click(screen.getByRole('button', { name: /Use Sample CSV/i }))
    expect(onUseSampleData).toHaveBeenCalledOnce()

    rerender(
      <CsvDropzone
        disabled={false}
        isLoading
        loadedFilename="orders.csv"
        errorMsg={null}
        onSelectFile={onSelectFile}
      />,
    )
    expect(screen.getByText('Loaded: orders.csv')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Choose Different CSV/i })).toBeDisabled()
  })

  it('loads upload history, previews mapped CSV columns, and displays completed analysis and cleaning breakdown', async () => {
    const user = userEvent.setup()
    let postedCurrency: string | undefined

    server.use(
      http.post(`${API_BASE_URL}/api/v1/uploads/analyze`, async ({ request }) => {
        const body = (await request.json()) as { currency?: string }
        postedCurrency = body.currency
        return HttpResponse.json(
          {
            ...mockCompletedJob,
            jobId: 'job-new-1',
            status: 'queued',
            stage: 'queued',
            rawRows: 90,
            cleanRows: 84,
            customersProcessed: 42,
            summaryNotes: {
              raw_rows: 90,
              clean_rows: 84,
              dropped_missing_customer: 3,
              dropped_invalid_date: 2,
              dropped_invalid_amount: 1,
              duplicate_rows_removed: 0,
              date_min: '2025-02-01',
              date_max: '2025-10-30',
            },
          },
          { status: 202 },
        )
      }),
      http.get(`${API_BASE_URL}/api/v1/uploads/:jobId`, ({ params }) =>
        HttpResponse.json({
          ...mockCompletedJob,
          jobId: String(params.jobId),
          rawRows: 90,
          cleanRows: 84,
          customersProcessed: 42,
          summaryNotes: {
            raw_rows: 90,
            clean_rows: 84,
            dropped_missing_customer: 3,
            dropped_invalid_date: 2,
            dropped_invalid_amount: 1,
            duplicate_rows_removed: 0,
            date_min: '2025-02-01',
            date_max: '2025-10-30',
          },
        }),
      ),
    )

    renderUploadView()

    expect(await screen.findByText('Recent Upload History')).toBeInTheDocument()
    expect(screen.getByText('orders.csv')).toBeInTheDocument()

    // Expand historical job row to verify missing/dropped row counts are visible
    await user.click(screen.getByRole('button', { name: /Details/i }))
    expect(await screen.findByText(/112 kept \(93\.3%\) · 8 dropped of 120/)).toBeInTheDocument()
    expect(screen.getByText('Missing Customer ID')).toBeInTheDocument()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const csvContent = 'customer_id,order_date,amount\nC-101,2025-10-01,149.50\n'
    const csvFile = new File([csvContent], 'orders.csv', { type: 'text/csv' })
    Object.defineProperty(csvFile, 'text', { value: async () => csvContent })

    await user.upload(fileInput, csvFile)

    expect(await screen.findByText('Map Columns')).toBeInTheDocument()
    expect(screen.getByText(/Detected 120 rows and 4 columns/)).toBeInTheDocument()

    const currencySelect = screen.getByLabelText('Currency')
    await user.selectOptions(currencySelect, 'USD')

    await user.click(screen.getByRole('button', { name: /Analyze & Train Model/i }))

    await waitFor(() => {
      expect(postedCurrency).toBe('USD')
    })

    expect(await screen.findByText('Analysis complete')).toBeInTheDocument()
    expect(screen.getByText('84 / 90')).toBeInTheDocument()
    expect(screen.getByText(/84 kept \(93\.3%\) · 6 dropped of 90/)).toBeInTheDocument()
    expect(screen.getByText('42')).toBeInTheDocument()
  })

  it('loads built-in sample CSV on demand and renders 3-step guide when upload history is empty', async () => {
    const user = userEvent.setup()
    const seenPreviewPayload: { filename?: string; csvText?: string } = {}

    server.use(
      http.get(`${API_BASE_URL}/api/v1/uploads`, () => HttpResponse.json([])),
      http.post(`${API_BASE_URL}/api/v1/uploads/preview`, async ({ request }) => {
        const payload = (await request.json()) as { filename?: string; csvText?: string }
        seenPreviewPayload.filename = payload.filename
        seenPreviewPayload.csvText = payload.csvText
        return HttpResponse.json({
          ...mockPreviewResponse,
          filename: payload.filename ?? 'vyora_sample_orders.csv',
        })
      }),
    )

    renderUploadView()

    const notice = screen.getByRole('note', { name: 'Data privacy and model training notice' })
    expect(notice).toHaveTextContent(/strictly inside your own workspace/i)
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
    expect(screen.getByRole('link', { name: 'Profile & Settings' })).toHaveAttribute(
      'href',
      '/app/profile#delete-account-data',
    )

    expect(await screen.findByText('How Vyora works in 3 steps')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Use Sample CSV/i }))

    expect(await screen.findByText('Map Columns')).toBeInTheDocument()
    expect(seenPreviewPayload.filename).toBe('vyora_sample_orders.csv')
    expect(seenPreviewPayload.csvText).toContain('CUST-001')
    expect(seenPreviewPayload.csvText?.split('\n').length).toBeGreaterThan(200)
  })

  it('rejects non-CSV file extensions before calling preview API', async () => {
    const user = userEvent.setup({ applyAccept: false })
    let previewCalled = false
    server.use(
      http.post(`${API_BASE_URL}/api/v1/uploads/preview`, () => {
        previewCalled = true
        return HttpResponse.json(mockPreviewResponse)
      }),
    )

    renderUploadView()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const invalidFile = new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' })
    await user.upload(fileInput, invalidFile)

    expect(await screen.findByRole('alert')).toHaveTextContent('Please select a CSV or TSV file.')
    expect(previewCalled).toBe(false)
  })

  it('rejects CSV files larger than the upload limit before reading them', async () => {
    const user = userEvent.setup()
    let previewCalled = false
    server.use(
      http.post(`${API_BASE_URL}/api/v1/uploads/preview`, () => {
        previewCalled = true
        return HttpResponse.json(mockPreviewResponse)
      }),
    )

    renderUploadView()

    const largeFile = new File(['x'], 'large.csv', { type: 'text/csv' })
    Object.defineProperty(largeFile, 'size', { value: 20 * 1024 * 1024 + 1 })
    await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, largeFile)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'File exceeds the 20 MB upload limit.',
    )
    expect(previewCalled).toBe(false)
  })

  it('shows errors when CSV revalidation and analysis requests fail', async () => {
    const user = userEvent.setup()
    let previewCalls = 0

    server.use(
      http.post(`${API_BASE_URL}/api/v1/uploads/preview`, () => {
        previewCalls += 1
        return previewCalls === 1
          ? HttpResponse.json(mockPreviewResponse)
          : HttpResponse.json({ detail: 'Could not re-check CSV format.' }, { status: 400 })
      }),
      http.post(`${API_BASE_URL}/api/v1/uploads/analyze`, () =>
        HttpResponse.json({ detail: 'Training service unavailable.' }, { status: 503 }),
      ),
    )

    renderUploadView()

    const csvContent = 'customer_id,order_date,amount\nC-101,2025-10-01,149.50\n'
    const csvFile = new File([csvContent], 'orders.csv', { type: 'text/csv' })
    Object.defineProperty(csvFile, 'text', { value: async () => csvContent })
    await user.upload(document.querySelector('input[type="file"]') as HTMLInputElement, csvFile)

    expect(await screen.findByText('Map Columns')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Date Format'), 'day_first')
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not re-check CSV format.')

    await user.click(screen.getByRole('button', { name: /Analyze & Train Model/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Training service unavailable.')
  })

  it('renders error details cleanly for failed upload jobs', () => {
    render(
      <MemoryRouter>
        <UploadJobStatusCard
          job={{
            ...mockCompletedJob,
            status: 'failed',
            stage: 'failed',
            errorMessage: 'No valid rows remained after cleaning missing customer IDs.',
          }}
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('Analysis failed')).toBeInTheDocument()
    expect(
      screen.getByText('No valid rows remained after cleaning missing customer IDs.'),
    ).toBeInTheDocument()
  })

  it('recalls saved column mapping preferences and warns on mixed currencies', async () => {
    const user = userEvent.setup()

    server.use(
      http.get(`${API_BASE_URL}/api/v1/uploads`, () => HttpResponse.json([])),
      http.post(`${API_BASE_URL}/api/v1/uploads/preview`, () =>
        HttpResponse.json({
          filename: 'monthly.csv',
          columns: ['buyer_ref', 'tx_dt', 'gross_amt', 'curr'],
          totalRows: 12,
          sampleRows: [
            { buyer_ref: 'B-1', tx_dt: '13/04/2025', gross_amt: '10,50', curr: 'GBP' },
            { buyer_ref: 'B-2', tx_dt: '14/04/2025', gross_amt: '20,00', curr: 'USD' },
          ],
          suggestedMapping: {
            customerId: 'buyer_ref',
            invoiceDate: 'tx_dt',
            invoiceId: null,
            amountMode: 'line_total',
            amountColumn: 'gross_amt',
            quantityColumn: null,
            unitPriceColumn: null,
            countryColumn: null,
            customerNameColumn: null,
            customerEmailColumn: null,
            segmentColumn: null,
            currencyColumn: 'curr',
          },
          savedPreferences: {
            mapping: {
              customerId: 'buyer_ref',
              invoiceDate: 'tx_dt',
              invoiceId: null,
              amountMode: 'line_total',
              amountColumn: 'gross_amt',
              quantityColumn: null,
              unitPriceColumn: null,
              countryColumn: null,
              customerNameColumn: null,
              customerEmailColumn: null,
              segmentColumn: null,
              currencyColumn: 'curr',
            },
            currency: 'EUR',
            dateFormat: 'day_first',
            decimalSeparator: ',',
            source: 'exact_headers',
          },
          validationReport: {
            verdict: 'warn',
            cleanRows: 12,
            rawRows: 12,
            customerCount: 2,
            checks: [
              {
                key: 'currency_mix',
                label: 'Currency consistency',
                status: 'warn',
                metric: '2 currencies (GBP, USD)',
                message:
                  "Mixed currencies detected in 'curr' (GBP, USD). Amounts are not automatically converted — split or convert currencies before training.",
              },
            ],
            dateSamples: [{ raw: '13/04/2025', parsed: '2025-04-13' }],
            amountSamples: [{ raw: '10,50', parsed: '10.50' }],
          },
        }),
      ),
    )

    renderUploadView()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const csvContent =
      'buyer_ref,tx_dt,gross_amt,curr\nB-1,13/04/2025,"10,50",GBP\nB-2,14/04/2025,"20,00",USD\n'
    const csvFile = new File([csvContent], 'monthly.csv', { type: 'text/csv' })
    Object.defineProperty(csvFile, 'text', { value: async () => csvContent })

    await user.upload(fileInput, csvFile)

    expect(await screen.findByText('Remembered previous mapping')).toBeInTheDocument()
    expect(screen.getByLabelText('Currency')).toHaveValue('EUR')
    expect(screen.getByLabelText('Date Format')).toHaveValue('day_first')
    expect(screen.getByLabelText('Number Decimal Format')).toHaveValue(',')
    expect(screen.getByText('Currency consistency')).toBeInTheDocument()
    expect(screen.getByText(/Mixed currencies detected in 'curr' \(GBP, USD\)/)).toBeInTheDocument()

    const submitBtn = screen.getByRole('button', { name: /Analyze & Train Model/i })
    expect(submitBtn).toBeDisabled()

    await user.click(screen.getByRole('checkbox'))
    expect(submitBtn).toBeEnabled()
  })

  it('supports cancel, retry, and drift alerts on UploadJobStatusCard', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    const onRetry = vi.fn()

    const { rerender } = render(
      <MemoryRouter>
        <UploadJobStatusCard
          job={{
            ...mockCompletedJob,
            status: 'processing',
            stage: 'training',
            canCancel: true,
          }}
          onCancel={onCancel}
          onRetry={onRetry}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /Cancel/i }))
    expect(onCancel).toHaveBeenCalledWith(mockCompletedJob.jobId)

    rerender(
      <MemoryRouter>
        <UploadJobStatusCard
          job={{
            ...mockCompletedJob,
            status: 'failed',
            stage: 'failed',
            canRetry: true,
            errorMessage: 'Temporary timeout',
            driftSummary: {
              comparedRunId: 'run-prev',
              comparedDatasetId: 'ds-prev',
              hasDrift: true,
              alerts: [
                {
                  metric: 'mean_aov',
                  label: 'Average order value',
                  previousValue: 50,
                  currentValue: 110,
                  relativeShiftPct: 120,
                  message:
                    'Average order value increased by 120% compared with your previous upload.',
                },
              ],
            },
          }}
          onCancel={onCancel}
          onRetry={onRetry}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /Retry/i }))
    expect(onRetry).toHaveBeenCalledWith(mockCompletedJob.jobId)
    expect(screen.getByText(/Store Habit Shift Detected/i)).toBeInTheDocument()
  })
})
