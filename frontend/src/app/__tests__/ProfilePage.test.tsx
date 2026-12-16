import type { User } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { MotionConfig } from 'motion/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppHeader } from '@/components/navigation/AppHeader'
import { AppSidebar } from '@/components/navigation/AppSidebar'
import { AppTooltipProvider } from '@/components/ui/Tooltip'
import { API_BASE_URL } from '@/config/constants'
import { AuthContext, type AuthContextValue } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeProvider'
import { server } from '@/test/msw/server'
import { ProfilePage } from '../routes/ProfilePage'

function createAuthMock(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: {
      id: 'user-ada-123',
      email: 'ada@vyora.example',
      email_confirmed_at: '2026-01-10T10:00:00Z',
      created_at: '2026-01-10T09:00:00Z',
      last_sign_in_at: '2026-02-01T12:00:00Z',
      app_metadata: { provider: 'email' },
      user_metadata: { full_name: 'Ada Lovelace' },
    } as unknown as User,
    session: null,
    isLoading: false,
    isConfigured: true,
    authEvent: 'SIGNED_IN',
    authError: null,
    clearAuthError: vi.fn(),
    signIn: vi.fn(async () => ({ error: null })),
    signInWithGoogle: vi.fn(async () => ({ error: null })),
    signUp: vi.fn(async () => ({ error: null, user: null, session: null })),
    signOut: vi.fn(async () => ({ error: null })),
    resetPasswordForEmail: vi.fn(async () => ({ error: null })),
    updatePassword: vi.fn(async () => ({ error: null })),
    updateProfileName: vi.fn(async () => ({ error: null })),
    ...overrides,
  }
}

function renderProfilePage(authValue: AuthContextValue) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <ThemeProvider>
      <MotionConfig reducedMotion="always">
        <AuthContext.Provider value={authValue}>
          <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/app/profile']}>
              <Routes>
                <Route path="/app/profile" element={<ProfilePage />} />
                <Route path="/login" element={<div data-testid="login-route">Login</div>} />
              </Routes>
            </MemoryRouter>
          </QueryClientProvider>
        </AuthContext.Provider>
      </MotionConfig>
    </ThemeProvider>,
  )
}

describe('ProfilePage consolidated account and settings workflow', () => {
  beforeEach(() => {
    window.localStorage.removeItem('vyora_onboarding_dismissed')
  })

  it('displays account profile metadata and updates display name', async () => {
    const user = userEvent.setup()
    const updateProfileName = vi.fn(async () => ({ error: null }))
    const authValue = createAuthMock({ updateProfileName })

    renderProfilePage(authValue)

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('ada@vyora.example')).toBeInTheDocument()
    expect(screen.getByText('Verified')).toBeInTheDocument()
    expect(screen.getByText('Email & Password')).toBeInTheDocument()

    const nameInput = screen.getByLabelText('Display name')
    await user.clear(nameInput)
    await user.type(nameInput, 'Grace Hopper')
    await user.click(screen.getByRole('button', { name: 'Save name' }))

    expect(updateProfileName).toHaveBeenCalledWith('Grace Hopper')
    expect(await screen.findByText('Display name updated.')).toBeInTheDocument()
  })

  it('validates password rules, updates passwords, and sends password reset emails', async () => {
    const user = userEvent.setup()
    const updatePassword = vi.fn(async () => ({ error: null }))
    const resetPasswordForEmail = vi.fn(async () => ({ error: null }))
    const authValue = createAuthMock({ updatePassword, resetPasswordForEmail })

    renderProfilePage(authValue)

    const newPwd = screen.getByLabelText('New password')
    const confirmPwd = screen.getByLabelText('Confirm password')

    await user.type(newPwd, 'short')
    await user.type(confirmPwd, 'short')
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(
      await screen.findByText('New password must be at least 8 characters.'),
    ).toBeInTheDocument()
    expect(updatePassword).not.toHaveBeenCalled()

    await user.clear(newPwd)
    await user.clear(confirmPwd)
    await user.type(newPwd, 'StrongPass123!')
    await user.type(confirmPwd, 'DifferentPass!')
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument()

    await user.clear(confirmPwd)
    await user.type(confirmPwd, 'StrongPass123!')
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(updatePassword).toHaveBeenCalledWith('StrongPass123!')
    expect(await screen.findByText('Password updated successfully.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Send password reset email' }))
    expect(resetPasswordForEmail).toHaveBeenCalledWith('ada@vyora.example')
    expect(
      await screen.findByText('Password reset email sent to ada@vyora.example.'),
    ).toBeInTheDocument()
  })

  it('toggles onboarding guide preference, renders live API health, and surfaces unreachable errors', async () => {
    const user = userEvent.setup()
    const authValue = createAuthMock()

    renderProfilePage(authValue)

    expect(await screen.findByText('Healthy (ok)')).toBeInTheDocument()
    expect(await screen.findByText('0.1.0')).toBeInTheDocument()

    const hideGuideBtn = screen.getByRole('button', { name: 'Hide guide' })
    await user.click(hideGuideBtn)
    expect(window.localStorage.getItem('vyora_onboarding_dismissed')).toBe('1')
    expect(screen.getByRole('button', { name: 'Show guide' })).toBeInTheDocument()

    server.use(http.get(`${API_BASE_URL}/health`, () => HttpResponse.error()))
    await user.click(screen.getByRole('button', { name: 'Verify connection' }))
    expect(await screen.findByText('Unreachable')).toBeInTheDocument()
  })

  it('keeps Profile out of the dashboard sidebar and provides user controls from the top navbar', async () => {
    const user = userEvent.setup()
    const signOut = vi.fn(async () => ({ error: null }))
    const authValue = createAuthMock({ signOut })

    render(
      <ThemeProvider>
        <AuthContext.Provider value={authValue}>
          <QueryClientProvider
            client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
          >
            <AppTooltipProvider>
              <MemoryRouter initialEntries={['/app/profile']}>
                <AppSidebar />
                <AppHeader onToggleMobile={vi.fn()} />
                <Routes>
                  <Route path="/app/profile" element={<ProfilePage />} />
                  <Route path="/login" element={<div data-testid="login-route">Login</div>} />
                </Routes>
              </MemoryRouter>
            </AppTooltipProvider>
          </QueryClientProvider>
        </AuthContext.Provider>
      </ThemeProvider>,
    )

    expect(screen.queryByRole('link', { name: /Profile/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Settings/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Account menu for Ada Lovelace/i }))
    expect(
      screen.getByRole('menuitem', { name: /Profile & Account Security/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /Homepage/i })).toBeInTheDocument()

    await user.click(screen.getByRole('menuitem', { name: /Sign Out/i }))
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(await screen.findByTestId('login-route')).toBeInTheDocument()
  })
})
