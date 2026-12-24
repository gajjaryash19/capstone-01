import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, History, Trash2, UserPlus, Users } from 'lucide-react'
import { analyticsService, type AuditLogItem } from '@/services/analytics'
import { resetActiveDataset } from '@/features/datasets/useActiveDataset'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { formatDate } from '@/lib/formatters'

function describeAuditEvent(event: AuditLogItem): {
  title: string
  badge: string
  variant: 'accent' | 'neutral' | 'success' | 'warning' | 'destructive'
  detail: string | null
} {
  const targetName = event.resourceName || event.resourceId || 'Dataset'
  const details = event.details ?? {}

  switch (event.action) {
    case 'dataset.uploaded': {
      const rows = typeof details.cleanRows === 'number' ? `${details.cleanRows} clean rows` : null
      const customers =
        typeof details.customersProcessed === 'number'
          ? `${details.customersProcessed} customers`
          : null
      const currency = typeof details.currency === 'string' ? details.currency : null
      const summary = [customers, rows, currency].filter(Boolean).join(' · ')
      return {
        title: `Uploaded ${targetName}`,
        badge: 'Uploaded',
        variant: 'success',
        detail: summary || null,
      }
    }
    case 'dataset.upload_failed':
      return {
        title: `Upload failed for ${targetName}`,
        badge: 'Failed',
        variant: 'destructive',
        detail: typeof details.error === 'string' ? details.error : null,
      }
    case 'dataset.updated': {
      const changes = Object.entries(details)
        .filter(([key]) => key !== 'updated')
        .map(([key, value]) => `${key}: ${String(value)}`)
      return {
        title: `Updated ${targetName}`,
        badge: 'Updated',
        variant: 'accent',
        detail: changes.length > 0 ? changes.join(' · ') : 'Settings updated',
      }
    }
    case 'dataset.deleted':
      return {
        title: `Deleted ${targetName}`,
        badge: 'Deleted',
        variant: 'warning',
        detail: 'File and its customer scores removed',
      }
    default:
      return {
        title: `${event.action} (${targetName})`,
        badge: event.resourceType,
        variant: 'neutral',
        detail: null,
      }
  }
}

