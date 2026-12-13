import { lazy, Suspense, useEffect, useState } from 'react'
import { useExperienceStore } from '@/experience/store/useExperienceStore'
import { cn } from '@/lib/utils'
import { WebGLErrorBoundary } from './WebGLErrorBoundary'

const ExperienceWebGLStage = lazy(() =>
  import('./ExperienceWebGLStage').then((m) => ({ default: m.ExperienceWebGLStage })),
)

export function ExperienceCanvas() {
  const qualityTier = useExperienceStore((s) => s.qualityTier)
  const webglSupported = useExperienceStore((s) => s.webglSupported)
  const webglContextLost = useExperienceStore((s) => s.webglContextLost)
  const reducedMotion = useExperienceStore((s) => s.reducedMotion)
  const isCanvasReady = useExperienceStore((s) => s.isCanvasReady)
  const activeScene = useExperienceStore((s) => s.activeScene)
  const setWebglContextLost = useExperienceStore((s) => s.setWebglContextLost)

  const [deferredMountReady, setDeferredMountReady] = useState(false)

  const canUseWebGL = qualityTier !== 'C' && webglSupported && !webglContextLost && !reducedMotion

  useEffect(() => {
    if (!canUseWebGL) return

    let cancelled = false
    const schedule =
      typeof window !== 'undefined' && 'requestIdleCallback' in window
        ? (cb: () => void) => window.requestIdleCallback(cb, { timeout: 600 })
        : (cb: () => void) => window.setTimeout(cb, 0)

    const cancelScheduled =
      typeof window !== 'undefined' && 'cancelIdleCallback' in window
        ? (id: number) => window.cancelIdleCallback(id)
        : (id: number) => window.clearTimeout(id)

    const id = schedule(() => {
      if (!cancelled) {
        setDeferredMountReady(true)
      }
    })

    return () => {
      cancelled = true
      cancelScheduled(id)
    }
  }, [canUseWebGL])

  const shouldMountWebGL = canUseWebGL && deferredMountReady

  return (
    <div
      aria-hidden="true"
      data-experience-layer="canvas"
      data-experience-tier={qualityTier}
      data-experience-scene={activeScene}
      data-webgl-ready={isCanvasReady ? 'true' : 'false'}
      data-webgl-context-lost={webglContextLost ? 'true' : 'false'}
      className={cn(
        'fixed inset-0 z-0 overflow-hidden transition-opacity duration-300',
        activeScene === 'galaxy' && canUseWebGL ? 'pointer-events-auto' : 'pointer-events-none',
      )}
    >
      {shouldMountWebGL ? (
        <WebGLErrorBoundary onErrorFallback={() => setWebglContextLost(true)}>
          <Suspense fallback={null}>
            <ExperienceWebGLStage />
          </Suspense>
        </WebGLErrorBoundary>
      ) : (
        <div data-tier-c-fallback="" className="h-full w-full opacity-0" />
      )}
    </div>
  )
}

export default ExperienceCanvas
