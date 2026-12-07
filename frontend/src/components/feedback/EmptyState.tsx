import type { LucideIcon } from 'lucide-react'
import { Database, Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title?: string
  description?: string
  icon?: LucideIcon
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  title = 'No results found',
  description = 'No records match your current criteria. Try adjusting your filters or verifying the connected data snapshot.',
  icon: Icon = Inbox,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface/40 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="rounded-md border border-border bg-background p-2.5 text-muted-foreground mb-3.5">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs text-muted-foreground leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function LiveModuleEmptyState({
  title = 'No live data connected',
  description = 'This view displays only real backend records. No matching dataset or endpoint output is available in the current snapshot.',
  action,
}: Partial<Pick<EmptyStateProps, 'title' | 'description' | 'action'>>) {
  return <EmptyState title={title} description={description} icon={Database} action={action} />
}
