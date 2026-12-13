import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { createAdaptiveFpsMonitor, getQualityPreset } from '@/experience/quality/QualityDetector'
import { useExperienceStore } from '@/experience/store/useExperienceStore'

function StageLifecycleController() {
  const { gl, scene, camera, invalidate } = useThree()
  const setCanvasReady = useExperienceStore((s) => s.setCanvasReady)
  const setWebglContextLost = useExperienceStore((s) => s.setWebglContextLost)
  const downgradeQualityTier = useExperienceStore((s) => s.downgradeQualityTier)
  const activeScene = useExperienceStore((s) => s.activeScene)

  const fpsMonitorRef = useRef(
    createAdaptiveFpsMonitor({
      onDowngrade: () => downgradeQualityTier(),
    }),
  )

  useEffect(() => {
    const domElement = gl.domElement

    const handleContextLost = (event: Event) => {
      event.preventDefault()
      setWebglContextLost(true)
    }

    const handleContextRestored = () => {
      setWebglContextLost(false)
      invalidate()
    }

    domElement.addEventListener('webglcontextlost', handleContextLost)
    domElement.addEventListener('webglcontextrestored', handleContextRestored)

    gl.setClearColor(0x000000, 0)
    gl.compile(scene, camera)
    setCanvasReady(true)
    invalidate()

    return () => {
      domElement.removeEventListener('webglcontextlost', handleContextLost)
      domElement.removeEventListener('webglcontextrestored', handleContextRestored)
      setCanvasReady(false)
    }
  }, [gl, scene, camera, invalidate, setCanvasReady, setWebglContextLost])

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        fpsMonitorRef.current.reset()
      } else {
        invalidate()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [invalidate])

  useEffect(() => {
    invalidate()
  }, [activeScene, invalidate])

  useFrame(() => {
    fpsMonitorRef.current.recordFrame(performance.now())
  })

  return null
}

export function ExperienceWebGLStage() {
  const qualityTier = useExperienceStore((s) => s.qualityTier)
  const preset = getQualityPreset(qualityTier)

  return (
    <Canvas
      className="h-full w-full"
      dpr={[1, preset.dprCap]}
      frameloop="demand"
      camera={{ position: [0, 0.2, 5.2], fov: 42, near: 0.1, far: 100 }}
      gl={{
        antialias: qualityTier === 'A',
        alpha: true,
        powerPreference: 'high-performance',
        stencil: false,
      }}
    >
      <StageLifecycleController />
    </Canvas>
  )
}

export default ExperienceWebGLStage
