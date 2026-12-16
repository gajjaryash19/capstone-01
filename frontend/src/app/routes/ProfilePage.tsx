import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  Copy,
  KeyRound,
  LogOut,
  Mail,
  Monitor,
  Moon,
  RefreshCw,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  User as UserIcon,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageHeader } from '@/components/ui/PageHeader'
import { clientEnv } from '@/config/env'
import { useAuth } from '@/context/AuthContext'
import type { Theme } from '@/context/theme-types'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { useTheme } from '@/hooks/useTheme'
import { systemService } from '@/services/system'

const ONBOARDING_DISMISSED_KEY = 'vyora_onboarding_dismissed'

type MotionOptionId = 'system' | 'reduce' | 'no-preference'

interface RadioOption<T extends string> {
  id: T
  label: string
  description: string
}

const THEME_OPTIONS: ReadonlyArray<RadioOption<Theme> & { icon: typeof Moon }> = [
  {
    id: 'dark',
    label: 'Dark',
    description: 'Low-glare precision slate workspace',
    icon: Moon,
  },
  {
    id: 'light',
    label: 'Light',
    description: 'High-clarity daytime analytical canvas',
    icon: Sun,
  },
  {
    id: 'system',
    label: 'System',
    description: 'Follows your operating system appearance',
    icon: Monitor,
  },
]

const MOTION_OPTIONS: ReadonlyArray<RadioOption<MotionOptionId>> = [
  {
    id: 'system',
    label: 'Match OS',
    description: 'Follows your device reduced-motion preference',
  },
  {
    id: 'reduce',
    label: 'Reduced',
    description: 'Minimizes transitions and particle motion',
  },
  {
    id: 'no-preference',
    label: 'Full',
    description: 'Enables standard transitions and ambient depth',
  },
]

