import { createContext } from 'react'
import type { ReducedMotionPreference } from './reducedMotionUtils'

export interface ReducedMotionContextValue {
  preference: ReducedMotionPreference
  reducedMotion: boolean
  systemReducedMotion: boolean
  setPreference: (preference: ReducedMotionPreference) => void
  toggleReducedMotion: () => void
}

export const ReducedMotionContext = createContext<ReducedMotionContextValue | undefined>(undefined)
