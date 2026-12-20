import { create } from 'zustand'
import {
  getSystemReducedMotion,
  readStoredReducedMotionPreference,
  REDUCED_MOTION_STORAGE_KEY,
  resolveReducedMotion,
  type ReducedMotionPreference,
} from '@/experience/a11y/reducedMotionUtils'

export type ActiveScene = 'landing' | 'auth' | 'ambient' | 'legal' | '404'

export interface ExperienceState {
  reducedMotionPreference: ReducedMotionPreference
  systemReducedMotion: boolean
  reducedMotion: boolean
  activeScene: ActiveScene

  setReducedMotionPreference: (preference: ReducedMotionPreference) => void
  setSystemReducedMotion: (systemPrefers: boolean) => void
  setActiveScene: (scene: ActiveScene) => void
}

const initialPreference = readStoredReducedMotionPreference()
const initialSystemReduced = getSystemReducedMotion()
const initialReducedMotion = resolveReducedMotion(initialPreference, initialSystemReduced)

export const useExperienceStore = create<ExperienceState>((set, get) => ({
  reducedMotionPreference: initialPreference,
  systemReducedMotion: initialSystemReduced,
  reducedMotion: initialReducedMotion,
  activeScene: 'landing',

  setReducedMotionPreference: (preference) => {
    try {
      localStorage.setItem(REDUCED_MOTION_STORAGE_KEY, preference)
    } catch {
      // Ignore storage failures
    }
    const systemPrefers = get().systemReducedMotion
    const reduced = resolveReducedMotion(preference, systemPrefers)
    set({
      reducedMotionPreference: preference,
      reducedMotion: reduced,
    })
  },

  setSystemReducedMotion: (systemPrefers) => {
    const state = get()
    const reduced = resolveReducedMotion(state.reducedMotionPreference, systemPrefers)
    set({
      systemReducedMotion: systemPrefers,
      reducedMotion: reduced,
    })
  },

  setActiveScene: (activeScene) => set({ activeScene }),
}))
