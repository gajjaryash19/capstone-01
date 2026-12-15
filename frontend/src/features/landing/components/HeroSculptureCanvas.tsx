import { useEffect, useRef } from 'react'
import { useTheme } from '@/hooks/useTheme'
import { prefersReducedMotion } from '@/lib/motion/device'

type PlaneMaterial = 'obsidian' | 'cobalt' | 'ceramic'

interface Vec3 {
  x: number
  y: number
  z: number
}

interface CohortBlade {
  id: number
  u: number
  pos: Vec3
  width: number
  height: number
  tiltZ: number
  material: PlaneMaterial
  phase: number
  pulseSpeed: number
}

const COHORT_BLADES: CohortBlade[] = Array.from({ length: 24 }, (_, i) => {
  const u = i / 23
  const arcX = (u - 0.5) * 3.8
  // Ascending lifetime value arc passing through Cutoff (u ~ 0.45) cleanly
  const arcY = 0.68 - Math.pow(u, 1.45) * 1.42 + Math.sin(u * Math.PI * 1.8) * 0.1
  const arcZ = Math.cos(u * Math.PI * 1.6 - 0.4) * 0.78

  const material: PlaneMaterial = i % 4 === 0 ? 'cobalt' : i % 4 === 2 ? 'ceramic' : 'obsidian'

  return {
    id: i,
    u,
    pos: { x: arcX, y: arcY, z: arcZ },
    width: 0.13 + u * 0.08,
    height: 0.42 + Math.pow(u, 1.25) * 0.78,
    tiltZ: -0.22 + u * 0.12,
    material,
    phase: i * 0.37,
    pulseSpeed: 0.55 + (i % 5) * 0.08,
  }
})

function project3D(p: Vec3, pitch: number, yaw: number, cx: number, cy: number, scale: number) {
  const cosX = Math.cos(pitch)
  const sinX = Math.sin(pitch)
  const y1 = p.y * cosX - p.z * sinX
  const z1 = p.y * sinX + p.z * cosX

  const cosY = Math.cos(yaw)
  const sinY = Math.sin(yaw)
  const x2 = p.x * cosY + z1 * sinY
  const z2 = -p.x * sinY + z1 * cosY

  const fov = 4.6
  const persp = fov / Math.max(1.3, fov - z2)

  return {
    sx: cx + x2 * scale * persp,
    sy: cy + y1 * scale * persp,
    z: z2,
    persp,
  }
}

export interface HeroSculptureCanvasProps {
  align?: 'right' | 'center'
  forceDark?: boolean
}

