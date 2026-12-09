import { AlertCircle, AlertTriangle, CheckCircle } from 'lucide-react'

export function SupabaseSetupNotice({ actionLabel }: { actionLabel: string }) {
  return (
    <div className="rounded-md border border-warning/35 bg-warning/10 p-3 text-xs text-foreground space-y-1">
      <div className="flex items-center gap-1.5 font-medium text-warning">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>Supabase Setup Required</span>
      </div>
      <p className="text-[11px] text-foreground-muted leading-relaxed">
        Configure <code className="font-mono text-foreground">VITE_SUPABASE_URL</code> and{' '}
        <code className="font-mono text-foreground">VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
        <code className="font-mono text-foreground">frontend/.env</code> to {actionLabel}.
      </p>
    </div>
  )
}

export function AuthErrorAlert({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2"
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
      <span>{message}</span>
    </div>
  )
}

export function AuthInfoAlert({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="rounded-md border border-accent/35 bg-accent/10 p-3 text-xs text-foreground flex items-start gap-2"
    >
      <CheckCircle className="h-4 w-4 shrink-0 text-accent mt-0.5" />
      <span>{message}</span>
    </div>
  )
}

export function AuthOrDivider() {
  return (
    <div className="relative flex items-center py-0.5">
      <div className="flex-grow border-t border-border" />
      <span className="mx-3 shrink font-mono text-[10px] uppercase tracking-[0.16em] text-foreground-subtle">
        or
      </span>
      <div className="flex-grow border-t border-border" />
    </div>
  )
}
