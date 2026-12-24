import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { m, useReducedMotion } from 'motion/react'
import {
  uploadsService,
  type CsvColumnMapping,
  type CsvPreviewResponse,
  type DateFormatChoice,
  type DecimalSeparatorChoice,
  type UploadJobResponse,
} from '@/services/uploads'
import { setActiveDatasetId } from '@/features/datasets/useActiveDataset'
import { UploadValidationReportCard } from './UploadValidationReportCard'
import { Check, ShieldAlert } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { DURATION, EASINGS } from '@/styles/motion'
import { cn } from '@/lib/utils'
import { FirstTimeGuideCard } from '@/components/feedback/FirstTimeGuideCard'
import { KnownLimitationsLink } from '@/components/feedback/KnownLimitationsLink'
import { CsvDropzone } from './CsvDropzone'
import { ColumnMappingForm } from './ColumnMappingForm'
import { UploadJobStatusCard } from './UploadJobStatusCard'
import { UploadHistoryTable } from './UploadHistoryTable'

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
  currencyColumn: null,
  productColumn: null,
}

export function CsvUploadView() {
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const shouldReduceMotion = useReducedMotion()

  const [csvText, setCsvText] = useState<string | null>(null)
  const [preview, setPreview] = useState<CsvPreviewResponse | null>(null)
  const [mapping, setMapping] = useState<CsvColumnMapping>(emptyMapping)
  const [currency, setCurrency] = useState('GBP')
  const [dateFormat, setDateFormat] = useState<DateFormatChoice>('auto')
  const [decimalSeparator, setDecimalSeparator] = useState<DecimalSeparatorChoice>('.')
  const [datasetName, setDatasetName] = useState('')
  const [rememberedMappingSource, setRememberedMappingSource] = useState<
    'exact_headers' | 'matching_columns' | null
  >(null)
  const [warningsConfirmed, setWarningsConfirmed] = useState(false)
  const [isValidating, setIsValidating] = useState(false)
  const [isPreviewLoading, setIsPreviewLoading] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)

  const jobsQuery = useQuery({
    queryKey: ['uploads', 'jobs'],
    queryFn: uploadsService.listJobs,
  })

  const activeJobQuery = useQuery({
    queryKey: ['uploads', 'job', activeJobId],
    queryFn: () => uploadsService.getJob(activeJobId!),
    enabled: Boolean(activeJobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'completed' || status === 'failed' || status === 'cancelled' ? false : 1200
    },
  })

  const activeJob: UploadJobResponse | undefined = activeJobQuery.data

  useEffect(() => {
    if (activeJob?.status === 'completed') {
      if (activeJob.datasetId) {
        setActiveDatasetId(activeJob.datasetId)
      }
      void queryClient.invalidateQueries({ queryKey: ['analytics'] })
      void queryClient.invalidateQueries({ queryKey: ['datasets'] })
      void queryClient.invalidateQueries({ queryKey: ['uploads', 'jobs'] })
    } else if (activeJob?.status === 'failed' || activeJob?.status === 'cancelled') {
      void queryClient.invalidateQueries({ queryKey: ['uploads', 'jobs'] })
    }
  }, [activeJob?.status, activeJob?.datasetId, queryClient])

  const handleCancelJob = useCallback(
    async (jobId: string) => {
      setErrorMsg(null)
      try {
        await uploadsService.cancelJob(jobId)
        void queryClient.invalidateQueries({ queryKey: ['uploads', 'job', jobId] })
        void queryClient.invalidateQueries({ queryKey: ['uploads', 'jobs'] })
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to cancel upload job.')
      }
    },
    [queryClient],
  )

  const handleRetryJob = useCallback(
    async (jobId: string) => {
      setErrorMsg(null)
      try {
        const retried = await uploadsService.retryJob(jobId)
        setActiveJobId(retried.jobId)
        void queryClient.invalidateQueries({ queryKey: ['uploads', 'job', jobId] })
        void queryClient.invalidateQueries({ queryKey: ['uploads', 'jobs'] })
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to retry upload job.')
      }
    },
    [queryClient],
  )

  const sampleTriggeredRef = useRef(false)
  const previewSeqRef = useRef(0)

  const loadCsvPreview = useCallback(async (filename: string, text: string) => {
    const seq = ++previewSeqRef.current
    setErrorMsg(null)
    setActiveJobId(null)
    setWarningsConfirmed(false)
    setDatasetName('')
    setDateFormat('auto')
    setDecimalSeparator('.')
    setRememberedMappingSource(null)
    setIsPreviewLoading(true)
    try {
      const res = await uploadsService.previewCsv(filename, text)
      if (seq !== previewSeqRef.current) return
      setCsvText(text)
      setPreview(res)
      if (res.savedPreferences) {
        const saved = res.savedPreferences
        setMapping({
          ...saved.mapping,
          currencyColumn: saved.mapping.currencyColumn ?? null,
        })
        setCurrency(saved.currency || 'GBP')
        setDateFormat(saved.dateFormat || 'auto')
        setDecimalSeparator(saved.decimalSeparator || '.')
        setRememberedMappingSource(saved.source)
      } else {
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
          currencyColumn: res.suggestedMapping.currencyColumn ?? null,
          productColumn: res.suggestedMapping.productColumn ?? null,
        })
      }
    } catch (err) {
      if (seq !== previewSeqRef.current) return
      setPreview(null)
      setCsvText(null)
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse CSV file.')
    } finally {
      if (seq === previewSeqRef.current) {
        setIsPreviewLoading(false)
      }
    }
  }, [])

  const handleUseSampleData = useCallback(async () => {
    const { buildSampleOrdersCsv, SAMPLE_CSV_FILENAME } = await import('../sample/sampleOrdersCsv')
    await loadCsvPreview(SAMPLE_CSV_FILENAME, buildSampleOrdersCsv())
  }, [loadCsvPreview])

  const isSampleQuery = searchParams.get('sample') === '1'

  useEffect(() => {
    if (!isSampleQuery || sampleTriggeredRef.current) return
    sampleTriggeredRef.current = true
    void import('../sample/sampleOrdersCsv').then(
      ({ buildSampleOrdersCsv, SAMPLE_CSV_FILENAME }) => {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev)
            next.delete('sample')
            return next
          },
          { replace: true },
        )
        void loadCsvPreview(SAMPLE_CSV_FILENAME, buildSampleOrdersCsv())
      },
    )
  }, [isSampleQuery, setSearchParams, loadCsvPreview])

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

    const text = await file.text()
    await loadCsvPreview(file.name, text)
  }

  const canAnalyze =
    Boolean(preview && csvText && mapping.customerId && mapping.invoiceDate) &&
    (mapping.amountMode === 'line_total'
      ? Boolean(mapping.amountColumn)
      : Boolean(mapping.quantityColumn && mapping.unitPriceColumn))

  const runFormatRevalidation = useCallback(
    async (
      nextDateFormat: DateFormatChoice,
      nextDecimalSeparator: DecimalSeparatorChoice,
      nextMapping: CsvColumnMapping,
    ) => {
      if (!preview || !csvText) return
      setIsValidating(true)
      setErrorMsg(null)
      setWarningsConfirmed(false)
      try {
        const res = await uploadsService.previewCsv(preview.filename, csvText, {
          mapping: nextMapping.customerId && nextMapping.invoiceDate ? nextMapping : undefined,
          dateFormat: nextDateFormat,
          decimalSeparator: nextDecimalSeparator,
        })
        setPreview(res)
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to re-check CSV formatting.')
      } finally {
        setIsValidating(false)
      }
    },
    [preview, csvText],
  )

  const report = preview?.validationReport ?? null
  const validationBlocked = Boolean(
    report && (report.verdict === 'fail' || (report.verdict === 'warn' && !warningsConfirmed)),
  )
  const validationBlockReason =
    report?.verdict === 'fail'
      ? 'Resolve the red validation error in Data Check before starting model training.'
      : report?.verdict === 'warn' && !warningsConfirmed
        ? 'Tick the warning confirmation checkbox below to proceed with model training.'
        : undefined

  const handleAnalyze = async () => {
    if (!preview || !csvText || !canAnalyze || validationBlocked) return
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      const job = await uploadsService.analyzeCsv({
        filename: preview.filename,
        csvText,
        mapping,
        currency,
        horizonDays: 90,
        dateFormat,
        decimalSeparator,
        datasetName: datasetName.trim() || undefined,
      })
      setActiveJobId(job.jobId)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to start CSV analysis.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const stepIndex = activeJob ? (activeJob.status === 'completed' ? 3 : 2) : preview ? 1 : 0

  const pipelineSteps = [
    { step: '01', label: 'Choose / Sample File' },
    { step: '02', label: 'Match Columns & Check' },
    { step: '03', label: 'Build Forecast' },
  ] as const

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Upload CSV"
        description="Upload an order file, match your columns, and build fresh 90-day forecasts."
        actions={<KnownLimitationsLink />}
      />

      {/* 3-Step Pipeline Header */}
      <ol
        aria-label="Upload workflow stages"
        className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-xl border border-border bg-card shadow-xs overflow-hidden"
      >
        {pipelineSteps.map((item, idx) => {
          const isComplete = idx < stepIndex || (idx === 2 && activeJob?.status === 'completed')
          const isActive = idx === stepIndex && !(idx === 2 && activeJob?.status === 'completed')
          return (
            <li
              key={item.step}
              className={cn(
                'flex items-center justify-between gap-2 px-4 py-3 text-xs transition-colors',
                isActive
                  ? 'bg-surface-elevated/60 text-foreground font-medium'
                  : 'text-foreground-muted',
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn(
                    'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-xs',
                    isComplete
                      ? 'bg-accent text-accent-foreground'
                      : isActive
                        ? 'border border-accent text-accent'
                        : 'border border-border text-foreground-subtle',
                  )}
                >
                  {isComplete ? <Check className="h-3 w-3" aria-hidden="true" /> : item.step}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
              {isActive && <span className="text-xs font-medium text-accent shrink-0">Active</span>}
            </li>
          )
        })}
      </ol>

      <aside
        role="note"
        aria-label="Data privacy and model training notice"
        className="flex items-start gap-3 rounded-xl border border-warning/35 bg-warning/10 px-4 py-3.5 text-xs text-foreground"
      >
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <div className="space-y-1 leading-relaxed">
          <p className="font-medium text-foreground">
            Your data stays private inside your own account
          </p>
          <p className="text-foreground-muted">
            Your orders are used to build your own sales forecast strictly inside your account —
            never mixed with other stores. Do not upload card numbers, passwords, or private info
            you don&apos;t need (anonymous customer IDs work great). You can delete any file anytime
            in{' '}
            <Link
              to="/app/profile#delete-account-data"
              className="font-medium text-foreground underline underline-offset-4 hover:text-accent transition-colors"
            >
              Profile &amp; Settings
            </Link>
            . See the{' '}
            <Link
              to="/privacy"
              className="font-medium text-foreground underline underline-offset-4 hover:text-accent transition-colors"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </aside>

      {!preview && jobsQuery.data?.length === 0 && <FirstTimeGuideCard showActions={false} />}

      <CsvDropzone
        disabled={isSubmitting}
        isLoading={isPreviewLoading}
        loadedFilename={preview?.filename ?? null}
        errorMsg={errorMsg}
        onSelectFile={(file) => void handleFile(file)}
        onUseSampleData={() => void handleUseSampleData()}
      />

      {preview && (
        <m.div
          key={preview.filename}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : DURATION.normal, ease: EASINGS.out }}
          className="space-y-6"
        >
          <ColumnMappingForm
            preview={preview}
            mapping={mapping}
            currency={currency}
            dateFormat={dateFormat}
            decimalSeparator={decimalSeparator}
            datasetName={datasetName}
            canAnalyze={canAnalyze}
            isValidating={isValidating}
            validationBlocked={validationBlocked}
            validationBlockReason={validationBlockReason}
            rememberedMappingSource={rememberedMappingSource}
            isSubmitting={isSubmitting}
            onChangeMapping={(updater) => {
              setRememberedMappingSource(null)
              setMapping(updater)
            }}
            onChangeCurrency={setCurrency}
            onChangeDateFormat={(fmt) => {
              setDateFormat(fmt)
              void runFormatRevalidation(fmt, decimalSeparator, mapping)
            }}
            onChangeDecimalSeparator={(sep) => {
              setDecimalSeparator(sep)
              void runFormatRevalidation(dateFormat, sep, mapping)
            }}
            onChangeDatasetName={setDatasetName}
            onResetMapping={() => {
              setRememberedMappingSource(null)
              setCurrency('GBP')
              setDateFormat('auto')
              setDecimalSeparator('.')
              setMapping(emptyMapping)
              void runFormatRevalidation('auto', '.', emptyMapping)
            }}
            onRevalidate={() => void runFormatRevalidation(dateFormat, decimalSeparator, mapping)}
            onAnalyze={() => void handleAnalyze()}
          />
          {report && (
            <UploadValidationReportCard
              report={report}
              warningsConfirmed={warningsConfirmed}
              onToggleWarningsConfirmed={setWarningsConfirmed}
            />
          )}
        </m.div>
      )}

      {activeJob && (
        <m.div
          key={activeJob.jobId}
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : DURATION.normal, ease: EASINGS.out }}
        >
          <UploadJobStatusCard
            job={activeJob}
            onCancel={(jobId) => void handleCancelJob(jobId)}
            onRetry={(jobId) => void handleRetryJob(jobId)}
          />
        </m.div>
      )}

      {jobsQuery.isError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            Could not load upload history:{' '}
            {jobsQuery.error instanceof Error ? jobsQuery.error.message : 'Unexpected error.'}
          </span>
          <button
            type="button"
            onClick={() => void jobsQuery.refetch()}
            className="underline underline-offset-2 font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {jobsQuery.data && jobsQuery.data.length > 0 && (
        <UploadHistoryTable
          jobs={jobsQuery.data}
          onCancel={(jobId) => void handleCancelJob(jobId)}
          onRetry={(jobId) => void handleRetryJob(jobId)}
        />
      )}
    </div>
  )
}
