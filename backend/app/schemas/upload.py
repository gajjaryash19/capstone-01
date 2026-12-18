from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


DateFormatChoice = Literal["auto", "day_first", "month_first"]
DecimalSeparatorChoice = Literal[".", ","]


class ValidationCheckItem(BaseModel):
    key: str
    label: str
    status: Literal["pass", "warn", "fail"]
    metric: str
    message: str


class ValidationSamplePair(BaseModel):
    raw: Optional[str] = None
    parsed: Optional[str] = None


class ValidationReportResponse(BaseModel):
    verdict: Literal["pass", "warn", "fail"]
    checks: List[ValidationCheckItem] = Field(default_factory=list)
    dateSamples: List[ValidationSamplePair] = Field(default_factory=list)
    amountSamples: List[ValidationSamplePair] = Field(default_factory=list)
    cleanRows: int = 0
    rawRows: int = 0
    customerCount: int = 0


class CsvColumnMapping(BaseModel):
    customerId: str = Field(..., min_length=1, description="Column containing unique customer identifier")
    invoiceDate: str = Field(..., min_length=1, description="Column containing transaction date/timestamp")
    invoiceId: Optional[str] = Field(None, description="Optional column for order/invoice ID")
    amountMode: Literal["line_total", "quantity_x_price"] = "line_total"
    amountColumn: Optional[str] = Field(None, description="Column with signed line/order total")
    quantityColumn: Optional[str] = Field(None, description="Quantity column when amountMode=quantity_x_price")
    unitPriceColumn: Optional[str] = Field(None, description="Unit price column when amountMode=quantity_x_price")
    countryColumn: Optional[str] = Field(None, description="Optional customer country column")
    customerNameColumn: Optional[str] = Field(None, description="Optional customer name column")
    customerEmailColumn: Optional[str] = Field(None, description="Optional customer email column")
    segmentColumn: Optional[str] = Field(None, description="Optional pre-assigned customer segment column")
    currencyColumn: Optional[str] = Field(None, description="Optional transaction currency code column")
    productColumn: Optional[str] = Field(None, description="Optional product SKU or item description column")


class SuggestedCsvMapping(BaseModel):
    customerId: Optional[str] = None
    invoiceDate: Optional[str] = None
    invoiceId: Optional[str] = None
    amountMode: Literal["line_total", "quantity_x_price"] = "line_total"
    amountColumn: Optional[str] = None
    quantityColumn: Optional[str] = None
    unitPriceColumn: Optional[str] = None
    countryColumn: Optional[str] = None
    customerNameColumn: Optional[str] = None
    customerEmailColumn: Optional[str] = None
    segmentColumn: Optional[str] = None
    currencyColumn: Optional[str] = None
    productColumn: Optional[str] = None


class SavedMappingPreferences(BaseModel):
    mapping: CsvColumnMapping
    currency: str = "GBP"
    dateFormat: DateFormatChoice = "auto"
    decimalSeparator: DecimalSeparatorChoice = "."
    source: Literal["exact_headers", "matching_columns"] = "exact_headers"


class CsvPreviewRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    csvText: str = Field(..., min_length=1, max_length=26_000_000)
    mapping: Optional[CsvColumnMapping] = None
    dateFormat: DateFormatChoice = "auto"
    decimalSeparator: DecimalSeparatorChoice = "."
    horizonDays: int = Field(90, ge=30, le=365)


class CsvPreviewResponse(BaseModel):
    filename: str
    columns: List[str]
    totalRows: int
    sampleRows: List[Dict[str, Optional[str]]]
    suggestedMapping: SuggestedCsvMapping
    savedPreferences: Optional[SavedMappingPreferences] = None
    validationReport: Optional[ValidationReportResponse] = None


class CsvAnalyzeRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    csvText: str = Field(..., min_length=1, max_length=26_000_000)
    mapping: CsvColumnMapping
    currency: str = Field("GBP", min_length=3, max_length=3, pattern="^[A-Za-z]{3}$")
    horizonDays: int = Field(90, ge=30, le=365)
    dateFormat: DateFormatChoice = "auto"
    decimalSeparator: DecimalSeparatorChoice = "."
    datasetName: Optional[str] = Field(None, min_length=1, max_length=255)


class UploadJobResponse(BaseModel):
    jobId: str
    datasetId: Optional[str] = None
    filename: str
    status: str
    stage: str
    currency: str
    horizonDays: int
    rawRows: Optional[int] = None
    cleanRows: Optional[int] = None
    customersProcessed: Optional[int] = None
    modelRunId: Optional[str] = None
    cutoffDate: Optional[str] = None
    evaluationMode: Optional[str] = None
    summaryNotes: Optional[Dict[str, object]] = None
    driftSummary: Optional[Dict[str, object]] = None
    validationReport: Optional[ValidationReportResponse] = None
    errorMessage: Optional[str] = None
    canRetry: bool = False
    canCancel: bool = False
    createdAt: str
    completedAt: Optional[str] = None
