import { Component, type ErrorInfo, type ReactNode } from 'react'

interface WebGLErrorBoundaryProps {
  children: ReactNode
  onErrorFallback?: () => void
}

interface WebGLErrorBoundaryState {
  hasError: boolean
}

export class WebGLErrorBoundary extends Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  public override state: WebGLErrorBoundaryState = {
    hasError: false,
  }

  public static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true }
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('WebGL stage fell back to Tier C:', error, errorInfo)
    this.props.onErrorFallback?.()
  }

  public override render() {
    if (this.state.hasError) {
      return null
    }
    return this.props.children
  }
}

export default WebGLErrorBoundary