export function HeroSculptureCanvas({
  align = 'right',
  forceDark = false,
}: HeroSculptureCanvasProps = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()
  const isDarkRef = useRef(forceDark || resolvedTheme === 'dark')
  const alignRef = useRef(align)

  useEffect(() => {
    isDarkRef.current = forceDark || resolvedTheme === 'dark'
  }, [forceDark, resolvedTheme])

  useEffect(() => {
    alignRef.current = align
  }, [align])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const reducedMotion = prefersReducedMotion()
    let width = 0
    let height = 0
    let dpr = 1
    let rafId = 0
    let isVisible = true
    let pointerX = 0
    let pointerY = 0
    let smoothX = 0
    let smoothY = 0

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }

    const renderFrame = (elapsed: number) => {
      if (!width || !height) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const dark = isDarkRef.current
      const isNarrow = width < 768
      const cx =
        alignRef.current === 'center' ? width * 0.5 : isNarrow ? width * 0.54 : width * 0.66
      const cy =
        alignRef.current === 'center' ? height * 0.36 : isNarrow ? height * 0.62 : height * 0.54
      const scale = Math.min(width, height) * (isNarrow ? 0.36 : 0.42)

      const yaw = smoothX * 0.28 + Math.sin(elapsed * 0.16) * 0.12 - 0.18
      const pitch = smoothY * 0.18 - 0.18 + Math.cos(elapsed * 0.14) * 0.05

      // Ambient atmospheric radiance anchoring focal depth smoothly without edge boxes
      const rad = scale * 2.15
      const focusGlow = ctx.createRadialGradient(
        cx + scale * 0.2,
        cy - scale * 0.15,
        rad * 0.04,
        cx,
        cy,
        rad,
      )
      if (dark) {
        focusGlow.addColorStop(0, 'rgba(59, 98, 255, 0.18)')
        focusGlow.addColorStop(0.45, 'rgba(99, 102, 241, 0.07)')
        focusGlow.addColorStop(1, 'rgba(8, 9, 11, 0)')
      } else {
        focusGlow.addColorStop(0, 'rgba(52, 81, 209, 0.12)')
        focusGlow.addColorStop(0.48, 'rgba(99, 102, 241, 0.05)')
        focusGlow.addColorStop(1, 'rgba(246, 247, 249, 0)')
      }
      ctx.fillStyle = focusGlow
      ctx.fillRect(0, 0, width, height)

      // Architectural Perspective Orbital Horizon Rings
      for (let ring = 0; ring < 3; ring++) {
        ctx.beginPath()
        const rx = scale * (0.95 + ring * 0.55)
        const ry = rx * 0.26
        const rot = -0.16 + ring * 0.05 + smoothY * 0.03
        ctx.ellipse(cx, cy + scale * 0.22, rx, ry, rot, 0, Math.PI * 2)
        ctx.strokeStyle = dark
          ? `rgba(164, 183, 255, ${0.09 - ring * 0.02})`
          : `rgba(52, 81, 209, ${0.11 - ring * 0.025})`
        ctx.lineWidth = 1
        ctx.stroke()
      }

      // Draw 3 luminous parallel value ribbons connecting past horizon -> Cutoff -> +90d trajectory
      for (let strand = 0; strand < 3; strand++) {
        ctx.beginPath()
        const steps = 42
        const yOff = (strand - 1) * 0.11
        const zOff = (strand - 1) * 0.2
        for (let s = 0; s <= steps; s++) {
          const u = s / steps
          const pt3 = {
            x: (u - 0.5) * 4.0,
            y:
              0.72 -
              Math.pow(u, 1.45) * 1.48 +
              Math.sin(u * Math.PI * 1.8) * 0.1 +
              yOff * (1 + u * 0.5),
            z: Math.cos(u * Math.PI * 1.6 - 0.4) * 0.78 + zOff,
          }
          const pr = project3D(pt3, pitch, yaw, cx, cy, scale)
          if (s === 0) ctx.moveTo(pr.sx, pr.sy)
          else ctx.lineTo(pr.sx, pr.sy)
        }
        ctx.strokeStyle =
          strand === 0
            ? dark
              ? 'rgba(164, 183, 255, 0.5)'
              : 'rgba(52, 81, 209, 0.48)'
            : dark
              ? 'rgba(148, 163, 184, 0.18)'
              : 'rgba(71, 85, 105, 0.18)'
        ctx.lineWidth = strand === 0 ? 1.5 : 1
        ctx.stroke()
      }

      // Vertical Cutoff Plane Meridian (u = 0.46)
      const cutoffTop = project3D({ x: -0.15, y: -0.78, z: 0.2 }, pitch, yaw, cx, cy, scale)
      const cutoffBot = project3D({ x: -0.15, y: 0.92, z: 0.2 }, pitch, yaw, cx, cy, scale)
      const meridianGrad = ctx.createLinearGradient(
        cutoffTop.sx,
        cutoffTop.sy,
        cutoffBot.sx,
        cutoffBot.sy,
      )
      meridianGrad.addColorStop(0, 'rgba(164, 183, 255, 0)')
      meridianGrad.addColorStop(0.5, dark ? 'rgba(164, 183, 255, 0.36)' : 'rgba(52, 81, 209, 0.34)')
      meridianGrad.addColorStop(1, 'rgba(164, 183, 255, 0)')
      ctx.beginPath()
      ctx.setLineDash([4, 6])
      ctx.moveTo(cutoffTop.sx, cutoffTop.sy)
      ctx.lineTo(cutoffBot.sx, cutoffBot.sy)
      ctx.strokeStyle = meridianGrad
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.setLineDash([])

      // Project & depth-sort sculptural value monolith blades
      const projectedBlades = COHORT_BLADES.map((blade) => {
        const floatDelta = reducedMotion
          ? 0
          : Math.sin(elapsed * blade.pulseSpeed + blade.phase) * 0.045
        const centerProj = project3D(
          { x: blade.pos.x, y: blade.pos.y + floatDelta, z: blade.pos.z },
          pitch,
          yaw,
          cx,
          cy,
          scale,
        )
        const baseProj = project3D(
          { x: blade.pos.x, y: blade.pos.y + floatDelta + blade.height * 0.5, z: blade.pos.z },
          pitch,
          yaw,
          cx,
          cy,
          scale,
        )
        const topProj = project3D(
          {
            x: blade.pos.x + Math.sin(blade.tiltZ) * blade.height * 0.15,
            y: blade.pos.y + floatDelta - blade.height * 0.5,
            z: blade.pos.z,
          },
          pitch,
          yaw,
          cx,
          cy,
          scale,
        )

        return {
          blade,
          z: centerProj.z,
          persp: centerProj.persp,
          x0: baseProj.sx,
          y0: baseProj.sy,
          x1: topProj.sx,
          y1: topProj.sy,
          halfW: blade.width * scale * centerProj.persp * 0.5,
        }
      }).sort((a, b) => a.z - b.z)

      for (const item of projectedBlades) {
        const { blade, x0, y0, x1, y1, halfW } = item
        const dx = x1 - x0
        const dy = y1 - y0
        const len = Math.hypot(dx, dy) || 1
        const nx = -dy / len
        const ny = dx / len

        const bodyGrad = ctx.createLinearGradient(
          x0 - nx * halfW,
          y0 - ny * halfW,
          x0 + nx * halfW,
          y0 + ny * halfW,
        )

        if (blade.material === 'cobalt') {
          if (dark) {
            bodyGrad.addColorStop(0, '#0a164d')
            bodyGrad.addColorStop(0.55, '#2b52ff')
            bodyGrad.addColorStop(1, '#a4b7ff')
          } else {
            bodyGrad.addColorStop(0, '#162d85')
            bodyGrad.addColorStop(0.55, '#3451d1')
            bodyGrad.addColorStop(1, '#7c94f7')
          }
        } else if (blade.material === 'ceramic') {
          if (dark) {
            bodyGrad.addColorStop(0, '#2a303d')
            bodyGrad.addColorStop(0.55, '#b6bfd1')
            bodyGrad.addColorStop(1, '#f4f6fa')
          } else {
            bodyGrad.addColorStop(0, '#94a3b8')
            bodyGrad.addColorStop(0.55, '#e2e8f0')
            bodyGrad.addColorStop(1, '#ffffff')
          }
        } else {
          if (dark) {
            bodyGrad.addColorStop(0, '#040507')
            bodyGrad.addColorStop(0.55, '#141821')
            bodyGrad.addColorStop(1, '#31394a')
          } else {
            bodyGrad.addColorStop(0, '#0f172a')
            bodyGrad.addColorStop(0.55, '#1e293b')
            bodyGrad.addColorStop(1, '#475569')
          }
        }

        const rTop = halfW * 0.92
        const rBot = halfW

        ctx.beginPath()
        ctx.moveTo(x0 - nx * rBot, y0 - ny * rBot)
        ctx.lineTo(x1 - nx * rTop, y1 - ny * rTop)
        ctx.arc(x1, y1, rTop, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false)
        ctx.lineTo(x0 + nx * rBot, y0 + ny * rBot)
        ctx.arc(x0, y0, rBot, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false)
        ctx.closePath()
        ctx.fillStyle = bodyGrad
        ctx.fill()

        // Crisp upper shoulder specular edge
        ctx.beginPath()
        ctx.moveTo(x0 + nx * rBot * 0.72, y0 + ny * rBot * 0.72)
        ctx.lineTo(x1 + nx * rTop * 0.72, y1 + ny * rTop * 0.72)
        ctx.strokeStyle =
          blade.material === 'cobalt'
            ? 'rgba(218, 228, 255, 0.75)'
            : blade.material === 'ceramic'
              ? 'rgba(255, 255, 255, 0.85)'
              : 'rgba(186, 198, 224, 0.32)'
        ctx.lineWidth = Math.max(1, rTop * 0.14)
        ctx.lineCap = 'round'
        ctx.stroke()

        // High-precision architectural node eye on upper tier blades
        if (blade.u > 0.45 && blade.id % 2 === 0) {
          ctx.beginPath()
          ctx.arc(x1, y1, rTop * 0.34, 0, Math.PI * 2)
          ctx.fillStyle =
            blade.material === 'ceramic'
              ? dark
                ? '#0d1017'
                : '#1e293b'
              : dark
                ? '#04060c'
                : '#0f172a'
          ctx.fill()
        }
      }
    }

    updateSize()
    if (reducedMotion) renderFrame(0.8)

    const startTime = performance.now()
    const tick = (now: number) => {
      if (isVisible && !reducedMotion) {
        smoothX += (pointerX - smoothX) * 0.055
        smoothY += (pointerY - smoothY) * 0.055
        renderFrame((now - startTime) * 0.001)
      }
      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick)
      }
    }

    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick)
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    }

    const onPointerLeave = () => {
      pointerX = 0
      pointerY = 0
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = Boolean(entry?.isIntersecting)
        if (isVisible && reducedMotion) renderFrame(0.8)
      },
      { threshold: 0.01 },
    )
    observer.observe(canvas)

    const resizeObserver = new ResizeObserver(() => {
      updateSize()
      if (reducedMotion) renderFrame(0.8)
    })
    resizeObserver.observe(canvas)

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave, { passive: true })

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      observer.disconnect()
      resizeObserver.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [resolvedTheme])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full block pointer-events-none select-none"
    />
  )
}
