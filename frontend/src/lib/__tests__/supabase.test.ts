import { beforeEach, describe, expect, it, vi } from 'vitest'

const createClient = vi.fn()

describe('Supabase client initialization', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    window.localStorage.clear()
    vi.doMock('@supabase/supabase-js', () => ({ createClient }))
  })

  async function loadModule(configured: boolean) {
    vi.doMock('@/config/env', () => ({
      clientEnv: {
        supabaseUrl: configured ? 'https://project.supabase.co' : '',
        supabaseClientKey: configured ? 'sb_publishable_test_key' : '',
        isSupabaseConfigured: configured,
      },
    }))
    return import('../supabase')
  }

  it('returns null when Supabase is not configured', async () => {
    const { getSupabase } = await loadModule(false)

    await expect(getSupabase()).resolves.toBeNull()
    expect(createClient).not.toHaveBeenCalled()
  })

  it('migrates legacy auth storage and creates one configured singleton', async () => {
    window.localStorage.setItem('valora_auth_token', 'legacy-session')
    const client = { auth: {} }
    createClient.mockReturnValue(client)
    const supabase = await loadModule(true)

    const first = await supabase.getSupabase()
    const second = await supabase.getSupabase()

    expect(first).toBe(client)
    expect(second).toBe(client)
    expect(createClient).toHaveBeenCalledTimes(1)
    expect(createClient).toHaveBeenCalledWith(
      'https://project.supabase.co',
      'sb_publishable_test_key',
      expect.objectContaining({
        auth: expect.objectContaining({
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: 'pkce',
          storageKey: 'vyora_auth_token',
        }),
      }),
    )
    expect(window.localStorage.getItem('vyora_auth_token')).toBe('legacy-session')
    expect(window.localStorage.getItem('valora_auth_token')).toBeNull()
  })

  it('does not overwrite a current auth token during migration', async () => {
    window.localStorage.setItem('vyora_auth_token', 'current-session')
    window.localStorage.setItem('valora_auth_token', 'legacy-session')
    createClient.mockReturnValue({})
    const { getSupabase } = await loadModule(true)

    await getSupabase()

    expect(window.localStorage.getItem('vyora_auth_token')).toBe('current-session')
    expect(window.localStorage.getItem('valora_auth_token')).toBeNull()
  })

  it('clears a rejected client promise so initialization can be retried', async () => {
    const failure = new Error('temporary SDK failure')
    createClient
      .mockImplementationOnce(() => {
        throw failure
      })
      .mockReturnValue({ recovered: true })
    const supabase = await loadModule(true)

    await expect(supabase.getSupabase()).rejects.toThrow('temporary SDK failure')
    await expect(supabase.getSupabase()).resolves.toEqual({ recovered: true })
    expect(createClient).toHaveBeenCalledTimes(2)
  })
})
