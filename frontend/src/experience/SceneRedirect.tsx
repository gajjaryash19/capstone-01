import { useEffect, useId, useRef } from 'react'
import { Navigate, useNavigate, type To } from 'react-router-dom'
import { useSmoothNavigate, type SceneNavigateOptions } from './SceneTransitionContext'

export interface SceneRedirectProps extends SceneNavigateOptions {
  to: To
  statusText?: string
}

/**
 * Declarative redirect that flows through SceneTransitionCurtain rather than
 * abruptly snapping React Router views mid-render.
 */
export function SceneRedirect({ to, replace = true, state, statusText }: SceneRedirectProps) {
  const sceneTransition = useSmoothNavigate()
  const navigate = useNavigate()
  const firedRef = useRef(false)

  useEffect(() => {
    if (firedRef.current) return
    firedRef.current = true
    if (sceneTransition) {
      sceneTransition.smoothNavigate(to, { replace, state })
    } else {
      navigate(to, { replace, state })
    }
  }, [navigate, replace, sceneTransition, state, to])

  if (!sceneTransition) {
    return <Navigate to={to} replace={replace} state={state} />
  }

  return <SceneCurtainHold message={statusText} />
}

export function SceneCurtainHold({
  message,
  disabled = false,
}: {
  message?: string
  disabled?: boolean
}) {
  const sceneTransition = useSmoothNavigate()
  const holdId = useId()

  useEffect(() => {
    if (disabled || !sceneTransition) return
    sceneTransition.acquireHold(holdId, message)
    return () => {
      sceneTransition.releaseHold(holdId)
    }
  }, [disabled, holdId, message, sceneTransition])

  return null
}
