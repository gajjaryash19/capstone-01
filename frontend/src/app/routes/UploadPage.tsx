import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Sparkles,
} from 'lucide-react'
import { DATA_MODE } from '@/config/constants'
import {
  uploadsService,
  type CsvColumnMapping,
  type CsvPreviewResponse,
  type UploadJobResponse,
} from '@/services/uploads'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { formatDate, formatNumber } from '@/lib/formatters'
import { prefetchRoute } from '@/lib/router/prefetch'

const MAX_CSV_BYTES = 20 * 1024 * 1024

const emptyMapping: CsvColumnMapping = {
  customerId: '',
  invoiceDate: '',
  invoiceId: null,
  amountMode: 'line_total',
  amountColumn: null,
  quantityColumn: null,
  unitPriceColumn: null,
  countryColumn: null,
  customerNameColumn: null,
  customerEmailColumn: null,
  segmentColumn: null,
}

const stageLabels: Record<string, string> = {
  queued: 'Queued for processing...',
  cleaning: 'Cleaning rows & validating dates/amounts...',
  modeling: 'Building RFM features & training 90-day model...',
  scoring: 'Classifying customer segments & churn risk...',
  persisting: 'Saving results to PostgreSQL...',
  completed: 'Analysis complete',
  failed: 'Analysis failed',
}

