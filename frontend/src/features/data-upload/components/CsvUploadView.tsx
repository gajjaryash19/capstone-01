import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  uploadsService,
  type CsvColumnMapping,
  type CsvPreviewResponse,
  type UploadJobResponse,
} from '@/services/uploads'
import { PageHeader } from '@/components/ui/PageHeader'
import { Badge } from '@/components/ui/Badge'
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
}

export function CsvUploadView() {
  const queryClient = useQueryClient()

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
  })

  const activeJobQuery = useQuery({
    queryKey: ['uploads', 'job', activeJobId],
    queryFn: () => uploadsService.getJob(activeJobId!),
    enabled: Boolean(activeJobId),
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

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Upload CSV"
        description="Import a transaction CSV, map columns, train the 90-day net-revenue forecast model, and review cleaning counts."
        badge={
          <Badge variant="accent" dot>
            Live Pipeline
          </Badge>
        }
        actions={<KnownLimitationsLink />}
      />

      <CsvDropzone
        disabled={false}
        isLoading={isPreviewLoading}
        loadedFilename={preview?.filename ?? null}
        errorMsg={errorMsg}
        onSelectFile={(file) => void handleFile(file)}
      />

      {preview && (
        <ColumnMappingForm
          preview={preview}
          mapping={mapping}
          currency={currency}
          canAnalyze={canAnalyze}
          isSubmitting={isSubmitting}
          onChangeMapping={setMapping}
          onChangeCurrency={setCurrency}
          onAnalyze={() => void handleAnalyze()}
        />
      )}

      {activeJob && <UploadJobStatusCard job={activeJob} />}

      {jobsQuery.data && jobsQuery.data.length > 0 && <UploadHistoryTable jobs={jobsQuery.data} />}
    </div>
  )
}
