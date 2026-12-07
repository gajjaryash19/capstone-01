import { useEffect, useRef } from 'react'
import { useTheme } from '@/hooks/useTheme'
import { prefersReducedMotion } from '@/lib/motion/device'

type SurfaceTone = 'cobalt' | 'obsidian' | 'ceramic'

interface Vec3 {
  x: number
  y: number
  z: number
}

interface ValuePillarNode {
  id: number
  tone: SurfaceTone
  anchor: Vec3
  axisDir: Vec3
  length: number
  radius: number
  phase: number
  orbitSpeed: number
}

interface ProjectedCapsule {
  zDepth: number
  x0: number
  y0: number
  x1: number
  y1: number
  r0: number
  r1: number
  lightDot: number
  tone: SurfaceTone
}

const VALUE_ASSEMBLIES: ValuePillarNode[] = (() => {
  const nodes: ValuePillarNode[] = []
  const count = 16
  for (let i = 0; i < count; i++) {
    const progress = i / (count - 1)
    const angle = progress * Math.PI * 2.1 - 0.55
    const tier: SurfaceTone = i % 3 === 0 ? 'cobalt' : i % 3 === 1 ? 'ceramic' : 'obsidian'

    // Ascending logarithmic customer value arc in 3D space
    const x = (progress - 0.5) * 3.1
    const y = 0.52 - Math.pow(progress, 1.35) * 1.15 + Math.sin(angle * 2) * 0.14
    const z = Math.sin(angle) * 0.92

    const tiltX = Math.cos(angle * 0.8) * 0.52
    const tiltY = -0.82 - (i % 4) * 0.1
    const tiltZ = Math.sin(angle * 0.9) * 0.45
    const mag = Math.hypot(tiltX, tiltY, tiltZ) || 1

    nodes.push({
      id: i,
      tone: tier,
      anchor: { x, y, z },
      axisDir: { x: tiltX / mag, y: tiltY / mag, z: tiltZ / mag },
      length: 0.48 + progress * 0.42 + (i % 3) * 0.08,
      radius: 0.14 + progress * 0.06,
      phase: i * 0.45,
      orbitSpeed: 0.25 + (i % 5) * 0.04,
    })
  }
  return nodes
})()

function rotateVec3(v: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cosX = Math.cos(rx)
  const sinX = Math.sin(rx)
  const y1 = v.y * cosX - v.z * sinX
  const z1 = v.y * sinX + v.z * cosX

  const cosY = Math.cos(ry)
  const sinY = Math.sin(ry)
  const x2 = v.x * cosY + z1 * sinY
  const z2 = -v.x * sinY + z1 * cosY

  const cosZ = Math.cos(rz)
  const sinZ = Math.sin(rz)
  const x3 = x2 * cosZ - y1 * sinZ
  const y3 = x2 * sinZ + y1 * cosZ

  return { x: x3, y: y3, z: z2 }
}

const TONE_PALETTE: Record<
  SurfaceTone,
  { dark: [string, string, string]; light: [string, string, string]; specular: string; cap: string }
> = {
  cobalt: {
    dark: ['#07124a', '#2448ff', '#a4b7ff'],
    light: ['#0b1e7a', '#284eff', '#8ea8ff'],
    specular: 'rgba(218, 228, 255, 0.85)',
    cap: '#050b2b',
  },
  ceramic: {
    dark: ['#3b4150', '#cfd6e4', '#f8fafc'],
    light: ['#6b7280', '#e5e7eb', '#ffffff'],
    specular: 'rgba(255, 255, 255, 0.92)',
    cap: '#1d222c',
  },
  obsidian: {
    dark: ['#030406', '#161923', '#3f475c'],
    light: ['#090b10', '#1f2533', '#525b70'],
    specular: 'rgba(203, 214, 240, 0.48)',
    cap: '#020203',
  },
}

