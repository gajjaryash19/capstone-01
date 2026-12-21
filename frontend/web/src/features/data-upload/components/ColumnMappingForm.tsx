import { RefreshCw, RotateCcw, Sparkles } from 'lucide-react'
import type {
  CsvColumnMapping,
  CsvPreviewResponse,
  DateFormatChoice,
  DecimalSeparatorChoice,
} from '@/services/uploads'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table'
import { formatNumber } from '@/lib/formatters'

interface ColumnMappingFormProps {
  preview: CsvPreviewResponse
  mapping: CsvColumnMapping
  currency: string
  canAnalyze: boolean
  isSubmitting: boolean
  dateFormat?: DateFormatChoice
  decimalSeparator?: DecimalSeparatorChoice
  datasetName?: string
  isValidating?: boolean
  validationBlocked?: boolean
  validationBlockReason?: string
  rememberedMappingSource?: 'exact_headers' | 'matching_columns' | null
  onChangeMapping: (updater: (prev: CsvColumnMapping) => CsvColumnMapping) => void
  onChangeCurrency: (currency: string) => void
  onChangeDateFormat?: (fmt: DateFormatChoice) => void
  onChangeDecimalSeparator?: (sep: DecimalSeparatorChoice) => void
  onChangeDatasetName?: (name: string) => void
  onResetMapping?: () => void
  onRevalidate?: () => void
  onAnalyze: () => void
}

