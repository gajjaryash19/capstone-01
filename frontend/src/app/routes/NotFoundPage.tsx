import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DotGrid } from '@/components/ui/DotGrid'
import { VyoraLogo } from '@/components/brand/VyoraLogo'
import { useTheme } from '@/hooks/useTheme'
import { prefetchRoute } from '@/lib/router/prefetch'

export function NotFoundPage() {
  const { resolvedTheme } = useTheme()
  const isDark = resolvedTheme === 'dark'

  return (
    <div className="relative overflow-hidden min-h-screen flex items-center justify-center bg-background text-foreground p-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <DotGrid
          baseColor={isDark ? '#343942' : '#c5ccd9'}
          activeColor={isDark ? '#a4b7ff' : '#4460d6'}
          dotSize={4}
          gap={22}
          proximity={140}
          glow={0.45}
          fade={0.45}
          opacity={isDark ? 0.5 : 0.45}
        />
      </div>

      <div className="relative z-10 text-center max-w-sm">
        <div className="mb-6 flex justify-center">
          <VyoraLogo variant="primary" size="md" />
        </div>
        <span className="font-mono text-4xl font-semibold tracking-tight text-foreground">404</span>
        <h1 className="mt-3 text-lg font-semibold text-foreground">Page Not Found</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button asChild size="sm">
            <Link
              to="/app"
              onPointerEnter={() => {
                prefetchRoute('appLayout')
                prefetchRoute('overview')
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              Back to Dashboard
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link
              to="/"
              onPointerEnter={() => {
                prefetchRoute('landing')
              }}
            >
              Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}

export default NotFoundPage
