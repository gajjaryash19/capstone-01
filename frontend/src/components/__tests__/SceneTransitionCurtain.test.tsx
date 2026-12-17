import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { VyoraLoader } from '@/components/brand/VyoraLoader'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/Dropdown'
import { SceneTransitionCurtain } from '@/experience/SceneTransitionCurtain'
import { ExperienceShell } from '@/experience/ExperienceShell'
import { SceneCurtainHold, SceneRedirect } from '@/experience/SceneRedirect'

describe('SceneTransitionCurtain, VyoraLoader & Dropdown polish', () => {
  it('renders identical 4-corner VyoraCurtainChrome on initial VyoraLoader boot', () => {
    render(<VyoraLoader force />)

    expect(screen.getByText('Vyora')).toBeInTheDocument()
    expect(screen.getByText('90D Revenue Engine')).toBeInTheDocument()
    expect(screen.getByText('Signed Net Cohort Telemetry')).toBeInTheDocument()
    expect(screen.getByText('Customer Spend Intelligence')).toBeInTheDocument()
    expect(screen.getByText('Loading forecast modules')).toBeInTheDocument()
    expect(screen.getByText('%')).toBeInTheDocument()
  })

  it('stays unmounted on initial load so VyoraLoader owns first reveal, then reveals unified chrome on scene change', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})

    const { rerender } = render(
      <MemoryRouter initialEntries={['/']}>
        <SceneTransitionCurtain scene="landing" pathname="/" />
      </MemoryRouter>,
    )
    expect(screen.queryByText('Customer Spend Intelligence')).not.toBeInTheDocument()

    rerender(
      <MemoryRouter initialEntries={['/login']}>
        <SceneTransitionCurtain scene="auth" pathname="/login" />
      </MemoryRouter>,
    )
    expect(scrollSpy).toHaveBeenCalled()
    expect(screen.getByText('Vyora')).toBeInTheDocument()
    expect(screen.getByText('90D Revenue Engine')).toBeInTheDocument()
    expect(screen.getByText('Customer Spend Intelligence')).toBeInTheDocument()
    expect(screen.getByText('Opening authentication')).toBeInTheDocument()

    scrollSpy.mockRestore()
  })

  it('holds and transitions declaratively through SceneRedirect and SceneCurtainHold without snapping', async () => {
    render(
      <MemoryRouter initialEntries={['/app']}>
        <ExperienceShell>
          <SceneCurtainHold message="Authenticating session…" />
          <SceneRedirect to="/login" statusText="Opening authentication" />
        </ExperienceShell>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Customer Spend Intelligence')).toBeInTheDocument()
      expect(screen.getByText('Opening authentication')).toBeInTheDocument()
    })
  })

  it('uses primary-light surface highlights instead of washed-out accent fills on DropdownMenuItem', () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger asChild>
          <button type="button">Menu</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Homepage</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    )

    const item = screen.getByRole('menuitem', { name: 'Homepage' })
    expect(item.className).toContain('focus:bg-primary-light/85')
    expect(item.className).toContain('data-[highlighted]:bg-primary-light/85')
    expect(item.className).not.toContain('focus:bg-accent')
  })
})
