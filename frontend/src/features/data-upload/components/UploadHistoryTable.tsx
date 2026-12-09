import type { UploadJobResponse } from '@/services/uploads'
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

export function UploadHistoryTable({ jobs }: { jobs: UploadJobResponse[] }) {
  return (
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
          {jobs.map((job) => (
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
  )
}
