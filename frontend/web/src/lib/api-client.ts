import { API_BASE_URL } from '@/config/constants'
import { getSupabase } from '@/lib/supabase'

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
  skipAuth?: boolean
}

let refreshTokenPromise: Promise<string | null> | null = null

function isAbortError(error: unknown): boolean {
  return (error instanceof DOMException || error instanceof Error) && error.name === 'AbortError'
}

async function getAccessToken(): Promise<string | null> {
  const supabase = await getSupabase()
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshTokenPromise) {
    refreshTokenPromise = getSupabase()
      .then(async (supabase) => {
        if (!supabase) return null
        const { data, error } = await supabase.auth.refreshSession()
        if (error) return null
        return data.session?.access_token ?? null
      })
      .catch(() => null)
      .finally(() => {
        refreshTokenPromise = null
      })
  }
  return refreshTokenPromise
}

async function performFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (error) {
    if (isAbortError(error)) {
      throw error
    }
    if (error instanceof TypeError) {
      throw new ApiError(
        'Unable to reach the Vyora API service. Please verify the service is online and retry.',
        503,
        'NETWORK_ERROR',
      )
    }
    throw error
  }
}

export async function apiClient<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, skipAuth = false, ...fetchOptions } = options
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`

  const timeoutController = new AbortController()
  let timedOut = false
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true
    timeoutController.abort()
  }, timeoutMs)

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
    const headers = new Headers(fetchOptions.headers)
    if (!headers.has('Content-Type') && !(fetchOptions.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json')
    }

    const hasExplicitAuth = headers.has('Authorization')
    if (!skipAuth && !hasExplicitAuth) {
      const token = await getAccessToken()
      if (token) {
        headers.set('Authorization', `Bearer ${token}`)
      }
    }

    let response = await performFetch(url, {
      ...fetchOptions,
      signal: timeoutController.signal,
      headers,
    })

    if (response.status === 401 && !skipAuth && !hasExplicitAuth) {
      const refreshedToken = await refreshAccessToken()
      if (refreshedToken && `Bearer ${refreshedToken}` !== headers.get('Authorization')) {
        const retryHeaders = new Headers(headers)
        retryHeaders.set('Authorization', `Bearer ${refreshedToken}`)
        response = await performFetch(url, {
          ...fetchOptions,
          signal: timeoutController.signal,
          headers: retryHeaders,
        })
      }
    }

    if (!response.ok) {
      const errorBody = await response.text()
      const parsed = parseErrorMessage(errorBody, response.status, response.statusText)
      throw new ApiError(parsed.message, response.status, parsed.code, parsed.field)
    }

    if (response.status === 204 || response.status === 205) {
      return undefined as T
    }

    const rawText = await response.text()
    if (!rawText.trim()) {
      return undefined as T
    }
    return JSON.parse(rawText) as T
  } catch (error) {
    if (isAbortError(error) && timedOut) {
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