export function WorkspaceActivityCard() {
  const auditQuery = useQuery({
    queryKey: ['datasets', 'audit-logs'],
    queryFn: () => analyticsService.getAuditLogs(20),
    staleTime: 15_000,
  })

  const events = auditQuery.data?.events ?? []

  return (
    <Card id="workspace-activity" className="scroll-mt-20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <CardTitle>Activity Log</CardTitle>
        </div>
        <CardDescription>
          Recent list of file uploads, setting updates, and deletions in your workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {auditQuery.isPending ? (
          <p className="text-xs text-muted-foreground">Loading activity log…</p>
        ) : auditQuery.isError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive"
          >
            <span>
              Could not load activity log:{' '}
              {auditQuery.error instanceof Error ? auditQuery.error.message : 'Unexpected error.'}
            </span>
            <Button variant="outline" size="sm" onClick={() => void auditQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : events.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No workspace activity recorded yet. Uploads, edits, and deletions will appear here.
          </p>
        ) : (
          <ul className="divide-y divide-border/70 rounded-md border border-border">
            {events.map((event) => {
              const meta = describeAuditEvent(event)
              return (
                <li
                  key={event.id}
                  className="flex flex-wrap items-start justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={meta.variant}>{meta.badge}</Badge>
                      <span className="font-medium text-foreground truncate">{meta.title}</span>
                    </div>
                    {meta.detail && <p className="text-xs text-foreground-muted">{meta.detail}</p>}
                  </div>
                  <time
                    dateTime={event.createdAt}
                    className="font-mono text-xs text-foreground-subtle shrink-0 tabular-nums"
                  >
                    {formatDate(event.createdAt)}
                  </time>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function WorkspaceDangerZoneCard() {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const deleteWorkspaceMutation = useMutation({
    mutationFn: () => analyticsService.deleteWorkspaceData(),
    onSuccess: (res) => {
      resetActiveDataset()
      setConfirming(false)
      setErrorMsg(null)
      setStatusMsg(
        `Deleted ${res?.datasetsDeleted ?? 0} datasets, ${res?.uploadJobsDeleted ?? 0} upload jobs, and all workspace history.`,
      )
      void queryClient.invalidateQueries({ queryKey: ['datasets'] })
      void queryClient.invalidateQueries({ queryKey: ['analytics'] })
      void queryClient.invalidateQueries({ queryKey: ['uploads'] })
    },
    onError: (err) => {
      setStatusMsg(null)
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete account data.')
    },
  })

  return (
    <Card id="delete-account-data" className="border-destructive/40 scroll-mt-20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />
          <CardTitle className="text-destructive">Delete Account Data</CardTitle>
        </div>
        <CardDescription>
          Permanently delete all your uploaded files, customer numbers, saved column choices, upload
          history, and activity log. The shared sample dataset stays untouched. Your sign-in account
          stays active.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!confirming ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setStatusMsg(null)
              setErrorMsg(null)
              setConfirming(true)
            }}
            className="min-h-11 border-destructive/40 text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
            Delete my account data
          </Button>
        ) : (
          <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3.5 space-y-3">
            <p className="text-xs font-medium text-foreground">
              This permanently deletes all uploaded store data and account history. This action
              cannot be undone.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => deleteWorkspaceMutation.mutate()}
                loading={deleteWorkspaceMutation.isPending}
                className="min-h-10"
              >
                Confirm permanent deletion
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={deleteWorkspaceMutation.isPending}
                onClick={() => setConfirming(false)}
                className="min-h-10"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {statusMsg && (
          <p role="status" className="text-xs text-success">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p role="alert" className="text-xs text-destructive">
            {errorMsg}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export function WorkspaceTeamSharingCard() {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'editor' | 'viewer'>('editor')
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const membersQuery = useQuery({
    queryKey: ['datasets', 'members'],
    queryFn: analyticsService.getWorkspaceMembers,
    staleTime: 15_000,
  })

  const inviteMutation = useMutation({
    mutationFn: (invitedEmail: string) =>
      analyticsService.inviteWorkspaceMember({ email: invitedEmail, role }),
    onSuccess: (_data, invitedEmail) => {
      setEmail('')
      setErrorMsg(null)
      setStatusMsg(`Invitation recorded for ${invitedEmail}.`)
      void queryClient.invalidateQueries({ queryKey: ['datasets', 'members'] })
      void queryClient.invalidateQueries({ queryKey: ['datasets', 'audit-logs'] })
    },
    onError: (err) => {
      setStatusMsg(null)
      setErrorMsg(err instanceof Error ? err.message : 'Unable to invite teammate.')
    },
  })

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => analyticsService.removeWorkspaceMember(memberId),
    onSuccess: () => {
      setErrorMsg(null)
      setStatusMsg('Teammate removed from workspace.')
      void queryClient.invalidateQueries({ queryKey: ['datasets', 'members'] })
      void queryClient.invalidateQueries({ queryKey: ['datasets', 'audit-logs'] })
    },
    onError: (err) => {
      setStatusMsg(null)
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove teammate.')
    },
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = email.trim()
    if (!trimmed) {
      setStatusMsg(null)
      setErrorMsg('Please enter a teammate email address.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setStatusMsg(null)
      setErrorMsg('Please enter a valid email address.')
      return
    }
    setStatusMsg(null)
    setErrorMsg(null)
    inviteMutation.mutate(trimmed)
  }

  const members = membersQuery.data?.members ?? []

  return (
    <Card id="workspace-team" className="scroll-mt-20">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <CardTitle>Team Sharing</CardTitle>
        </div>
        <CardDescription>
          Invite teammates to view your dashboard or help edit store files.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
          <Input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (errorMsg) setErrorMsg(null)
              if (statusMsg) setStatusMsg(null)
            }}
            placeholder="teammate@yourshop.com"
            aria-label="Teammate email address"
            aria-invalid={Boolean(errorMsg)}
            className="h-10 text-xs flex-1"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'editor' | 'viewer')}
            aria-label="Teammate workspace role"
            className="h-10 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
          >
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <Button
            type="submit"
            size="sm"
            loading={inviteMutation.isPending}
            disabled={!email.trim()}
            className="h-10 shrink-0"
          >
            <UserPlus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Invite
          </Button>
        </form>

        {statusMsg && (
          <p role="status" className="text-xs text-success">
            {statusMsg}
          </p>
        )}
        {errorMsg && (
          <p role="alert" className="text-xs text-destructive">
            {errorMsg}
          </p>
        )}

        {membersQuery.isPending ? (
          <p role="status" className="text-xs text-muted-foreground">
            Loading workspace members…
          </p>
        ) : membersQuery.isError ? (
          <p role="alert" className="text-xs text-destructive">
            Unable to load workspace members.
          </p>
        ) : members.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Only you currently have access to this workspace.
          </p>
        ) : (
          <ul className="divide-y divide-border/70 rounded-md border border-border">
            {members.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-medium text-foreground truncate">{member.memberEmail}</span>
                  <Badge variant="neutral" className="capitalize">
                    {member.role}
                  </Badge>
                  <Badge variant="accent" className="capitalize">
                    {member.status}
                  </Badge>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={removeMutation.isPending}
                  onClick={() => removeMutation.mutate(member.id)}
                  className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
