import { isTouchOrMobileDevice, prefersReducedMotion } from '@/lib/motion/device'

export type QualityTier = 'A' | 'B' | 'C'

export interface QualityPreset {
  tier: QualityTier
  particleCount: number
  dprCap: number
  enableGrain: boolean
  enableBloom: boolean
  enablePointerRepel: boolean
}

export interface QualityDetectionResult {
  hardwareTier: QualityTier
  effectiveTier: QualityTier
  webglSupported: boolean
  rendererName: string | null
  reason: string
}

export const QUALITY_PRESETS: Record<QualityTier, QualityPreset> = {
  A: {
    tier: 'A',
    particleCount: 5875,
    dprCap: 2.0,
    enableGrain: true,
    enableBloom: true,
    enablePointerRepel: true,
  },
  B: {
    tier: 'B',
    particleCount: 2500,
    dprCap: 1.5,
    enableGrain: false,
    enableBloom: false,
    enablePointerRepel: true,
  },
  C: {
    tier: 'C',
    particleCount: 0,
    dprCap: 1.0,
    enableGrain: false,
    enableBloom: false,
    enablePointerRepel: false,
  },
}

const SOFTWARE_RENDERER_PATTERN =
  /swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen/i

export function getQualityPreset(tier: QualityTier): QualityPreset {
  return QUALITY_PRESETS[tier]
}

export function downgradeTier(tier: QualityTier): QualityTier {
  if (tier === 'A') return 'B'
  return 'C'
}

export function detectQualityTier(
  reducedMotionActive: boolean = prefersReducedMotion(),
): QualityDetectionResult {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      hardwareTier: 'C',
      effectiveTier: 'C',
      webglSupported: false,
      rendererName: null,
      reason: 'ssr',
    }
  }

  const nav = navigator as Navigator & {
    deviceMemory?: number
    connection?: { saveData?: boolean }
  }

  if (nav.connection?.saveData) {
    return {
      hardwareTier: 'C',
      effectiveTier: 'C',
      webglSupported: false,
      rendererName: null,
      reason: 'save-data',
    }
  }

  const canvas = document.createElement('canvas')
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null
  let isWebGL2 = false

  try {
    gl = canvas.getContext('webgl2', {
      powerPreference: 'high-performance',
      antialias: false,
    }) as WebGL2RenderingContext | null
    if (gl) {
      isWebGL2 = true
    } else {
      gl = (canvas.getContext('webgl', { powerPreference: 'high-performance' }) ||
        canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null
    }

    if (!gl) {
      return {
        hardwareTier: 'C',
        effectiveTier: 'C',
        webglSupported: false,
        rendererName: null,
        reason: 'webgl-unavailable',
      }
    }

    let rendererName: string | null = null
    try {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
      if (debugInfo) {
        const raw = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
        rendererName = typeof raw === 'string' ? raw : null
      }
    } catch {
      rendererName = null
    }

    if (rendererName && SOFTWARE_RENDERER_PATTERN.test(rendererName)) {
      return {
        hardwareTier: 'C',
        effectiveTier: 'C',
        webglSupported: true,
        rendererName,
        reason: 'software-renderer',
      }
    }

    const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4
    const memoryGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8
    const isMobileOrTouch = isTouchOrMobileDevice()

    let hardwareTier: QualityTier = 'A'
    let reason = 'high-capability-desktop'

    if (cores <= 1 || memoryGb <= 2) {
      hardwareTier = 'C'
      reason = 'low-hardware-resources'
    } else if (isMobileOrTouch || !isWebGL2 || cores < 4 || memoryGb <= 4) {
      hardwareTier = 'B'
      reason = isMobileOrTouch ? 'mobile-or-touch-device' : 'mid-tier-gpu'
    }

    return {
      hardwareTier,
      effectiveTier: reducedMotionActive ? 'C' : hardwareTier,
      webglSupported: true,
      rendererName,
      reason: reducedMotionActive ? 'reduced-motion' : reason,
    }
  } finally {
    if (gl) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}

export interface AdaptiveFpsMonitor {
  recordFrame: (nowMs: number) => void
  reset: () => void
}

export function createAdaptiveFpsMonitor(options: {
  onDowngrade: () => void
  sampleWindowMs?: number
  minFps?: number
}): AdaptiveFpsMonitor {
  const sampleWindowMs = options.sampleWindowMs ?? 2200
  const minFps = options.minFps ?? 30
  let windowStartMs: number | null = null
  let frameCount = 0

  return {
    recordFrame(nowMs: number) {
      if (typeof document !== 'undefined' && document.hidden) {
        windowStartMs = null
        frameCount = 0
        return
      }

      if (windowStartMs === null) {
        windowStartMs = nowMs
        frameCount = 1
        return
      }

      frameCount += 1
      const elapsed = nowMs - windowStartMs
      if (elapsed < sampleWindowMs) {
        return
      }

      const fps = (frameCount * 1000) / elapsed
      windowStartMs = nowMs
      frameCount = 0

      if (fps < minFps) {
        options.onDowngrade()
      }
    },
    reset() {
      windowStartMs = null
      frameCount = 0
    },
  }
}
