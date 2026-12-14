import { create } from 'zustand'
import {
  detectQualityTier,
  downgradeTier,
  type QualityTier,
} from '@/experience/quality/QualityDetector'
import {
  getSystemReducedMotion,
  readStoredReducedMotionPreference,
  REDUCED_MOTION_STORAGE_KEY,
  resolveReducedMotion,
  type ReducedMotionPreference,
} from '@/experience/a11y/reducedMotionUtils'

export type ActiveScene = 'landing' | 'auth' | 'ambient' | 'galaxy' | '404'
export type TransitionPhase = 'idle' | 'exiting' | 'swapping' | 'entering'

export interface ExperienceState {
  hardwareTier: QualityTier
  qualityTier: QualityTier
  webglSupported: boolean
  webglContextLost: boolean
  isCanvasReady: boolean
  rendererName: string | null
  rendererReason: string
  reducedMotionPreference: ReducedMotionPreference
  systemReducedMotion: boolean
  reducedMotion: boolean
  activeScene: ActiveScene
  transitionPhase: TransitionPhase
  scrollProgress: number
  pointerX: number
  pointerY: number

  initializeQuality: () => void
  downgradeQualityTier: () => void
  setWebglContextLost: (lost: boolean) => void
  setCanvasReady: (ready: boolean) => void
  setReducedMotionPreference: (preference: ReducedMotionPreference) => void
  setSystemReducedMotion: (systemPrefers: boolean) => void
  setActiveScene: (scene: ActiveScene) => void
  setTransitionPhase: (phase: TransitionPhase) => void
  setScrollProgress: (progress: number) => void
  setPointer: (x: number, y: number) => void
}

const initialPreference = readStoredReducedMotionPreference()
const initialSystemReduced = getSystemReducedMotion()
const initialReducedMotion = resolveReducedMotion(initialPreference, initialSystemReduced)
const initialDetection = detectQualityTier(initialReducedMotion)

export const useExperienceStore = create<ExperienceState>((set, get) => ({
  hardwareTier: initialDetection.hardwareTier,
  qualityTier: initialDetection.effectiveTier,
  webglSupported: initialDetection.webglSupported,
  webglContextLost: false,
  isCanvasReady: false,
  rendererName: initialDetection.rendererName,
  rendererReason: initialDetection.reason,
  reducedMotionPreference: initialPreference,
  systemReducedMotion: initialSystemReduced,
  reducedMotion: initialReducedMotion,
  activeScene: 'landing',
  transitionPhase: 'idle',
  scrollProgress: 0,
  pointerX: 0,
  pointerY: 0,

  initializeQuality: () => {
    const detection = detectQualityTier(get().reducedMotion)
    set({
      hardwareTier: detection.hardwareTier,
      qualityTier: get().webglContextLost ? 'C' : detection.effectiveTier,
      webglSupported: detection.webglSupported,
      rendererName: detection.rendererName,
      rendererReason: detection.reason,
    })
  },

  downgradeQualityTier: () => {
    const current = get().qualityTier
    if (current === 'C') return
    set({
      qualityTier: downgradeTier(current),
      rendererReason: 'adaptive-fps-downgrade',
    })
  },

  setWebglContextLost: (lost) => {
    const state = get()
    set({
      webglContextLost: lost,
      isCanvasReady: lost ? false : state.isCanvasReady,
      qualityTier: lost ? 'C' : state.reducedMotion ? 'C' : state.hardwareTier,
      rendererReason: lost ? 'webgl-context-lost' : 'webgl-context-restored',
    })
  },

  setCanvasReady: (ready) => set({ isCanvasReady: ready }),

  setReducedMotionPreference: (preference) => {
    try {
      localStorage.setItem(REDUCED_MOTION_STORAGE_KEY, preference)
    } catch {
      // Ignore storage failures
    }
    const systemPrefers = get().systemReducedMotion
    const reduced = resolveReducedMotion(preference, systemPrefers)
    const state = get()
    set({
      reducedMotionPreference: preference,
      reducedMotion: reduced,
      qualityTier: reduced || state.webglContextLost ? 'C' : state.hardwareTier,
    })
  },

  setSystemReducedMotion: (systemPrefers) => {
    const state = get()
    const reduced = resolveReducedMotion(state.reducedMotionPreference, systemPrefers)
    set({
      systemReducedMotion: systemPrefers,
      reducedMotion: reduced,
      qualityTier: reduced || state.webglContextLost ? 'C' : state.hardwareTier,
    })
  },

  setActiveScene: (activeScene) => set({ activeScene }),
  setTransitionPhase: (transitionPhase) => set({ transitionPhase }),
  setScrollProgress: (scrollProgress) => set({ scrollProgress }),
  setPointer: (pointerX, pointerY) => set({ pointerX, pointerY }),
}))
