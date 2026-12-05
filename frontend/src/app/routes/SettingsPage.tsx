import { motion, useReducedMotion } from 'motion/react'
import { Server, ShieldCheck, Database, Sun } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/PageHeader'
import { API_BASE_URL, APP_NAME } from '@/config/constants'
import { systemService } from '@/services/system'
import { DURATION, EASINGS } from '@/styles/motion'

export function SettingsPage() {
  const shouldReduceMotion = useReducedMotion()

  const { data: health, isSuccess } = useQuery({
    queryKey: ['system-health'],
    queryFn: systemService.getHealth,
    refetchInterval: 30000,
    retry: 1,
  })

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0.01 : DURATION.normal, ease: EASINGS.out }}
      className="space-y-6 max-w-4xl"
    >
      <PageHeader
        title="Settings"
        description="View API connections, data pipeline status, and system configuration."
      />

      <Card className="divide-y divide-border bg-surface border-border">
        {/* Light Theme Notice */}
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
            <Sun className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Interface Mode</h2>
              <Badge variant="neutral" className="text-[10px] font-mono">
                Light Mode Only
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Valora uses a clean, high-contrast light editorial interface for analytics clarity.
            </p>
          </div>
        </div>

        {/* Backend API Connection */}
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
            <Server className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-foreground">API Connection</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Backend service endpoint for data queries and model predictions.
            </p>
            <div className="mt-3">
              <span className="inline-block rounded-md bg-surface-elevated px-2.5 py-1 font-mono text-xs text-foreground border border-border">
                {API_BASE_URL}
              </span>
            </div>
          </div>
        </div>

        {/* Environment Information */}
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
            <Database className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-foreground">System Information</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Application version and service health status.
            </p>
            <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div className="text-muted-foreground">
                App Name: <span className="font-medium text-foreground">{APP_NAME}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <span>Platform Status:</span>
                {isSuccess ? (
                  <Badge variant="outline" className="font-mono text-[10px]">
                    Online ({health?.status || 'Connected'})
                  </Badge>
                ) : (
                  <Badge variant="outline" className="font-mono text-[10px] text-amber-400">
                    API Standby
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Data Privacy & Governance */}
        <div className="flex items-start gap-4 p-5 sm:p-6">
          <div className="rounded-md bg-surface-elevated p-2 text-foreground shrink-0 border border-border">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-foreground">Privacy & Security</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Customer data protection and encryption standards.
            </p>
          </div>
        </div>
      </Card>
    </motion.div>
  )
}

export default SettingsPage
