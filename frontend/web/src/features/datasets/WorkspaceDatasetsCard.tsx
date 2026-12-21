import { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Database, Trash2 } from 'lucide-react'
import { analyticsService, type WorkspaceDatasetItem } from '@/services/analytics'
import {
  resetActiveDataset,
  setActiveDatasetId,
  useActiveDatasetId,
} from '@/features/datasets/useActiveDataset'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { formatDate, formatNumber } from '@/lib/formatters'

const CURRENCIES = ['GBP', 'USD', 'EUR', 'INR'] as const

function EditableDatasetRow({
  dataset,
  isActive,
  onSelectActive,
  onUpdated,
  onDeleted,
}: {
  dataset: WorkspaceDatasetItem
  isActive: boolean
  onSelectActive: (id: string) => void
  onUpdated: () => void
  onDeleted: (id: string) => void
}) {
  const { user } = useAuth()
  const [name, setName] = useState(dataset.name)
  const [currency, setCurrency] = useState(dataset.currency)
  const [horizonDays, setHorizonDays] = useState(String(dataset.horizonDays))
  const [retrainSchedule, setRetrainSchedule] = useState<'manual' | 'weekly' | 'monthly'>(
    dataset.retrainSchedule === 'weekly' || dataset.retrainSchedule === 'monthly'
      ? dataset.retrainSchedule
      : 'manual',
  )
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const updateMutation = useMutation({
    mutationFn: () =>
      analyticsService.updateDataset(dataset.datasetId, {
        name: name.trim() || dataset.name,
        currency,
        horizonDays: Math.min(365, Math.max(30, Number.parseInt(horizonDays, 10) || 90)),
        retrainSchedule,
      }),
    onSuccess: () => {
      setErrorMsg(null)
      setFeedback('Dataset settings saved.')
      onUpdated()
    },
    onError: (err) => {
      setFeedback(null)
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => analyticsService.deleteDataset(dataset.datasetId),
    onSuccess: () => {
      onDeleted(dataset.datasetId)
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete dataset.')
      setConfirmingDelete(false)
    },
  })

  return (
    <div className="rounded-lg border border-border bg-surface-elevated/35 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-foreground truncate">{dataset.name}</span>
            <Badge variant={dataset.isDemo ? 'neutral' : 'accent'}>
              {dataset.isDemo ? 'Demo' : 'Uploaded'}
            </Badge>
            {isActive && (
              <Badge variant="success" dot>
                Active
              </Badge>
            )}
          </div>
          <p className="font-mono text-[11px] text-foreground-muted">
            {formatNumber(dataset.customerCount)} customers · {dataset.currency} ·{' '}
            {dataset.horizonDays}d
            {dataset.dateMax ? ` · cutoff ${formatDate(dataset.dateMax)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isActive && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelectActive(dataset.datasetId)}
            >
              Use in Dashboard
            </Button>
          )}
        </div>
      </div>

      {dataset.isEditable ? (
        <div className="space-y-3 border-t border-border/70 pt-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 block">
              <span className="text-[11px] font-medium text-foreground-subtle">Dataset Name</span>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setFeedback(null)
                }}
                maxLength={120}
                className="h-9 text-xs bg-background border-border"
                aria-label={`Dataset name for ${dataset.name}`}
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] font-medium text-foreground-subtle">Currency</span>
              <select
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value)
                  setFeedback(null)
                }}
                aria-label={`Currency for ${dataset.name}`}
                className="w-full h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                {CURRENCIES.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] font-medium text-foreground-subtle">
                Next Training Window (Days)
              </span>
              <Input
                type="number"
                min={30}
                max={365}
                value={horizonDays}
                onChange={(e) => {
                  setHorizonDays(e.target.value)
                  setFeedback(null)
                }}
                className="h-9 text-xs bg-background border-border"
                aria-label={`Forecast horizon days for ${dataset.name}`}
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] font-medium text-foreground-subtle">
                Auto-Retrain Cadence
              </span>
              <select
                value={retrainSchedule}
                onChange={(e) => {
                  setRetrainSchedule(e.target.value as 'manual' | 'weekly' | 'monthly')
                  setFeedback(null)
                }}
                aria-label={`Auto-retrain schedule for ${dataset.name}`}
                className="w-full h-9 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
              >
                <option value="manual">Manual only</option>
                <option value="weekly">Weekly refresh</option>
                <option value="monthly">Monthly refresh</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => updateMutation.mutate()}
                loading={updateMutation.isPending}
              >
                <Check className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Save Dataset Settings
              </Button>
              {feedback && (
                <span role="status" className="text-xs text-success">
                  {feedback}
                </span>
              )}
              {errorMsg && (
                <span role="alert" className="text-xs text-destructive">
                  {errorMsg}
                </span>
              )}
            </div>

            {user?.id !== dataset.ownerId ? (
              <span className="text-xs text-foreground-muted">
                Only the owner can delete this dataset.
              </span>
            ) : !confirmingDelete ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setConfirmingDelete(true)}
                className="text-destructive border-destructive/35 hover:bg-destructive/10"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Delete Dataset
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-destructive">Permanently delete?</span>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => deleteMutation.mutate()}
                  loading={deleteMutation.isPending}
                >
                  Confirm Delete
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                >
                  Cancel
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-foreground-muted border-t border-border/70 pt-2">
          Shared reference store snapshot (read-only). Upload your own CSV to customize settings or
          delete data.
        </p>
      )}
    </div>
  )
}

export function WorkspaceDatasetsCard() {
  const queryClient = useQueryClient()
  const selectedDatasetId = useActiveDatasetId()
  const [listStatus, setListStatus] = useState<string | null>(null)
  const datasetsQuery = useQuery({
    queryKey: ['datasets', 'list'],
    queryFn: analyticsService.getDatasets,
    staleTime: 30_000,
  })

  const datasets = datasetsQuery.data?.datasets ?? []
  const currentActiveId = selectedDatasetId ?? datasetsQuery.data?.activeDatasetId ?? null

  const invalidateWorkspace = () => {
    void queryClient.invalidateQueries({ queryKey: ['datasets'] })
    void queryClient.invalidateQueries({ queryKey: ['analytics'] })
  }

  return (
    <Card id="workspace-datasets" className="scroll-mt-20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <CardTitle>Workspace Datasets &amp; Settings</CardTitle>
        </div>
        <CardDescription>
          Switch active store data, update display currency or forecast window (30–365 days), or
          delete uploaded datasets.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {listStatus && (
          <p role="status" className="text-xs text-success">
            {listStatus}
          </p>
        )}
        {datasetsQuery.isPending ? (
          <p role="status" className="text-xs text-muted-foreground">
            Loading datasets…
          </p>
        ) : datasetsQuery.isError ? (
          <p role="alert" className="text-xs text-destructive">
            Unable to load workspace datasets.
          </p>
        ) : datasets.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No store datasets are loaded yet. Upload a CSV to manage store settings.
          </p>
        ) : (
          datasets.map((dataset) => (
            <EditableDatasetRow
              key={dataset.datasetId}
              dataset={dataset}
              isActive={dataset.datasetId === currentActiveId}
              onSelectActive={(id) => {
                setListStatus(null)
                setActiveDatasetId(id)
                invalidateWorkspace()
              }}
              onUpdated={() => {
                setListStatus(null)
                invalidateWorkspace()
              }}
              onDeleted={(deletedId) => {
                if (selectedDatasetId === deletedId) {
                  resetActiveDataset()
                }
                setListStatus('Dataset deleted.')
                invalidateWorkspace()
              }}
            />
          ))
        )}
      </CardContent>
    </Card>
  )
}
