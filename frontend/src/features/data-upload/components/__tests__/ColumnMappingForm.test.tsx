import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ColumnMappingForm } from '../ColumnMappingForm'
import type { CsvColumnMapping, CsvPreviewResponse } from '@/services/uploads'

const preview: CsvPreviewResponse = {
  filename: 'orders.csv',
  columns: ['customer_id', 'order_date', 'amount', 'quantity', 'unit_price'],
  totalRows: 12,
  sampleRows: [
    {
      customer_id: 'C-101',
      order_date: '2025-10-01',
      amount: '149.50',
      quantity: '2',
      unit_price: '74.75',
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
    countryColumn: null,
    customerNameColumn: null,
    customerEmailColumn: null,
    segmentColumn: null,
    currencyColumn: null,
  },
}

const mapping: CsvColumnMapping = {
  customerId: 'customer_id',
  invoiceDate: 'order_date',
  invoiceId: null,
  amountMode: 'line_total',
  amountColumn: 'amount',
  quantityColumn: null,
  unitPriceColumn: null,
  countryColumn: null,
  customerNameColumn: null,
  customerEmailColumn: null,
  segmentColumn: null,
  currencyColumn: null,
}

describe('ColumnMappingForm', () => {
  it('shows required mapping progress, sample rows, and blocks analysis when invalid', () => {
    render(
      <ColumnMappingForm
        preview={preview}
        mapping={{ ...mapping, customerId: '' }}
        currency="GBP"
        canAnalyze={false}
        isSubmitting={false}
        validationBlockReason="Map all required columns."
        onChangeMapping={vi.fn()}
        onChangeCurrency={vi.fn()}
        onAnalyze={vi.fn()}
      />,
    )

    expect(screen.getByText('Required Mapped: 2/3')).toBeInTheDocument()
    expect(screen.getByText('Sample Rows (first 1)')).toBeInTheDocument()
    expect(screen.getByText('C-101')).toBeInTheDocument()
    expect(screen.getByText('Map all required columns.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Analyze & Train Model/i })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Reset' })).not.toBeInTheDocument()
  })

  it('updates mapping options and runs reset, validation, and analyze actions', async () => {
    const user = userEvent.setup()
    const mappingUpdates: Array<(prev: CsvColumnMapping) => CsvColumnMapping> = []
    const onChangeMapping = vi.fn((updater: (prev: CsvColumnMapping) => CsvColumnMapping) => {
      mappingUpdates.push(updater)
    })
    const onChangeCurrency = vi.fn()
    const onChangeDateFormat = vi.fn()
    const onChangeDecimalSeparator = vi.fn()
    const onChangeDatasetName = vi.fn()
    const onResetMapping = vi.fn()
    const onRevalidate = vi.fn()
    const onAnalyze = vi.fn()

    const { rerender } = render(
      <ColumnMappingForm
        preview={preview}
        mapping={mapping}
        currency="GBP"
        canAnalyze
        isSubmitting={false}
        onChangeMapping={onChangeMapping}
        onChangeCurrency={onChangeCurrency}
        onChangeDateFormat={onChangeDateFormat}
        onChangeDecimalSeparator={onChangeDecimalSeparator}
        onChangeDatasetName={onChangeDatasetName}
        onResetMapping={onResetMapping}
        onRevalidate={onRevalidate}
        onAnalyze={onAnalyze}
      />,
    )

    await user.selectOptions(screen.getByLabelText(/Customer ID/), 'amount')
    await user.selectOptions(screen.getByLabelText(/Transaction Date/), 'quantity')
    await user.selectOptions(screen.getByLabelText('Order / Invoice ID'), 'amount')
    await user.selectOptions(screen.getByLabelText(/Amount \/ Revenue Column/), 'quantity')
    await user.selectOptions(screen.getByLabelText('Country'), 'unit_price')
    await user.selectOptions(screen.getByLabelText('Customer Name'), 'customer_id')
    await user.selectOptions(screen.getByLabelText('Segment (optional)'), 'order_date')
    await user.selectOptions(screen.getByLabelText('Currency Column (optional)'), 'quantity')
    await user.selectOptions(screen.getByLabelText('Product / SKU Column (optional)'), 'unit_price')
    const changedMappings = mappingUpdates.map((update) => update(mapping))
    expect(changedMappings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ customerId: 'amount' }),
        expect.objectContaining({ invoiceDate: 'quantity' }),
        expect.objectContaining({ invoiceId: 'amount' }),
        expect.objectContaining({ amountColumn: 'quantity' }),
        expect.objectContaining({ countryColumn: 'unit_price' }),
        expect.objectContaining({ customerNameColumn: 'customer_id' }),
        expect.objectContaining({ segmentColumn: 'order_date' }),
        expect.objectContaining({ currencyColumn: 'quantity' }),
        expect.objectContaining({ productColumn: 'unit_price' }),
      ]),
    )

    await user.selectOptions(screen.getByLabelText('Revenue Calculation *'), 'quantity_x_price')
    expect(onChangeMapping).toHaveBeenCalled()
    const quantityMapping = { ...mapping, amountMode: 'quantity_x_price' as const }

    rerender(
      <ColumnMappingForm
        preview={preview}
        mapping={quantityMapping}
        currency="GBP"
        canAnalyze
        isSubmitting={false}
        dateFormat="day_first"
        decimalSeparator=","
        datasetName="October orders"
        rememberedMappingSource="matching_columns"
        onChangeMapping={onChangeMapping}
        onChangeCurrency={onChangeCurrency}
        onChangeDateFormat={onChangeDateFormat}
        onChangeDecimalSeparator={onChangeDecimalSeparator}
        onChangeDatasetName={onChangeDatasetName}
        onResetMapping={onResetMapping}
        onRevalidate={onRevalidate}
        onAnalyze={onAnalyze}
      />,
    )

    expect(screen.getByLabelText(/Quantity Column/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Unit Price Column/)).toBeInTheDocument()
    expect(screen.getByText('Remembered previous mapping')).toBeInTheDocument()
    expect(screen.getByLabelText('Dataset Name (optional)')).toHaveValue('October orders')

    await user.selectOptions(screen.getByLabelText(/Quantity Column/), 'quantity')
    await user.selectOptions(screen.getByLabelText(/Unit Price Column/), 'unit_price')
    expect(mappingUpdates.map((update) => update(quantityMapping))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ quantityColumn: 'quantity' }),
        expect.objectContaining({ unitPriceColumn: 'unit_price' }),
      ]),
    )

    await user.selectOptions(screen.getByLabelText('Currency'), 'USD')
    await user.selectOptions(screen.getByLabelText('Date Format'), 'month_first')
    await user.selectOptions(screen.getByLabelText('Number Decimal Format'), '.')
    await user.type(screen.getByLabelText('Dataset Name (optional)'), ' revised')
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await user.click(screen.getByRole('button', { name: /Re-check Format/i }))
    await user.click(screen.getByRole('button', { name: /Analyze & Train Model/i }))

    expect(onChangeCurrency).toHaveBeenCalledWith('USD')
    expect(onChangeDateFormat).toHaveBeenCalledWith('month_first')
    expect(onChangeDecimalSeparator).toHaveBeenCalledWith('.')
    expect(onChangeDatasetName).toHaveBeenCalled()
    expect(onResetMapping).toHaveBeenCalledOnce()
    expect(onRevalidate).toHaveBeenCalledOnce()
    expect(onAnalyze).toHaveBeenCalledOnce()
  })
})
