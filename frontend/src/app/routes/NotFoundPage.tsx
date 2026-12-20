import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { DisplayPeriod } from '@/components/ui/DisplayPeriod'
import { DotGrid } from '@/components/ui/DotGrid'
import { VyoraStaticLogo } from '@/components/brand/VyoraStaticLogo'
import { useSmoothNavigate } from '@/experience/SceneTransitionContext'
import { prefetchRoute } from '@/lib/router/prefetch'

export function NotFoundPage() {
  const sceneTransition = useSmoothNavigate()

  const handleSceneLink = (to: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!sceneTransition || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return
    }
    e.preventDefault()
    sceneTransition.smoothNavigate(to)
  }

  return (
    <div className="relative overflow-hidden min-h-dvh flex items-center justify-center bg-background text-foreground px-6 py-16 pb-[max(4rem,env(safe-area-inset-bottom))]">
      {/* Single theme-token WebGL2 DotGrid canvas (static logo eliminates second context) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <DotGrid
          baseColor="var(--foreground-subtle)"
          activeColor="var(--accent)"
          dotSize={3.5}
          gap={24}
          proximity={150}
          glow={0.45}
          fade={0.45}
          opacity={0.42}
        />
      </div>

      <main className="relative z-10 w-full max-w-md text-center space-y-6">
        <div className="flex justify-center">
          <VyoraStaticLogo variant="primary" size="md" />
        </div>

        <div className="space-y-3">
          <div
            aria-hidden="true"
            className="font-display text-[clamp(4.5rem,13vw,7.5rem)] font-semibold leading-none tracking-tighter text-foreground select-none"
          >
            404
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-foreground">
            Page Not Found
            <DisplayPeriod className="text-accent" />
          </h1>
          <p className="text-sm leading-relaxed text-foreground-muted text-pretty">
            The route you requested doesn&apos;t exist or has moved outside the Vyora workspace.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Button
            asChild
            size="sm"
            className="h-11 rounded-full bg-foreground text-background hover-fine:hover:bg-accent hover-fine:hover:text-accent-foreground px-6 gap-2 text-xs font-medium transition-colors"
          >
            <Link
              to="/app"
              onClick={handleSceneLink('/app')}
              onPointerEnter={() => {
                prefetchRoute('appLayout')
                prefetchRoute('overview')
              }}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-11 rounded-full px-6 gap-2 text-xs font-medium"
          >
            <Link
              to="/"
              onClick={handleSceneLink('/')}
              onPointerEnter={() => {
                prefetchRoute('landing')
              }}
            >
              <span>Home</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </main>
    </div>
  )
}

export default NotFoundPage
