import { useRef, useState } from 'react'
import { Upload, FileSpreadsheet, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

interface CsvDropzoneProps {
  disabled: boolean
  isLoading: boolean
  loadedFilename: string | null
  errorMsg: string | null
  onSelectFile: (file: File) => void
}

export function CsvDropzone({
  disabled,
  isLoading,
  loadedFilename,
  errorMsg,
  onSelectFile,
}: CsvDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  return (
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
          if (dropped) onSelectFile(dropped)
        }}
        className={`flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors ${
          isDragging
            ? 'border-accent bg-accent/5'
            : 'border-border-strong bg-surface-elevated/30 hover:border-accent/60'
        }`}
      >
        <div className="rounded-full bg-surface-elevated p-3 border border-border mb-3">
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-accent" />
          ) : (
            <Upload className="h-5 w-5 text-accent" />
          )}
        </div>
        <p className="text-sm font-medium text-foreground">
          {loadedFilename ? `Loaded: ${loadedFilename}` : 'Drop a transaction CSV file here'}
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
            if (selected) onSelectFile(selected)
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          disabled={isLoading || disabled}
          onClick={() => fileInputRef.current?.click()}
        >
          <FileSpreadsheet className="mr-2 h-3.5 w-3.5" />
          {loadedFilename ? 'Choose Different CSV' : 'Select CSV File'}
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
  )
}
