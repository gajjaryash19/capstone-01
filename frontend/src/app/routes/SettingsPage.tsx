import { motion, useReducedMotion } from 'motion/react'
import { useNavigate } from 'react-router-dom'
import { Server, Database, Palette, Moon, Sun, Monitor, Check, LogOut, User } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/ui/PageHeader'
import { API_BASE_URL, APP_NAME, DATA_MODE } from '@/config/constants'
import { clientEnv } from '@/config/env'
import { useTheme, type Theme } from '@/hooks/useTheme'
import { useAuth } from '@/context/AuthContext'
import { systemService } from '@/services/system'
import { cn } from '@/lib/utils'
import { DURATION, EASINGS } from '@/styles/motion'

interface ThemeOption {
  value: Theme
  label: string
  description: string
  icon: typeof Moon
}

const themeOptions: ThemeOption[] = [
  {
    value: 'dark',
    label: 'Dark',
    description: 'Near-black workspace surfaces paired with electric-blue signal highlights.',
    icon: Moon,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'High-contrast alabaster palette for daylight work environments.',
    icon: Sun,
  },
  {
    value: 'system',
    label: 'System',
    description: 'Synchronizes automatically with your operating system appearance.',
    icon: Monitor,
  },
]

export function SettingsPage() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const shouldReduceMotion = useReducedMotion()

  const healthQuery = useQuery({
    queryKey: ['system-health'],
    queryFn: systemService.getHealth,
    refetchInterval: 30000,
    retry: false,
  })

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.01 : DURATION.normal, ease: EASINGS.out }}
      className="space-y-6 max-w-4xl"
    >
      <PageHeader
        title="Settings"
        description="Configure active theme preferences, verify API connectivity, and manage your signed-in session."
      />

      <Card className="divide-y divide-border bg-card border-border">
        {/* Functional Appearance Switcher */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-4">
            <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
              <Palette className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-medium text-foreground">Appearance</h2>
                <Badge variant="neutral" className="text-[10px] font-mono capitalize">
                  Active: {theme === 'system' ? `System (${resolvedTheme})` : resolvedTheme}
                </Badge>
              </div>
              <p className="text-xs text-foreground-muted mt-0.5">
                Applied immediately across the workspace and persisted locally in browser storage.
              </p>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label="Interface Theme Selection"
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1"
          >
            {themeOptions.map((option) => {
              const Icon = option.icon
              const isSelected = theme === option.value

              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => setTheme(option.value)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault()
                      setTheme(option.value)
                    }
                  }}
                  className={cn(
                    'flex flex-col text-left p-4 rounded-lg border cursor-pointer relative select-none',
                    'transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                    isSelected
                      ? 'border-accent bg-surface-elevated text-foreground'
                      : 'border-border bg-background hover:border-border-strong text-foreground-muted',
                  )}
                >
                  <div className="flex items-center justify-between w-full mb-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={cn(
                          'p-1.5 rounded-md border transition-colors',
                          isSelected
                            ? 'bg-accent text-accent-foreground border-accent'
                            : 'bg-surface-elevated text-foreground-muted border-border',
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-medium text-foreground">{option.label}</span>
                    </div>

                    {isSelected && (
                      <div className="h-4 w-4 rounded-full bg-accent flex items-center justify-center text-accent-foreground">
                        <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                  <p className="text-[11px] text-foreground-muted leading-relaxed">
                    {option.description}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Signed-in Session Control */}
        {user && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
                <User className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h2 className="text-sm font-medium text-foreground">Signed-In Session</h2>
                <p className="text-xs font-mono text-foreground-muted break-all">
                  {user.email ?? user.id}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleSignOut()}
              className="gap-1.5 shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </Button>
          </div>
        )}

        {/* Functional API Connectivity Status */}
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
            <Server className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-foreground">Backend API Endpoint</h2>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void healthQuery.refetch()}
                loading={healthQuery.isFetching}
              >
                Verify Connection
              </Button>
            </div>
            <p className="text-xs text-foreground-muted">
              Active FastAPI base address queried for analytics summaries, customer intelligence,
              and model predictions.
            </p>
            <span className="inline-block max-w-full break-all rounded-md bg-background px-2.5 py-1.5 font-mono text-xs text-foreground border border-border">
              {API_BASE_URL}
            </span>
          </div>
        </div>

        {/* Runtime Diagnostics */}
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
            <Database className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex-1 space-y-3">
            <h2 className="text-sm font-medium text-foreground">Environment Diagnostics</h2>
            <div className="grid gap-3 text-xs sm:grid-cols-3">
              <div>
                <span className="text-foreground-subtle block">Application</span>
                <span className="font-medium text-foreground mt-0.5 block">{APP_NAME}</span>
              </div>
              <div>
                <span className="text-foreground-subtle block">Data Mode</span>
                <span className="font-mono uppercase text-foreground mt-0.5 block">
                  {DATA_MODE}
                </span>
              </div>
              <div>
                <span className="text-foreground-subtle block">API Health</span>
                <div className="mt-0.5">
                  {healthQuery.isSuccess ? (
                    <Badge variant="accent" dot className="font-mono text-[10px]">
                      Online ({healthQuery.data?.status || 'ok'})
                    </Badge>
                  ) : (
                    <Badge variant="warning" dot className="font-mono text-[10px]">
                      Offline
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {clientEnv.warnings.length > 0 && (
              <div
                role="alert"
                className="rounded-md border border-warning/35 bg-warning/10 px-3 py-2 text-[11px] text-foreground space-y-1"
              >
                {clientEnv.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  )
}

export default SettingsPage
