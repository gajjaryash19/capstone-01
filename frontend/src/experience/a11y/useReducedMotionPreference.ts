import { useContext } from 'react'
import { ReducedMotionContext, type ReducedMotionContextValue } from './ReducedMotionContext'

export function useReducedMotionPreference(): ReducedMotionContextValue {
  const context = useContext(ReducedMotionContext)
  if (!context) {
    throw new Error('useReducedMotionPreference must be used within a ReducedMotionProvider')
  }
  return context
}

export default useReducedMotionPreference
