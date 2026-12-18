import { useEffect, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeProvider'
import { AuthLayout } from '../layouts/AuthLayout'
import { ForgotPasswordPage } from '../routes/ForgotPasswordPage'
import { LoginPage } from '../routes/LoginPage'
import { NotFoundPage } from '../routes/NotFoundPage'
import { PublicAuthRoute } from '../routes/ProtectedRoute'
import { ResetPasswordPage } from '../routes/ResetPasswordPage'
import { SignupPage } from '../routes/SignupPage'
import { AuthSuccessCard } from '@/features/auth/components/AuthSuccessCard'

const dotMarkLifecycle = vi.hoisted(() => ({
  mounts: 0,
  unmounts: 0,
}))

vi.mock('@/lib/router/prefetch', () => ({
  prefetchRoute: vi.fn(),
}))

vi.mock('@/components/brand/VyoraDotMark', () => ({
  VyoraDotMark: () => {
    useEffect(() => {
      dotMarkLifecycle.mounts += 1
      return () => {
        dotMarkLifecycle.unmounts += 1
      }
    }, [])
    return <div data-testid="vyora-dotmark-persistent" />
  },
}))

function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    isLoading: false,
    isConfigured: true,
    authEvent: null,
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

function renderWithThemeAndAuth(
  ui: ReactNode,
  authOverrides: Partial<AuthContextValue> = {},
  initialEntry = '/login',
) {
  return render(
    <ThemeProvider>
      <AuthContext.Provider value={createAuthValue(authOverrides)}>
        <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  )
}

describe('Phase 5 Auth Stage Persistence & NotFoundPage', () => {
  beforeEach(() => {
    dotMarkLifecycle.mounts = 0
    dotMarkLifecycle.unmounts = 0
  })

  it('keeps VyoraDotMark mounted without remounting across /login -> /signup -> /forgot-password switches', async () => {
    const user = userEvent.setup()

    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(min-width: 1024px)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    renderWithThemeAndAuth(
      <Routes>
        <Route element={<AuthLayout />}>
          <Route element={<PublicAuthRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
        </Route>
      </Routes>,
    )

    await waitFor(() => {
      expect(screen.getByTestId('vyora-dotmark-persistent')).toBeInTheDocument()
    })
    expect(dotMarkLifecycle.mounts).toBe(1)
    expect(dotMarkLifecycle.unmounts).toBe(0)

    await user.click(screen.getAllByRole('link', { name: 'Create account' })[0])
    expect(await screen.findByRole('heading', { name: /create your account/i })).toBeInTheDocument()

    await user.click(screen.getAllByRole('link', { name: 'Sign in' })[0])
    expect(await screen.findByRole('heading', { name: /sign in to vyora/i })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Forgot password?' }))
    expect(await screen.findByRole('heading', { name: /reset your password/i })).toBeInTheDocument()

    expect(dotMarkLifecycle.mounts).toBe(1)
    expect(dotMarkLifecycle.unmounts).toBe(0)
  })

  it('renders invalid-link heading and independent PasswordInput toggles on ResetPasswordPage, plus pill CTA on AuthSuccessCard', async () => {
    const user = userEvent.setup()

    const { unmount } = renderWithThemeAndAuth(<ResetPasswordPage />, { session: null })
    expect(screen.getByRole('heading', { name: /reset link invalid/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Request New Reset Link' })).toHaveClass('rounded-full')
    unmount()

    renderWithThemeAndAuth(<ResetPasswordPage />, {
      user: { id: 'u1' } as User,
      session: { access_token: 'tok' } as Session,
    })
    const toggles = screen.getAllByRole('button', { name: 'Show password' })
    expect(toggles).toHaveLength(2)

    await user.click(toggles[1])
    expect(screen.getByLabelText('Confirm new password')).toHaveAttribute('type', 'text')
    expect(screen.getByLabelText('New password')).toHaveAttribute('type', 'password')

    render(
      <MemoryRouter>
        <AuthSuccessCard title="Password Updated" description="Done." />
      </MemoryRouter>,
    )
    const links = screen.getAllByRole('link', { name: 'Back to Sign In' })
    expect(links[links.length - 1]).toHaveClass('rounded-full')
  })

  it('validates signup details, reports password strength, and completes registration', async () => {
    const user = userEvent.setup()
    const signUp = vi.fn(async () => ({ error: null, user: null, session: null }))

    renderWithThemeAndAuth(<SignupPage />, { signUp })

    await user.type(screen.getByLabelText('Full name'), '   ')
    await user.type(screen.getByLabelText('Work email'), 'jainam@example.test')
    const password = screen.getByLabelText('Password')
    await user.type(password, 'weak')
    expect(screen.getByText('Weak')).toBeInTheDocument()
    await user.clear(password)
    await user.type(password, 'password1')
    expect(screen.getByText('Fair')).toBeInTheDocument()
    await user.clear(password)
    await user.type(password, 'Password1')
    expect(screen.getByText('Good')).toBeInTheDocument()
    await user.clear(password)
    await user.type(password, 'Password1!')
    expect(screen.getByText('Strong')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Confirm password'), 'Password1!')
    await user.click(screen.getByRole('button', { name: /Create Account/i }))
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your full name.')

    await user.clear(screen.getByLabelText('Full name'))
    await user.type(screen.getByLabelText('Full name'), 'Jainam Patel')
    await user.clear(screen.getByLabelText('Confirm password'))
    await user.type(screen.getByLabelText('Confirm password'), 'Different1!')
    await user.click(screen.getByRole('button', { name: /Create Account/i }))
    expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.')

    await user.clear(screen.getByLabelText('Confirm password'))
    await user.type(screen.getByLabelText('Confirm password'), 'Password1!')
    await user.click(screen.getByRole('button', { name: /Create Account/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please agree to the Terms of Service and Privacy Policy to continue.',
    )

    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Create Account/i }))
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(signUp).toHaveBeenCalledWith('jainam@example.test', 'Password1!', 'Jainam Patel')
  })

  it('renders NotFoundPage with a single DotGrid canvas, static Vyora logo, and editorial recovery links', () => {
    const { container } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/missing']}>
          <NotFoundPage />
        </MemoryRouter>
      </ThemeProvider>,
    )

    expect(container.querySelectorAll('canvas')).toHaveLength(1)
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Dashboard' })).toHaveAttribute('href', '/app')
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
  })
})