export function UploadPage() {
  const queryClient = useQueryClient()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [isDragging, setIsDragging] = useState(false)
  const [csvText, setCsvText] = useState<string | null>(null)
  const [preview, setPreview] = useState<CsvPreviewResponse | null>(null)
  const [mapping, setMapping] = useState<CsvColumnMapping>(emptyMapping)
  const [currency, setCurrency] = useState('GBP')
  const [isPreviewLoading, setIsPreviewLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)

  const jobsQuery = useQuery({
    queryKey: ['uploads', 'jobs'],
    queryFn: uploadsService.listJobs,
    enabled: DATA_MODE === 'api',
  })

  const activeJobQuery = useQuery({
    queryKey: ['uploads', 'job', activeJobId],
    queryFn: () => uploadsService.getJob(activeJobId!),
    enabled: Boolean(activeJobId) && DATA_MODE === 'api',
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'completed' || status === 'failed' ? false : 1200
    },
  })

  const activeJob: UploadJobResponse | undefined = activeJobQuery.data

  useEffect(() => {
    if (activeJob?.status === 'completed') {
      void queryClient.invalidateQueries({ queryKey: ['analytics'] })
      void queryClient.invalidateQueries({ queryKey: ['uploads', 'jobs'] })
    } else if (activeJob?.status === 'failed') {
      void queryClient.invalidateQueries({ queryKey: ['uploads', 'jobs'] })
    }
  }, [activeJob?.status, queryClient])

  const handleFile = async (file: File) => {
    setErrorMsg(null)
    setActiveJobId(null)

    if (!file.name.toLowerCase().match(/\.(csv|tsv|txt)$/)) {
      setErrorMsg('Please select a CSV or TSV file.')
      return
    }
    if (file.size > MAX_CSV_BYTES) {
      setErrorMsg('File exceeds the 20 MB upload limit.')
      return
    }

    setIsPreviewLoading(true)
    try {
      const text = await file.text()
      const res = await uploadsService.previewCsv(file.name, text)
      setCsvText(text)
      setPreview(res)
      setMapping({
        customerId: res.suggestedMapping.customerId ?? '',
        invoiceDate: res.suggestedMapping.invoiceDate ?? '',
        invoiceId: res.suggestedMapping.invoiceId,
        amountMode: res.suggestedMapping.amountMode,
        amountColumn: res.suggestedMapping.amountColumn,
        quantityColumn: res.suggestedMapping.quantityColumn,
        unitPriceColumn: res.suggestedMapping.unitPriceColumn,
        countryColumn: res.suggestedMapping.countryColumn,
        customerNameColumn: res.suggestedMapping.customerNameColumn,
        customerEmailColumn: res.suggestedMapping.customerEmailColumn,
        segmentColumn: res.suggestedMapping.segmentColumn,
      })
    } catch (err) {
      setPreview(null)
      setCsvText(null)
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse CSV file.')
    } finally {
      setIsPreviewLoading(false)
    }
  }

  const canAnalyze =
    Boolean(preview && csvText && mapping.customerId && mapping.invoiceDate) &&
    (mapping.amountMode === 'line_total'
      ? Boolean(mapping.amountColumn)
      : Boolean(mapping.quantityColumn && mapping.unitPriceColumn))

  const handleAnalyze = async () => {
    if (!preview || !csvText || !canAnalyze) return
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      const job = await uploadsService.analyzeCsv({
        filename: preview.filename,
        csvText,
        mapping,
        currency,
        horizonDays: 90,
      })
      setActiveJobId(job.jobId)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start CSV analysis.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const columns = preview?.columns ?? []

  const renderSelect = (
    id: string,
    label: string,
    value: string | null,
    onChange: (next: string | null) => void,
    required = false,
  ) => (
    <label htmlFor={id} className="space-y-1.5 block">
      <span className="text-xs font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </span>
      <select
        id={id}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        className="w-full h-9 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
      >
        <option value="">{required ? 'Select column...' : 'None (optional)'}</option>
        {columns.map((col) => (
          <option key={col} value={col}>
            {col}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Upload CSV"
        description="Import any transaction CSV, map your columns, train the 90-day CLV model, and populate PostgreSQL analytics."
        badge={
          <Badge variant="accent" dot>
            Live Pipeline
          </Badge>
        }
      />

      {DATA_MODE !== 'api' && (
        <Card className="p-4 border-warning/40 bg-warning/5 text-xs text-foreground">
          CSV uploads require live API mode (<code className="font-mono">VITE_DATA_MODE=api</code>).
        </Card>
      )}

      {/* Dropzone */}
      <Card className="p-6">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setIsDragging(false)
            const dropped = e.dataTransfer.files?.[0]
            if (dropped) void handleFile(dropped)
          }}
          className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
            isDragging
              ? 'border-accent bg-accent/5'
              : 'border-border-strong bg-surface-elevated/30 hover:border-accent/60'
          }`}
        >
          <div className="rounded-full bg-surface-elevated p-3 border border-border mb-3">
            {isPreviewLoading ? (
              <Loader2 className="h-5 w-5 animate-spin text-accent" />
            ) : (
              <Upload className="h-5 w-5 text-accent" />
            )}
          </div>
          <p className="text-sm font-medium text-foreground">
            {preview ? `Loaded: ${preview.filename}` : 'Drop a transaction CSV file here'}
          </p>
          <p className="mt-1 text-xs text-foreground-muted max-w-md">
            Needs customer ID, transaction date, and amount (or quantity + unit price). Up to 20 MB.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.tsv,.txt"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0]
              if (selected) void handleFile(selected)
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            disabled={isPreviewLoading || DATA_MODE !== 'api'}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileSpreadsheet className="mr-2 h-3.5 w-3.5" />
            {preview ? 'Choose Different CSV' : 'Select CSV File'}
          </Button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </Card>

      {/* Column Mapping + Sample Preview */}
      {preview && (
        <Card className="p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-4">
            <div>
              <h2 className="text-sm font-medium text-foreground">Map Columns</h2>
              <p className="text-xs text-foreground-muted mt-0.5">
                Detected {formatNumber(preview.totalRows)} rows and {preview.columns.length}{' '}
                columns. Verify the fields below before running the model.
              </p>
            </div>
            <Badge variant="neutral" className="font-mono text-[11px]">
              {preview.filename}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {renderSelect(
              'map-customer-id',
              'Customer ID',
              mapping.customerId,
              (val) => setMapping((m) => ({ ...m, customerId: val ?? '' })),
              true,
            )}
            {renderSelect(
              'map-invoice-date',
              'Transaction Date',
              mapping.invoiceDate,
              (val) => setMapping((m) => ({ ...m, invoiceDate: val ?? '' })),
              true,
            )}
            {renderSelect('map-invoice-id', 'Order / Invoice ID', mapping.invoiceId, (val) =>
              setMapping((m) => ({ ...m, invoiceId: val })),
            )}

            <label htmlFor="map-amount-mode" className="space-y-1.5 block">
              <span className="text-xs font-medium text-foreground">Revenue Calculation *</span>
              <select
                id="map-amount-mode"
                value={mapping.amountMode}
                onChange={(e) =>
                  setMapping((m) => ({
                    ...m,
                    amountMode: e.target.value as CsvColumnMapping['amountMode'],
                  }))
                }
                className="w-full h-9 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="line_total">Single Amount / Total Column</option>
                <option value="quantity_x_price">Quantity × Unit Price</option>
              </select>
            </label>

            {mapping.amountMode === 'line_total' ? (
              renderSelect(
                'map-amount',
                'Amount / Revenue Column',
                mapping.amountColumn,
                (val) => setMapping((m) => ({ ...m, amountColumn: val })),
                true,
              )
            ) : (
              <>
                {renderSelect(
                  'map-quantity',
                  'Quantity Column',
                  mapping.quantityColumn,
                  (val) => setMapping((m) => ({ ...m, quantityColumn: val })),
                  true,
                )}
                {renderSelect(
                  'map-unit-price',
                  'Unit Price Column',
                  mapping.unitPriceColumn,
                  (val) => setMapping((m) => ({ ...m, unitPriceColumn: val })),
                  true,
                )}
              </>
            )}

            <label htmlFor="map-currency" className="space-y-1.5 block">
              <span className="text-xs font-medium text-foreground">Currency</span>
              <select
                id="map-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full h-9 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value="GBP">GBP (£)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="INR">INR (₹)</option>
              </select>
            </label>

            {renderSelect('map-country', 'Country', mapping.countryColumn, (val) =>
              setMapping((m) => ({ ...m, countryColumn: val })),
            )}
            {renderSelect('map-name', 'Customer Name', mapping.customerNameColumn, (val) =>
              setMapping((m) => ({ ...m, customerNameColumn: val })),
            )}
            {renderSelect('map-segment', 'Segment (optional)', mapping.segmentColumn, (val) =>
              setMapping((m) => ({ ...m, segmentColumn: val })),
            )}
          </div>

          {/* Sample Rows Table */}
          {preview.sampleRows.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-foreground-muted">
                Sample Rows (first {preview.sampleRows.length})
              </div>
              <div className="overflow-x-auto rounded-md border border-border">
                <Table>
                  <TableHeader className="bg-surface-elevated/40">
                    <TableRow>
                      {preview.columns.map((col) => (
                        <TableHead key={col} className="text-[11px] whitespace-nowrap">
                          {col}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.sampleRows.map((row, idx) => (
                      <TableRow key={idx}>
                        {preview.columns.map((col) => (
                          <TableCell
                            key={col}
                            className="text-xs font-mono whitespace-nowrap text-foreground-muted"
                          >
                            {row[col] ?? '—'}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/70">
            <p className="text-[11px] text-foreground-muted">
              Running analysis replaces the current workspace dataset in PostgreSQL with this CSV.
            </p>
            <Button
              type="button"
              onClick={() => void handleAnalyze()}
              disabled={!canAnalyze || isSubmitting}
              loading={isSubmitting}
            >
              <Sparkles className="mr-2 h-3.5 w-3.5" />
              Analyze &amp; Train Model
            </Button>
          </div>
        </Card>
      )}

      {/* Active Job Progress / Result */}
      {activeJob && (
        <Card className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {activeJob.status === 'completed' ? (
                <CheckCircle2 className="h-5 w-5 text-success" />
              ) : activeJob.status === 'failed' ? (
                <AlertCircle className="h-5 w-5 text-destructive" />
              ) : (
                <Loader2 className="h-5 w-5 animate-spin text-accent" />
              )}
              <div>
                <h2 className="text-sm font-medium text-foreground">
                  {stageLabels[activeJob.stage] ?? activeJob.stage}
                </h2>
                <p className="text-xs text-foreground-muted">
                  Job {activeJob.jobId.slice(0, 8)} · {activeJob.filename}
                </p>
              </div>
            </div>
            <Badge
              variant={
                activeJob.status === 'completed'
                  ? 'success'
                  : activeJob.status === 'failed'
                    ? 'destructive'
                    : 'accent'
              }
              className="capitalize"
            >
              {activeJob.status}
            </Badge>
          </div>

          {activeJob.status === 'failed' && activeJob.errorMessage && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {activeJob.errorMessage}
            </div>
          )}

          {activeJob.status === 'completed' && (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-2 border-t border-border/60">
                <div>
                  <dt className="text-foreground-subtle">Clean Rows</dt>
                  <dd className="mt-1 font-mono text-sm text-foreground">
                    {formatNumber(activeJob.cleanRows)} / {formatNumber(activeJob.rawRows)}
                  </dd>
                </div>
                <div>
                  <dt className="text-foreground-subtle">Customers Scored</dt>
                  <dd className="mt-1 font-mono text-sm text-foreground">
                    {formatNumber(activeJob.customersProcessed)}
                  </dd>
                </div>
                <div>
                  <dt className="text-foreground-subtle">Snapshot Cutoff</dt>
                  <dd className="mt-1 font-mono text-sm text-foreground">
                    {formatDate(activeJob.cutoffDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-foreground-subtle">Modeling Mode</dt>
                  <dd className="mt-1 font-mono text-sm text-foreground">
                    {activeJob.evaluationMode ?? '—'}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap items-center gap-2">
                <Button asChild size="sm">
                  <Link to="/app" onPointerEnter={() => prefetchRoute('overview')}>
                    Open Overview <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/app/segments" onPointerEnter={() => prefetchRoute('segments')}>
                    View Segments
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/app/insights" onPointerEnter={() => prefetchRoute('insights')}>
                    View Insights
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Recent Upload Jobs */}
      {jobsQuery.data && jobsQuery.data.length > 0 && (
        <Card className="overflow-hidden">
          <div className="border-b border-border p-4">
            <h2 className="text-sm font-medium text-foreground">Recent Upload History</h2>
          </div>
          <Table aria-label="Recent CSV uploads">
            <TableHeader className="bg-surface-elevated/40">
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Customers</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Uploaded</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobsQuery.data.map((job) => (
                <TableRow key={job.jobId}>
                  <TableCell className="font-medium text-foreground">{job.filename}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        job.status === 'completed'
                          ? 'success'
                          : job.status === 'failed'
                            ? 'destructive'
                            : 'neutral'
                      }
                      className="capitalize"
                    >
                      {job.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">
                    {formatNumber(job.customersProcessed)}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground-muted">
                    {job.evaluationMode ?? job.stage}
                  </TableCell>
                  <TableCell className="text-xs text-foreground-muted">
                    {formatDate(job.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}

export default UploadPage
