import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '@/context/AuthContext'
import { ThemeProvider } from '@/context/ThemeProvider'
import { PrivacyPolicyPage } from '../routes/PrivacyPolicyPage'
import { SignupPage } from '../routes/SignupPage'
import { TermsPage } from '../routes/TermsPage'

vi.mock('@/lib/router/prefetch', () => ({
  prefetchRoute: vi.fn(),
}))

const guestAuth: AuthContextValue = {
  user: null,
  session: null,
  isLoading: false,
  isConfigured: true,
  authEvent: null,
  authError: null,
  clearAuthError: () => undefined,
  signIn: async () => ({ error: null }),
  signInWithGoogle: async () => ({ error: null }),
  signUp: async () => ({ error: null, user: null, session: null }),
  signOut: async () => ({ error: null }),
  resetPasswordForEmail: async () => ({ error: null }),
  updatePassword: async () => ({ error: null }),
  updateProfileName: async () => ({ error: null }),
}

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <AuthContext.Provider value={guestAuth}>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  )
}

describe('Legal pages and signup policy links', () => {
  it('renders PrivacyPolicyPage with deletion controls link, storage disclosure, and Terms link', () => {
    renderWithProviders(<PrivacyPolicyPage />)

    expect(screen.getByRole('heading', { level: 1, name: /privacy policy/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Profile & Settings/i })).toHaveAttribute(
      'href',
      '/app/profile#delete-account-data',
    )
    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: /GitHub Issues/i })).toHaveAttribute(
      'href',
      'https://github.com/gajjaryash19/capstone-01/issues',
    )
  })

  it('renders TermsPage with forecast scope notice, UCI attribution, and Privacy link', () => {
    renderWithProviders(<TermsPage />)

    expect(screen.getByRole('heading', { level: 1, name: /terms of service/i })).toBeInTheDocument()
    expect(screen.getByText(/revenue proxy/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /UCI Online Retail II/i })).toHaveAttribute(
      'href',
      'https://archive.ics.uci.edu/dataset/502/online+retail+ii',
    )
    const privacyLinks = screen.getAllByRole('link', { name: 'Privacy Policy' })
    expect(privacyLinks.length).toBeGreaterThanOrEqual(1)
    privacyLinks.forEach((link) => expect(link).toHaveAttribute('href', '/privacy'))
  })

  it('links Terms of Service and Privacy Policy directly inside the SignupPage consent label', () => {
    renderWithProviders(<SignupPage />)

    expect(screen.getByRole('link', { name: 'Terms of Service' })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy')
  })
})