function getAccountName(user: User | null): string {
  const metadata = user?.user_metadata as Record<string, unknown> | undefined
  const rawFull = typeof metadata?.full_name === 'string' ? metadata.full_name.trim() : ''
  const rawName = typeof metadata?.name === 'string' ? metadata.name.trim() : ''
  if (rawFull) return rawFull
  if (rawName) return rawName
  const emailPrefix = user?.email?.split('@')[0]?.trim()
  return emailPrefix || 'Vyora User'
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
  if (parts.length === 0) return 'V'
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || 'V'
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

function formatProvider(user: User | null): string {
  const raw = user?.app_metadata?.provider
  if (typeof raw !== 'string' || !raw.trim()) return 'Email & Password'
  const normalized = raw.trim().toLowerCase()
  if (normalized === 'google') return 'Google OAuth'
  if (normalized === 'email') return 'Email & Password'
  return `${normalized[0].toUpperCase()}${normalized.slice(1)}`
}

function readGuideDismissed(): boolean {
  try {
    return (
      typeof window !== 'undefined' && window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === '1'
    )
  } catch {
    return false
  }
}

function writeGuideDismissed(dismissed: boolean): void {
  try {
    if (typeof window === 'undefined') return
    if (dismissed) {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, '1')
    } else {
      window.localStorage.removeItem(ONBOARDING_DISMISSED_KEY)
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function handleRadioGroupKeyDown<T extends string>(
  event: KeyboardEvent<HTMLButtonElement>,
  options: ReadonlyArray<{ id: T }>,
  currentIndex: number,
  onSelect: (id: T) => void,
  refs: ReadonlyArray<HTMLButtonElement | null>,
): void {
  let nextIndex: number | null = null
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    nextIndex = (currentIndex + 1) % options.length
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    nextIndex = (currentIndex - 1 + options.length) % options.length
  } else if (event.key === 'Home') {
    nextIndex = 0
  } else if (event.key === 'End') {
    nextIndex = options.length - 1
  }

  if (nextIndex === null) return
  event.preventDefault()
  const targetOption = options[nextIndex]
  onSelect(targetOption.id)
  refs[nextIndex]?.focus()
}

export function ProfilePage() {
  const navigate = useNavigate()
  const {
    user,
    session,
    isConfigured,
    authEvent,
    signOut,
    updatePassword,
    resetPasswordForEmail,
    updateProfileName,
  } = useAuth()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const reducedMotionPreference = useExperienceStore((s) => s.reducedMotionPreference)
  const setReducedMotionPreference = useExperienceStore((s) => s.setReducedMotionPreference)

  const themeButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const motionButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const copyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const accountName = getAccountName(user)
  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const displayNameInput = nameDraft ?? accountName
  const [isSavingName, setIsSavingName] = useState(false)
  const [nameStatus, setNameStatus] = useState<{
    kind: 'success' | 'error'
    message: string
  } | null>(null)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSavingPassword, setIsSavingPassword] = useState(false)
  const [isSendingReset, setIsSendingReset] = useState(false)
  const [passwordStatus, setPasswordStatus] = useState<{
    kind: 'success' | 'error'
    message: string
  } | null>(null)

  const [isSigningOut, setIsSigningOut] = useState(false)
  const [copiedId, setCopiedId] = useState(false)
  const [guideDismissed, setGuideDismissed] = useState<boolean>(() => readGuideDismissed())

  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: systemService.getHealth,
    retry: false,
  })

  const systemInfoQuery = useQuery({
    queryKey: ['system-info'],
    queryFn: systemService.getSystemInfo,
    retry: false,
  })

  const initials = getInitials(accountName)
  const isNameDirty = displayNameInput.trim().length > 0 && displayNameInput.trim() !== accountName
  const activeSessionExpiry = session?.expires_at
    ? formatDate(new Date(session.expires_at * 1000).toISOString())
    : '—'

  async function handleSaveDisplayName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = displayNameInput.trim()
    if (!trimmed) {
      setNameStatus({ kind: 'error', message: 'Display name cannot be empty.' })
      return
    }
    setIsSavingName(true)
    setNameStatus(null)
    const { error } = await updateProfileName(trimmed)
    setIsSavingName(false)
    if (error) {
      setNameStatus({ kind: 'error', message: error.message || 'Unable to update display name.' })
      return
    }
    setNameDraft(null)
    setNameStatus({ kind: 'success', message: 'Display name updated.' })
  }

  async function handleUpdatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (newPassword.length < 8) {
      setPasswordStatus({
        kind: 'error',
        message: 'New password must be at least 8 characters.',
      })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordStatus({ kind: 'error', message: 'Passwords do not match.' })
      return
    }
    setIsSavingPassword(true)
    setPasswordStatus(null)
    const { error } = await updatePassword(newPassword)
    setIsSavingPassword(false)
    if (error) {
      setPasswordStatus({
        kind: 'error',
        message: error.message || 'Unable to update password.',
      })
      return
    }
    setNewPassword('')
    setConfirmPassword('')
    setPasswordStatus({ kind: 'success', message: 'Password updated successfully.' })
  }

  async function handleSendPasswordReset() {
    if (!user?.email) return
    setIsSendingReset(true)
    setPasswordStatus(null)
    const { error } = await resetPasswordForEmail(user.email)
    setIsSendingReset(false)
    if (error) {
      setPasswordStatus({
        kind: 'error',
        message: error.message || 'Unable to send reset email.',
      })
      return
    }
    setPasswordStatus({
      kind: 'success',
      message: `Password reset email sent to ${user.email}.`,
    })
  }

  async function handleCopyUserId() {
    if (!user?.id || typeof navigator === 'undefined' || !navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(user.id)
      setCopiedId(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(false)
        copyTimerRef.current = null
      }, 1800)
    } catch {
      // Clipboard API unavailable in restricted context
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true)
    await signOut()
    setIsSigningOut(false)
    navigate('/login', { replace: true })
  }

  function handleToggleGuide() {
    const nextDismissed = !guideDismissed
    writeGuideDismissed(nextDismissed)
    setGuideDismissed(nextDismissed)
  }

  function handleRetryDiagnostics() {
    void healthQuery.refetch()
    void systemInfoQuery.refetch()
  }

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        title="Profile & Settings"
        description="Manage your Vyora account details, password security, workspace preferences, and deployment diagnostics."
        badge={
          <Badge variant={clientEnv.isProduction ? 'neutral' : 'secondary'}>
            {clientEnv.isProduction ? 'Production' : 'Development'}
          </Badge>
        }
        actions={
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-2"
            loading={isSigningOut}
            onClick={handleSignOut}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface-elevated text-sm font-semibold tracking-tight text-foreground"
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="truncate text-base">{accountName}</CardTitle>
                  <Badge variant={user?.email_confirmed_at ? 'success' : 'warning'} dot>
                    {user?.email_confirmed_at ? 'Verified' : 'Pending verification'}
                  </Badge>
                </div>
                <CardDescription className="truncate flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{user?.email ?? 'No email available'}</span>
                </CardDescription>
              </div>
            </div>
            <Badge variant="outline">{formatProvider(user)}</Badge>
          </CardHeader>

          <CardContent className="space-y-5">
            <dl className="grid grid-cols-1 gap-3 rounded-md border border-border/75 bg-surface-elevated/35 p-3.5 sm:grid-cols-3">
              <div className="space-y-1">
                <dt className="text-xs text-muted-foreground">
                  Member since
                </dt>
                <dd className="text-xs font-medium text-foreground tabular-nums">
                  {formatDate(user?.created_at)}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs text-muted-foreground">
                  Last sign-in
                </dt>
                <dd className="text-xs font-medium text-foreground tabular-nums">
                  {formatDate(user?.last_sign_in_at)}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs text-muted-foreground">
                  Session expires
                </dt>
                <dd className="text-xs font-medium text-foreground tabular-nums">
                  {activeSessionExpiry}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleSaveDisplayName} className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1.5">
                  <label
                    htmlFor="profile-display-name"
                    className="block text-xs font-medium text-foreground"
                  >
                    Display name
                  </label>
                  <Input
                    id="profile-display-name"
                    name="displayName"
                    autoComplete="name"
                    value={displayNameInput}
                    onChange={(event) => {
                      setNameDraft(event.target.value)
                      if (nameStatus) setNameStatus(null)
                    }}
                    placeholder="Enter your display name"
                    disabled={!isConfigured || isSavingName}
                    maxLength={80}
                    className="min-h-11"
                  />
                </div>
                <Button
                  type="submit"
                  variant={isNameDirty ? 'default' : 'secondary'}
                  className="min-h-11 shrink-0"
                  loading={isSavingName}
                  disabled={!isConfigured || !isNameDirty}
                >
                  Save name
                </Button>
              </div>

              {nameStatus && (
                <p
                  role={nameStatus.kind === 'error' ? 'alert' : 'status'}
                  className={
                    nameStatus.kind === 'error'
                      ? 'text-xs text-destructive'
                      : 'text-xs text-success'
                  }
                >
                  {nameStatus.message}
                </p>
              )}
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <UserIcon
                  className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                  aria-hidden="true"
                />
                <span className="text-muted-foreground">Account ID:</span>
                <code className="truncate font-mono text-[11px] text-foreground">
                  {user?.id ?? 'unavailable'}
                </code>
              </div>
              {user?.id && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 gap-1.5 px-3"
                  onClick={handleCopyUserId}
                  aria-label="Copy account ID"
                >
                  {copiedId ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy ID</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <CardTitle>Password & Security</CardTitle>
            </div>
            <CardDescription>
              Update your account password or trigger a verification reset email.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleUpdatePassword} className="space-y-3">
              <input
                type="text"
                name="username"
                autoComplete="username"
                value={user?.email ?? ''}
                readOnly
                tabIndex={-1}
                aria-hidden="true"
                className="sr-only"
              />
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-new-password"
                  className="block text-xs font-medium text-foreground"
                >
                  New password
                </label>
                <Input
                  id="profile-new-password"
                  name="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(event) => {
                    setNewPassword(event.target.value)
                    if (passwordStatus) setPasswordStatus(null)
                  }}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  disabled={!isConfigured || isSavingPassword}
                  className="min-h-11"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-confirm-password"
                  className="block text-xs font-medium text-foreground"
                >
                  Confirm password
                </label>
                <Input
                  id="profile-confirm-password"
                  name="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value)
                    if (passwordStatus) setPasswordStatus(null)
                  }}
                  placeholder="Repeat new password"
                  autoComplete="new-password"
                  disabled={!isConfigured || isSavingPassword}
                  className="min-h-11"
                />
              </div>

              <Button
                type="submit"
                variant="secondary"
                className="w-full min-h-11"
                loading={isSavingPassword}
                disabled={!isConfigured || !newPassword || !confirmPassword}
              >
                Update password
              </Button>
            </form>

            <div className="border-t border-border/70 pt-3 space-y-2">
              <Button
                type="button"
                variant="outline"
                className="w-full min-h-11"
                loading={isSendingReset}
                disabled={!isConfigured || !user?.email}
                onClick={handleSendPasswordReset}
              >
                Send password reset email
              </Button>
            </div>

            {passwordStatus && (
              <p
                role={passwordStatus.kind === 'error' ? 'alert' : 'status'}
                className={
                  passwordStatus.kind === 'error'
                    ? 'text-xs text-destructive'
                    : 'text-xs text-success'
                }
              >
                {passwordStatus.message}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Appearance</CardTitle>
              <Badge variant="outline">Active: {resolvedTheme}</Badge>
            </div>
            <CardDescription>
              Choose how Vyora renders across analytical views and exports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div
              role="radiogroup"
              aria-label="Theme"
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
            >
              {THEME_OPTIONS.map((option, index) => {
                const Icon = option.icon
                const isSelected = theme === option.id
                return (
                  <button
                    key={option.id}
                    ref={(node) => {
                      themeButtonRefs.current[index] = node
                    }}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setTheme(option.id)}
                    onKeyDown={(event) =>
                      handleRadioGroupKeyDown(
                        event,
                        THEME_OPTIONS,
                        index,
                        setTheme,
                        themeButtonRefs.current,
                      )
                    }
                    className={[
                      'min-h-11 flex flex-col items-start gap-1 rounded-md border p-3 text-left transition-colors cursor-pointer',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'border-foreground bg-surface-elevated text-foreground'
                        : 'border-border bg-card text-foreground-muted hover:border-border-strong hover:text-foreground',
                    ].join(' ')}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">{option.label}</span>
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </div>
                    <span className="text-[11px] leading-snug text-muted-foreground">
                      {option.description}
                    </span>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <CardTitle>Motion & Guided Setup</CardTitle>
            </div>
            <CardDescription>
              Adjust visual motion sensitivity and workspace onboarding visibility.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground" id="motion-preference-label">
                Motion preference
              </p>
              <div
                role="radiogroup"
                aria-labelledby="motion-preference-label"
                className="grid grid-cols-1 gap-2 sm:grid-cols-3"
              >
                {MOTION_OPTIONS.map((option, index) => {
                  const isSelected = reducedMotionPreference === option.id
                  return (
                    <button
                      key={option.id}
                      ref={(node) => {
                        motionButtonRefs.current[index] = node
                      }}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => setReducedMotionPreference(option.id)}
                      onKeyDown={(event) =>
                        handleRadioGroupKeyDown(
                          event,
                          MOTION_OPTIONS,
                          index,
                          setReducedMotionPreference,
                          motionButtonRefs.current,
                        )
                      }
                      className={[
                        'min-h-11 flex flex-col items-start gap-0.5 rounded-md border p-3 text-left transition-colors cursor-pointer',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isSelected
                          ? 'border-foreground bg-surface-elevated text-foreground'
                          : 'border-border bg-card text-foreground-muted hover:border-border-strong hover:text-foreground',
                      ].join(' ')}
                    >
                      <span className="text-xs font-medium text-foreground">{option.label}</span>
                      <span className="text-[11px] leading-snug text-muted-foreground">
                        {option.description}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border/75 bg-surface-elevated/35 p-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <BookOpen
                  className="mt-0.5 h-4 w-4 text-muted-foreground shrink-0"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-foreground">3-Step Workspace Guide</p>
                  <p className="text-[11px] text-muted-foreground">
                    {guideDismissed
                      ? 'Hidden on the overview dashboard.'
                      : 'Visible on the overview dashboard for quick CSV onboarding.'}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0"
                onClick={handleToggleGuide}
              >
                {guideDismissed ? 'Show guide' : 'Hide guide'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <CardTitle>API Connectivity</CardTitle>
              </div>
              <CardDescription>
                Live health status and version telemetry from the Vyora inference service.
              </CardDescription>
            </div>
            <Badge
              variant={
                healthQuery.isError
                  ? 'destructive'
                  : healthQuery.data?.status === 'ok'
                    ? 'success'
                    : 'secondary'
              }
              dot
            >
              {healthQuery.isPending
                ? 'Checking'
                : healthQuery.isError
                  ? 'Unreachable'
                  : `Healthy (${healthQuery.data?.status ?? 'ok'})`}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="space-y-1">
                <dt className="text-muted-foreground">Service name</dt>
                <dd className="font-medium text-foreground">
                  {systemInfoQuery.data?.app_name ?? 'Vyora API'}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-muted-foreground">API version</dt>
                <dd className="font-mono tabular-nums text-foreground">
                  {systemInfoQuery.data?.version ?? (healthQuery.isPending ? 'Checking…' : '—')}
                </dd>
              </div>
            </dl>

            {healthQuery.isError && (
              <p role="alert" className="text-xs text-destructive">
                {healthQuery.error instanceof Error
                  ? healthQuery.error.message
                  : 'Unable to reach the Vyora API service.'}
              </p>
            )}

            <Button
              type="button"
              variant="outline"
              className="min-h-11 gap-2"
              loading={healthQuery.isFetching || systemInfoQuery.isFetching}
              onClick={handleRetryDiagnostics}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Verify connection</span>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <CardTitle>Environment Diagnostics</CardTitle>
            </div>
            <CardDescription>
              Active client runtime endpoints, auth readiness, and build safety checks.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <dl className="space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">API Base URL</dt>
                <dd>
                  <code className="rounded bg-surface-elevated px-2 py-0.5 font-mono text-[11px] text-foreground break-all">
                    {clientEnv.apiBaseUrl}
                  </code>
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">Supabase Auth</dt>
                <dd>
                  <Badge variant={isConfigured ? 'success' : 'warning'}>
                    {isConfigured ? 'Configured' : 'Unavailable'}
                  </Badge>
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <dt className="text-muted-foreground">Session Event</dt>
                <dd className="font-medium text-foreground">{authEvent ?? 'ACTIVE'}</dd>
              </div>
            </dl>

            {clientEnv.warnings.length > 0 ? (
              <div
                role="alert"
                className="rounded-md border border-warning/40 bg-warning/10 p-3 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-medium text-warning">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Environment warnings</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-foreground-muted">
                  {clientEnv.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-md border border-border/75 bg-surface-elevated/35 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                <span>All client environment checks passed with zero security warnings.</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default ProfilePage
