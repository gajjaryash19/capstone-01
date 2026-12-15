import { useEffect, useRef } from 'react'
import { useTheme } from '@/hooks/useTheme'
import { prefersReducedMotion } from '@/lib/motion/device'

export interface StoryTunnelCanvasProps {
  /** Normalized scroll progress [0, 1] driven by GSAP ScrollTrigger */
  progressRef: React.MutableRefObject<number>
}

interface DataNode {
  rawX: number
  rawY: number
  gridCol: number
  gridRow: number
  tier: 0 | 1 | 2
  size: number
  phase: number
}

interface TunnelThemePalette {
  backdrop: string
  glowInner: (clusterMix: number) => string
  glowMid: (alignMix: number) => string
  glowOuter: string
  gridStroke: (alpha: number) => string
  bandStrokes: readonly [
    (clusterMix: number) => string,
    (clusterMix: number) => string,
    (clusterMix: number) => string,
  ]
  linkStrokes: readonly [
    (clusterMix: number) => string,
    (clusterMix: number) => string,
    (clusterMix: number) => string,
  ]
  auraFill: (clusterMix: number) => string
  scatteredFill: (nodeAlpha: number) => string
  bandColors: readonly [string, string, string]
}

const TUNNEL_PALETTES: Record<'dark' | 'light', TunnelThemePalette> = {
  dark: {
    backdrop: '#06070a',
    glowInner: (clusterMix) => `rgba(59, 98, 255, ${0.06 + clusterMix * 0.14})`,
    glowMid: (alignMix) => `rgba(116, 86, 255, ${0.02 + alignMix * 0.05})`,
    glowOuter: 'rgba(6, 7, 10, 0)',
    gridStroke: (alpha) => `rgba(164, 183, 255, ${alpha})`,
    bandStrokes: [
      (clusterMix) => `rgba(164, 183, 255, ${0.28 * clusterMix})`,
      (clusterMix) => `rgba(203, 213, 225, ${0.18 * clusterMix})`,
      (clusterMix) => `rgba(245, 158, 11, ${0.2 * clusterMix})`,
    ],
    linkStrokes: [
      (clusterMix) => `rgba(164, 183, 255, ${0.22 * clusterMix})`,
      (clusterMix) => `rgba(203, 213, 225, ${0.14 * clusterMix})`,
      (clusterMix) => `rgba(245, 158, 11, ${0.14 * clusterMix})`,
    ],
    auraFill: (clusterMix) => `rgba(164, 183, 255, ${0.16 * clusterMix})`,
    scatteredFill: (nodeAlpha) => `rgba(148, 163, 184, ${nodeAlpha})`,
    bandColors: ['#a4b7ff', '#cbd5e1', '#f59e0b'],
  },
  light: {
    backdrop: '#f1f4f9',
    glowInner: (clusterMix) => `rgba(52, 81, 209, ${0.05 + clusterMix * 0.1})`,
    glowMid: (alignMix) => `rgba(99, 102, 241, ${0.02 + alignMix * 0.045})`,
    glowOuter: 'rgba(241, 244, 249, 0)',
    gridStroke: (alpha) => `rgba(52, 81, 209, ${alpha * 1.35})`,
    bandStrokes: [
      (clusterMix) => `rgba(52, 81, 209, ${0.34 * clusterMix})`,
      (clusterMix) => `rgba(92, 100, 114, ${0.24 * clusterMix})`,
      (clusterMix) => `rgba(217, 119, 6, ${0.28 * clusterMix})`,
    ],
    linkStrokes: [
      (clusterMix) => `rgba(52, 81, 209, ${0.26 * clusterMix})`,
      (clusterMix) => `rgba(92, 100, 114, ${0.2 * clusterMix})`,
      (clusterMix) => `rgba(217, 119, 6, ${0.22 * clusterMix})`,
    ],
    auraFill: (clusterMix) => `rgba(52, 81, 209, ${0.12 * clusterMix})`,
    scatteredFill: (nodeAlpha) => `rgba(100, 116, 139, ${Math.min(0.88, nodeAlpha * 1.15)})`,
    bandColors: ['#3451d1', '#475569', '#d97706'],
  },
}