export function ColumnMappingForm({
  preview,
  mapping,
  currency,
  canAnalyze,
  isSubmitting,
  dateFormat = 'auto',
  decimalSeparator = '.',
  datasetName,
  isValidating = false,
  validationBlocked = false,
  validationBlockReason,
  rememberedMappingSource = null,
  onChangeMapping,
  onChangeCurrency,
  onChangeDateFormat,
  onChangeDecimalSeparator,
  onChangeDatasetName,
  onResetMapping,
  onRevalidate,
  onAnalyze,
}: ColumnMappingFormProps) {
  const columns = preview.columns
  const requiredFields =
    mapping.amountMode === 'line_total'
      ? [mapping.customerId, mapping.invoiceDate, mapping.amountColumn]
      : [mapping.customerId, mapping.invoiceDate, mapping.quantityColumn, mapping.unitPriceColumn]
  const mappedRequiredCount = requiredFields.filter(Boolean).length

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
        required={required}
        onChange={(e) => onChange(e.target.value || null)}
        className="w-full h-10 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
      >
        <option value="" className="bg-popover text-popover-foreground">
          {required ? 'Select column…' : 'None (optional)'}
        </option>
        {columns.map((col) => (
          <option key={col} value={col} className="bg-popover text-popover-foreground">
            {col}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <Card className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-4">
        <div>
          <h2 className="text-sm font-medium text-foreground">Map Columns</h2>
          <p className="text-xs text-foreground-muted mt-0.5">
            Detected {formatNumber(preview.totalRows)} rows and {preview.columns.length} columns.
            Verify the fields below before running the model.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rememberedMappingSource && (
            <Badge variant="accent" className="font-mono text-[11px]">
              Remembered previous mapping
            </Badge>
          )}
          <Badge variant={canAnalyze ? 'success' : 'warning'} className="font-mono text-[11px]">
            Required Mapped: {mappedRequiredCount}/{requiredFields.length}
          </Badge>
          <Badge variant="neutral" className="font-mono text-[11px]">
            {preview.filename}
          </Badge>
          {rememberedMappingSource && onResetMapping && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onResetMapping}
              className="h-7 px-2 text-[11px] text-foreground-muted"
            >
              <RotateCcw className="mr-1 h-3 w-3" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {renderSelect(
          'map-customer-id',
          'Customer ID',
          mapping.customerId,
          (val) => onChangeMapping((m) => ({ ...m, customerId: val ?? '' })),
          true,
        )}
        {renderSelect(
          'map-invoice-date',
          'Transaction Date',
          mapping.invoiceDate,
          (val) => onChangeMapping((m) => ({ ...m, invoiceDate: val ?? '' })),
          true,
        )}
        {renderSelect('map-invoice-id', 'Order / Invoice ID', mapping.invoiceId, (val) =>
          onChangeMapping((m) => ({ ...m, invoiceId: val })),
        )}

        <label htmlFor="map-amount-mode" className="space-y-1.5 block">
          <span className="text-xs font-medium text-foreground">Revenue Calculation *</span>
          <select
            id="map-amount-mode"
            value={mapping.amountMode}
            onChange={(e) =>
              onChangeMapping((m) => ({
                ...m,
                amountMode: e.target.value as CsvColumnMapping['amountMode'],
              }))
            }
            className="w-full h-10 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <option value="line_total" className="bg-popover text-popover-foreground">
              Single Amount / Total Column
            </option>
            <option value="quantity_x_price" className="bg-popover text-popover-foreground">
              Quantity × Unit Price
            </option>
          </select>
        </label>

        {mapping.amountMode === 'line_total' ? (
          renderSelect(
            'map-amount',
            'Amount / Revenue Column',
            mapping.amountColumn,
            (val) => onChangeMapping((m) => ({ ...m, amountColumn: val })),
            true,
          )
        ) : (
          <>
            {renderSelect(
              'map-quantity',
              'Quantity Column',
              mapping.quantityColumn,
              (val) => onChangeMapping((m) => ({ ...m, quantityColumn: val })),
              true,
            )}
            {renderSelect(
              'map-unit-price',
              'Unit Price Column',
              mapping.unitPriceColumn,
              (val) => onChangeMapping((m) => ({ ...m, unitPriceColumn: val })),
              true,
            )}
          </>
        )}

        <label htmlFor="map-currency" className="space-y-1.5 block">
          <span className="text-xs font-medium text-foreground">Currency</span>
          <select
            id="map-currency"
            value={currency}
            onChange={(e) => onChangeCurrency(e.target.value)}
            className="w-full h-10 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
          >
            <option value="GBP" className="bg-popover text-popover-foreground">
              GBP (£)
            </option>
            <option value="USD" className="bg-popover text-popover-foreground">
              USD ($)
            </option>
            <option value="EUR" className="bg-popover text-popover-foreground">
              EUR (€)
            </option>
            <option value="INR" className="bg-popover text-popover-foreground">
              INR (₹)
            </option>
          </select>
        </label>

        {renderSelect('map-country', 'Country', mapping.countryColumn, (val) =>
          onChangeMapping((m) => ({ ...m, countryColumn: val })),
        )}
        {renderSelect(
          'map-email',
          'Customer Email (authorized contacts only)',
          mapping.customerEmailColumn,
          (val) => onChangeMapping((m) => ({ ...m, customerEmailColumn: val })),
        )}
        {renderSelect('map-name', 'Customer Name', mapping.customerNameColumn, (val) =>
          onChangeMapping((m) => ({ ...m, customerNameColumn: val })),
        )}
        {renderSelect('map-segment', 'Segment (optional)', mapping.segmentColumn, (val) =>
          onChangeMapping((m) => ({ ...m, segmentColumn: val })),
        )}
        {renderSelect(
          'map-currency-column',
          'Currency Column (optional)',
          mapping.currencyColumn,
          (val) => onChangeMapping((m) => ({ ...m, currencyColumn: val })),
        )}
        {renderSelect(
          'map-product-column',
          'Product / SKU Column (optional)',
          mapping.productColumn ?? null,
          (val) => onChangeMapping((m) => ({ ...m, productColumn: val })),
        )}

        {onChangeDateFormat && (
          <label htmlFor="map-date-format" className="space-y-1.5 block">
            <span className="text-xs font-medium text-foreground">Date Format</span>
            <select
              id="map-date-format"
              value={dateFormat}
              onChange={(e) => onChangeDateFormat(e.target.value as DateFormatChoice)}
              className="w-full h-10 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <option value="auto" className="bg-popover text-popover-foreground">
                Auto-detect (YYYY-MM-DD, ISO, or local)
              </option>
              <option value="day_first" className="bg-popover text-popover-foreground">
                Day first (DD/MM/YYYY)
              </option>
              <option value="month_first" className="bg-popover text-popover-foreground">
                Month first (MM/DD/YYYY)
              </option>
            </select>
          </label>
        )}

        {onChangeDecimalSeparator && (
          <label htmlFor="map-decimal-sep" className="space-y-1.5 block">
            <span className="text-xs font-medium text-foreground">Number Decimal Format</span>
            <select
              id="map-decimal-sep"
              value={decimalSeparator}
              onChange={(e) => onChangeDecimalSeparator(e.target.value as DecimalSeparatorChoice)}
              className="w-full h-10 rounded-md border border-border bg-surface-elevated/60 px-2.5 text-xs text-foreground focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <option value="." className="bg-popover text-popover-foreground">
                Dot (123.45)
              </option>
              <option value="," className="bg-popover text-popover-foreground">
                Comma (123,45)
              </option>
            </select>
          </label>
        )}

        {onChangeDatasetName && (
          <label htmlFor="map-dataset-name" className="space-y-1.5 block">
            <span className="text-xs font-medium text-foreground">Dataset Name (optional)</span>
            <Input
              id="map-dataset-name"
              value={datasetName ?? ''}
              onChange={(e) => onChangeDatasetName(e.target.value)}
              placeholder={preview.filename}
              maxLength={120}
              className="h-10 text-xs bg-surface-elevated/60 border-border"
            />
          </label>
        )}
      </div>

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
          {validationBlockReason ||
            'Running analysis creates a new isolated snapshot and makes it your active workspace view (earlier uploads stay preserved).'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {onRevalidate && (
            <Button
              type="button"
              variant="outline"
              onClick={onRevalidate}
              disabled={!canAnalyze || isValidating || isSubmitting}
              loading={isValidating}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Re-check Format
            </Button>
          )}
          <Button
            type="button"
            onClick={onAnalyze}
            disabled={!canAnalyze || validationBlocked || isSubmitting}
            loading={isSubmitting}
          >
            <Sparkles className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
            Analyze &amp; Train Model
          </Button>
        </div>
      </div>
    </Card>
  )
}