export function HeroSculptureCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { resolvedTheme } = useTheme()
  const isDarkRef = useRef(resolvedTheme === 'dark')

  useEffect(() => {
    isDarkRef.current = resolvedTheme === 'dark'
  }, [resolvedTheme])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: false })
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

      const dark = isDarkRef.current

      // Deep architectural stage backdrop inside Hero stage (sculpted contrast in both themes)
      const bgGrad = ctx.createRadialGradient(
        width * 0.56,
        height * 0.44,
        width * 0.04,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.8,
      )
      if (dark) {
        bgGrad.addColorStop(0, '#12182b')
        bgGrad.addColorStop(0.55, '#090b11')
        bgGrad.addColorStop(1, '#040507')
      } else {
        bgGrad.addColorStop(0, '#eef2ff')
        bgGrad.addColorStop(0.6, '#e5e9f3')
        bgGrad.addColorStop(1, '#dce1ec')
      }
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, width, height)

      const cx = width * 0.5
      const cy = height * 0.54
      const unitScale = Math.min(width, height) * (width < 640 ? 0.34 : 0.4)
      const camYaw = smoothX * 0.34 + Math.sin(elapsed * 0.18) * 0.14
      const camPitch = smoothY * 0.22 - 0.14 + Math.cos(elapsed * 0.14) * 0.06
      const fov = 4.2

      // Draw crisp architectural depth horizon curve underneath monoliths
      ctx.save()
      ctx.beginPath()
      const curveSteps = 32
      for (let i = 0; i <= curveSteps; i++) {
        const u = i / curveSteps
        const rawPt = {
          x: (u - 0.5) * 3.25,
          y: 0.62 - Math.pow(u, 1.35) * 1.12,
          z: Math.sin(u * Math.PI * 2.1 - 0.55) * 0.92,
        }
        const rot = rotateVec3(rawPt, camPitch, camYaw, 0)
        const persp = fov / (fov - rot.z)
        const sx = cx + rot.x * unitScale * persp
        const sy = cy + rot.y * unitScale * persp
        if (i === 0) ctx.moveTo(sx, sy)
        else ctx.lineTo(sx, sy)
      }
      ctx.strokeStyle = dark ? 'rgba(164, 183, 255, 0.28)' : 'rgba(43, 74, 219, 0.26)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.restore()

      // Project sculpted 3D value monolith capsules
      const projected: ProjectedCapsule[] = []
      const lightDir = { x: 0.48, y: -0.72, z: 0.5 }

      for (const node of VALUE_ASSEMBLIES) {
        const floatY = reducedMotion ? 0 : Math.sin(elapsed * node.orbitSpeed + node.phase) * 0.045
        const baseLocal = {
          x: node.anchor.x,
          y: node.anchor.y + floatY,
          z: node.anchor.z,
        }
        const tipLocal = {
          x: baseLocal.x + node.axisDir.x * node.length,
          y: baseLocal.y + node.axisDir.y * node.length,
          z: baseLocal.z + node.axisDir.z * node.length,
        }

        const p0 = rotateVec3(baseLocal, camPitch, camYaw, 0)
        const p1 = rotateVec3(tipLocal, camPitch, camYaw, 0)
        const nDir = rotateVec3(node.axisDir, camPitch, camYaw, 0)

        const persp0 = fov / Math.max(1.2, fov - p0.z)
        const persp1 = fov / Math.max(1.2, fov - p1.z)

        const lightDot = Math.max(
          -1,
          Math.min(1, nDir.x * lightDir.x + nDir.y * lightDir.y + nDir.z * lightDir.z),
        )

        projected.push({
          zDepth: (p0.z + p1.z) * 0.5,
          x0: cx + p0.x * unitScale * persp0,
          y0: cy + p0.y * unitScale * persp0,
          x1: cx + p1.x * unitScale * persp1,
          y1: cy + p1.y * unitScale * persp1,
          r0: node.radius * unitScale * persp0,
          r1: node.radius * unitScale * persp1,
          lightDot,
          tone: node.tone,
        })
      }

      projected.sort((a, b) => a.zDepth - b.zDepth)

      // Render cylindrical shaded 3D forms back-to-front
      for (const c of projected) {
        const dx = c.x1 - c.x0
        const dy = c.y1 - c.y0
        const segLen = Math.hypot(dx, dy) || 1
        const nx = -dy / segLen
        const ny = dx / segLen

        const colors = dark ? TONE_PALETTE[c.tone].dark : TONE_PALETTE[c.tone].light
        const grad = ctx.createLinearGradient(
          c.x0 - nx * c.r0,
          c.y0 - ny * c.r0,
          c.x0 + nx * c.r0,
          c.y0 + ny * c.r0,
        )
        grad.addColorStop(0, colors[0])
        grad.addColorStop(0.55, colors[1])
        grad.addColorStop(1, colors[2])

        // Volumetric tapered cylinder body
        ctx.beginPath()
        ctx.moveTo(c.x0 - nx * c.r0, c.y0 - ny * c.r0)
        ctx.lineTo(c.x1 - nx * c.r1, c.y1 - ny * c.r1)
        ctx.arc(c.x1, c.y1, c.r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false)
        ctx.lineTo(c.x0 + nx * c.r0, c.y0 + ny * c.r0)
        ctx.arc(c.x0, c.y0, c.r0, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false)
        ctx.closePath()
        ctx.fillStyle = grad
        ctx.fill()

        // Specular rim hairline along lit upper shoulder
        const rimAlpha = Math.max(0.14, 0.32 + c.lightDot * 0.25)
        ctx.beginPath()
        ctx.moveTo(c.x0 + nx * c.r0 * 0.72, c.y0 + ny * c.r0 * 0.72)
        ctx.lineTo(c.x1 + nx * c.r1 * 0.72, c.y1 + ny * c.r1 * 0.72)
        ctx.strokeStyle = TONE_PALETTE[c.tone].specular
        ctx.globalAlpha = rimAlpha
        ctx.lineWidth = Math.max(1.2, c.r1 * 0.16)
        ctx.lineCap = 'round'
        ctx.stroke()
        ctx.globalAlpha = 1

        // Subtle recessed tip aperture detail (studio industrial finish)
        ctx.beginPath()
        ctx.arc(c.x1, c.y1, c.r1 * 0.34, 0, Math.PI * 2)
        ctx.fillStyle = TONE_PALETTE[c.tone].cap
        ctx.fill()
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