const DATA_NODES: DataNode[] = Array.from({ length: 84 }, (_, i) => {
  // Deterministic scattered ledger coordinates around full stage
  const angle = i * 2.39996
  const radial = 0.14 + ((i * 37) % 100) / 145
  const rawX = 0.5 + Math.cos(angle) * radial * 0.44
  const rawY = 0.5 + Math.sin(angle * 1.15) * radial * 0.36

  const tier: 0 | 1 | 2 = i < 24 ? 0 : i < 56 ? 1 : 2
  const gridCol = i % 12
  const gridRow = Math.floor(i / 12)

  return {
    rawX,
    rawY,
    gridCol,
    gridRow,
    tier,
    size: tier === 0 ? 3.4 : tier === 1 ? 2.6 : 2.2,
    phase: (i * 0.41) % (Math.PI * 2),
  }
})

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function StoryTunnelCanvas({ progressRef }: StoryTunnelCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()
  const themeRef = useRef<'dark' | 'light'>(resolvedTheme)
  const redrawRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    themeRef.current = resolvedTheme
    redrawRef.current?.()
  }, [resolvedTheme])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    let width = 0
    let height = 0
    let dpr = 1
    let rafId: number | null = null
    let isVisible = true
    const isReduced = prefersReducedMotion()

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      dpr = Math.min(window.devicePixelRatio || 1, rect.width < 768 ? 1.5 : 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }

    let smoothProgress = isReduced ? 0.85 : Math.max(0, Math.min(1, progressRef.current))
    let lastTickNow = performance.now()

    const renderFrame = (elapsedSec: number, pValue = smoothProgress) => {
      if (!width || !height) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const palette = TUNNEL_PALETTES[themeRef.current]
      const p = isReduced ? 0.85 : Math.max(0, Math.min(1, pValue))
      const alignMix = smoothstep(0.16, 0.56, p)
      const clusterMix = smoothstep(0.54, 0.88, p)

      // Theme-aware architectural backdrop
      ctx.fillStyle = palette.backdrop
      ctx.fillRect(0, 0, width, height)

      // Subtle architectural center luminescence growing as clarity forms
      const cx = width * 0.5
      const cy = height * 0.52
      const haloRadius = Math.min(width, height) * 0.65
      const glow = ctx.createRadialGradient(cx, cy, haloRadius * 0.05, cx, cy, haloRadius)
      glow.addColorStop(0, palette.glowInner(clusterMix))
      glow.addColorStop(0.55, palette.glowMid(alignMix))
      glow.addColorStop(1, palette.glowOuter)
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      const isNarrow = width < 768
      const stageLeft = isNarrow ? width * 0.12 : width * 0.44
      const stageRight = isNarrow ? width * 0.88 : width * 0.9
      const stageTop = isNarrow ? height * 0.22 : height * 0.22
      const stageBottom = isNarrow ? height * 0.78 : height * 0.78

      // Subtle alignment grid guides appearing during middle transformation phase
      const gridAlpha = alignMix * (1 - clusterMix * 0.35) * 0.14
      if (gridAlpha > 0.01) {
        ctx.strokeStyle = palette.gridStroke(gridAlpha)
        ctx.lineWidth = 1
        for (let r = 0; r <= 6; r++) {
          const gy = lerp(stageTop, stageBottom, r / 6)
          ctx.beginPath()
          ctx.moveTo(stageLeft, gy)
          ctx.lineTo(stageRight, gy)
          ctx.stroke()
        }
      }

      // Decision band rails forming in final insight phase
      if (clusterMix > 0.03) {
        const bandYPositions = [
          lerp(stageTop, stageBottom, 0.22),
          lerp(stageTop, stageBottom, 0.52),
          lerp(stageTop, stageBottom, 0.82),
        ]
        bandYPositions.forEach((by, bIdx) => {
          ctx.beginPath()
          ctx.moveTo(stageLeft, by)
          ctx.lineTo(stageRight, by)
          ctx.strokeStyle = palette.bandStrokes[bIdx](clusterMix)
          ctx.lineWidth = 1.25
          ctx.stroke()
        })
      }

      // Morph each node smoothly: Raw Scattered -> Structured RFM Grid -> Action Priority Band
      const bandAnchorY = [
        lerp(stageTop, stageBottom, 0.22),
        lerp(stageTop, stageBottom, 0.52),
        lerp(stageTop, stageBottom, 0.82),
      ]
      const tierCounts = [0, 0, 0]

      for (let i = 0; i < DATA_NODES.length; i++) {
        const node = DATA_NODES[i]
        const driftX = isReduced
          ? 0
          : Math.sin(elapsedSec * 0.7 + node.phase) * 0.008 * (1 - alignMix)
        const driftY = isReduced
          ? 0
          : Math.cos(elapsedSec * 0.65 + node.phase) * 0.008 * (1 - alignMix)

        // State 1: Scattered ledger events across viewport
        const x1 = (node.rawX + driftX) * width
        const y1 = (node.rawY + driftY) * height

        // State 2: Structured 12x7 feature verification lattice
        const x2 = lerp(stageLeft, stageRight, node.gridCol / 11)
        const y2 = lerp(stageTop, stageBottom, node.gridRow / 6)

        // State 3: Clean ranked insight rows by expected yield
        const slotIndex = tierCounts[node.tier]++
        const maxInTier = node.tier === 0 ? 23 : node.tier === 1 ? 31 : 27
        const x3 = lerp(stageLeft + 16, stageRight - 16, slotIndex / maxInTier)
        const y3 = bandAnchorY[node.tier] + ((slotIndex % 3) - 1) * 7

        const xMid = lerp(x1, x2, alignMix)
        const yMid = lerp(y1, y2, alignMix)
        const xFinal = lerp(xMid, x3, clusterMix)
        const yFinal = lerp(yMid, y3, clusterMix)

        const nodeAlpha = lerp(0.45, 0.94, alignMix * 0.5 + clusterMix * 0.5)

        // Faint connecting vector lines inside crystallized decision bands
        if (clusterMix > 0.35 && slotIndex > 0) {
          const prevX = lerp(stageLeft + 16, stageRight - 16, (slotIndex - 1) / maxInTier)
          const prevY = bandAnchorY[node.tier] + (((slotIndex - 1) % 3) - 1) * 7
          ctx.beginPath()
          ctx.moveTo(lerp(xMid, prevX, clusterMix), lerp(yMid, prevY, clusterMix))
          ctx.lineTo(xFinal, yFinal)
          ctx.strokeStyle = palette.linkStrokes[node.tier](clusterMix)
          ctx.lineWidth = 1
          ctx.stroke()
        }

        // Glow aura for high-value compounding nodes in final cluster state
        if (node.tier === 0 && clusterMix > 0.2) {
          ctx.beginPath()
          ctx.arc(xFinal, yFinal, node.size * 2.8, 0, Math.PI * 2)
          ctx.fillStyle = palette.auraFill(clusterMix)
          ctx.fill()
        }

        ctx.beginPath()
        ctx.arc(xFinal, yFinal, node.size, 0, Math.PI * 2)
        ctx.fillStyle =
          clusterMix < 0.25 && alignMix < 0.4
            ? palette.scatteredFill(nodeAlpha)
            : palette.bandColors[node.tier]
        ctx.globalAlpha = nodeAlpha
        ctx.fill()
        ctx.globalAlpha = 1
      }
    }

    updateSize()

    if (isReduced) {
      renderFrame(0)
    }

    const startTime = performance.now()
    redrawRef.current = () => {
      smoothProgress = Math.max(0, Math.min(1, progressRef.current))
      renderFrame(isReduced ? 0 : (performance.now() - startTime) * 0.001, smoothProgress)
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTickNow) * 0.001))
      lastTickNow = now

      if (isVisible && !isReduced) {
        const targetP = Math.max(0, Math.min(1, progressRef.current))
        smoothProgress += (targetP - smoothProgress) * Math.min(1, dt * 8.5)
        renderFrame((now - startTime) * 0.001, smoothProgress)
      }
      if (!isReduced) {
        rafId = requestAnimationFrame(tick)
      }
    }

    if (!isReduced) {
      rafId = requestAnimationFrame(tick)
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = Boolean(entry?.isIntersecting)
        if (isVisible && isReduced) renderFrame(0)
      },
      { threshold: 0.01 },
    )
    observer.observe(canvas)

    const resizeObserver = new ResizeObserver(() => {
      updateSize()
      if (isReduced) renderFrame(0)
    })
    resizeObserver.observe(canvas)

    return () => {
      redrawRef.current = null
      if (rafId !== null) cancelAnimationFrame(rafId)
      observer.disconnect()
      resizeObserver.disconnect()
    }
  }, [progressRef])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full block pointer-events-none select-none"
    />
  )
}
