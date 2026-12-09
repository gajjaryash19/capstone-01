import { API_BASE_URL } from '@/config/constants'

const DEFAULT_TIMEOUT_MS = 15_000

export class ApiError extends Error {
  status: number
  code?: string
  field?: string | null

  constructor(message: string, status: number, code?: string, field?: string | null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.field = field
  }
}

interface FastApiErrorPayload {
  error?: {
    code?: string
    message?: string
    field?: string | null
  }
  detail?: string
  message?: string
  status?: string
  database?: string
}

function parseErrorMessage(
  rawBody: string,
  status: number,
  statusText: string,
): { message: string; code?: string; field?: string | null } {
  const fallback = `API request failed (${status}${statusText ? ` ${statusText}` : ''}).`
  if (!rawBody) return { message: fallback }

  try {
    const parsed = JSON.parse(rawBody) as FastApiErrorPayload
    if (parsed?.error?.message) {
      return {
        message: parsed.error.message,
        code: parsed.error.code,
        field: parsed.error.field ?? null,
      }
    }
    if (typeof parsed?.detail === 'string' && parsed.detail.trim()) {
      return { message: parsed.detail.trim() }
    }
    if (typeof parsed?.message === 'string' && parsed.message.trim()) {
      return { message: parsed.message.trim() }
    }
    if (parsed?.status === 'degraded') {
      return {
        message:
          parsed.database === 'disconnected'
            ? 'Backend database connection is currently unavailable.'
            : 'Backend service reported a degraded status.',
        code: 'SERVICE_DEGRADED',
      }
    }
  } catch {
    // Response is plain text or HTML
  }

  return { message: rawBody.length > 240 ? `${rawBody.slice(0, 240)}…` : rawBody }
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number
}

export async function apiClient<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, ...fetchOptions } = options
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`

  const timeoutController = new AbortController()
  const timeoutId = globalThis.setTimeout(() => timeoutController.abort(), timeoutMs)

  const callerSignal = fetchOptions.signal
  const onCallerAbort = () => timeoutController.abort()
  if (callerSignal) {
    if (callerSignal.aborted) {
      timeoutController.abort()
    } else {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true })
    }
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: timeoutController.signal,
      headers: {
        'Content-Type': 'application/json',
        ...fetchOptions.headers,
      },
    })

    if (!response.ok) {
      const errorBody = await response.text()
      const parsed = parseErrorMessage(errorBody, response.status, response.statusText)
      throw new ApiError(parsed.message, response.status, parsed.code, parsed.field)
    }

    return (await response.json()) as T
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('Request timed out while waiting for the backend API.', 408, 'TIMEOUT')
    }
    throw error
  } finally {
    globalThis.clearTimeout(timeoutId)
    if (callerSignal) {
      callerSignal.removeEventListener('abort', onCallerAbort)
    }
  }
}
