import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { systemService } from '@/services/system'
import { server } from '@/test/msw/server'
import { ApiError, apiClient } from '../api-client'

const authMock = vi.hoisted(() => ({
  token: 'initial-access-token' as string | null,
  getSession: vi.fn(),
  refreshSession: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  getSupabase: async () => ({
    auth: {
      getSession: authMock.getSession,
      refreshSession: authMock.refreshSession,
    },
  }),
}))

describe('apiClient authentication and error handling', () => {
  beforeEach(() => {
    authMock.token = 'initial-access-token'
    authMock.getSession.mockReset().mockImplementation(async () => ({
      data: {
        session: authMock.token ? { access_token: authMock.token } : null,
      },
    }))
    authMock.refreshSession.mockReset().mockImplementation(async () => {
      authMock.token = 'refreshed-access-token'
      return {
        data: {
          session: { access_token: 'refreshed-access-token' },
        },
        error: null,
      }
    })
  })

  it('attaches Bearer token from Supabase session on protected API calls', async () => {
    let seenAuthHeader: string | null = null
    server.use(
      http.get(`${API_BASE_URL}/api/v1/summary`, ({ request }) => {
        seenAuthHeader = request.headers.get('authorization')
        return HttpResponse.json({ totalCustomers: 4 })
      }),
    )

    const res = await apiClient<{ totalCustomers: number }>('/api/v1/summary')
    expect(res.totalCustomers).toBe(4)
    expect(seenAuthHeader).toBe('Bearer initial-access-token')
  })

  it('skips Authorization header and refresh logic when skipAuth is true', async () => {
    let seenAuthHeader: string | null = 'unexpected'
    server.use(
      http.get(`${API_BASE_URL}/health`, ({ request }) => {
        seenAuthHeader = request.headers.get('authorization')
        return HttpResponse.json({ status: 'ok' })
      }),
    )

    const health = await systemService.getHealth()
    expect(health).toEqual({ status: 'ok' })
    expect(seenAuthHeader).toBeNull()
    expect(authMock.getSession).not.toHaveBeenCalled()
    expect(authMock.refreshSession).not.toHaveBeenCalled()
  })

  it('preserves caller-provided Authorization headers', async () => {
    let seenAuthHeader: string | null = null
    server.use(
      http.get(`${API_BASE_URL}/api/v1/custom`, ({ request }) => {
        seenAuthHeader = request.headers.get('authorization')
        return HttpResponse.json({ ok: true })
      }),
    )

    await apiClient('/api/v1/custom', {
      headers: { Authorization: 'Bearer caller-override' },
    })
    expect(seenAuthHeader).toBe('Bearer caller-override')
    expect(authMock.getSession).not.toHaveBeenCalled()
  })

  it('deduplicates concurrent 401 token refreshes and retries with refreshed token', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/resource-a`, ({ request }) => {
        if (request.headers.get('authorization') === 'Bearer refreshed-access-token') {
          return HttpResponse.json({ item: 'a' })
        }
        return HttpResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Expired token' } },
          { status: 401 },
        )
      }),
      http.get(`${API_BASE_URL}/api/v1/resource-b`, ({ request }) => {
        if (request.headers.get('authorization') === 'Bearer refreshed-access-token') {
          return HttpResponse.json({ item: 'b' })
        }
        return HttpResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Expired token' } },
          { status: 401 },
        )
      }),
    )

    const [a, b] = await Promise.all([
      apiClient<{ item: string }>('/api/v1/resource-a'),
      apiClient<{ item: string }>('/api/v1/resource-b'),
    ])

    expect(a.item).toBe('a')
    expect(b.item).toBe('b')
    expect(authMock.refreshSession).toHaveBeenCalledTimes(1)
  })

  it('parses structured FastAPI error payloads into ApiError', async () => {
    server.use(
      http.post(`${API_BASE_URL}/api/v1/uploads/preview`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'INVALID_CSV',
              message: 'Uploaded CSV file is empty.',
              field: 'csvText',
            },
          },
          { status: 422 },
        ),
      ),
    )

    await expect(
      apiClient('/api/v1/uploads/preview', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'INVALID_CSV',
      field: 'csvText',
      message: 'Uploaded CSV file is empty.',
    } satisfies Partial<ApiError>)
  })

  it('wraps network transport failures into a 503 NETWORK_ERROR ApiError', async () => {
    server.use(http.get(`${API_BASE_URL}/api/v1/offline`, () => HttpResponse.error()))

    await expect(apiClient('/api/v1/offline')).rejects.toMatchObject({
      name: 'ApiError',
      status: 503,
      code: 'NETWORK_ERROR',
    } satisfies Partial<ApiError>)
  })

  it('maps degraded backend health and long plain-text errors to stable ApiErrors', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/degraded`, () =>
        HttpResponse.json({ status: 'degraded', database: 'disconnected' }, { status: 503 }),
      ),
      http.get(
        `${API_BASE_URL}/api/v1/plain-error`,
        () => new HttpResponse('x'.repeat(300), { status: 500, statusText: 'Server Error' }),
      ),
    )

    await expect(apiClient('/api/v1/degraded')).rejects.toMatchObject({
      message: 'Backend database connection is currently unavailable.',
      code: 'SERVICE_DEGRADED',
    } satisfies Partial<ApiError>)

    await expect(apiClient('/api/v1/plain-error')).rejects.toMatchObject({
      status: 500,
      message: `${'x'.repeat(240)}\u2026`,
    } satisfies Partial<ApiError>)
  })

  it('does not attach authorization when no session token exists', async () => {
    authMock.token = null
    let seenAuthHeader: string | null = 'unexpected'
    server.use(
      http.get(`${API_BASE_URL}/api/v1/no-session`, ({ request }) => {
        seenAuthHeader = request.headers.get('authorization')
        return HttpResponse.json({ ok: true })
      }),
    )

    await apiClient('/api/v1/no-session')
    expect(seenAuthHeader).toBeNull()
  })

  it('converts an aborted request into a timeout ApiError and cleans up', async () => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/slow`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 40))
        return HttpResponse.json({ ok: true })
      }),
    )

    await expect(apiClient('/api/v1/slow', { timeoutMs: 1 })).rejects.toMatchObject({
      name: 'ApiError',
      status: 408,
      code: 'TIMEOUT',
    } satisfies Partial<ApiError>)
  })
})
