import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { SceneTransitionCurtain } from '@/experience/SceneTransitionCurtain'

describe('SceneTransitionCurtain & continuity reveal', () => {
  it('stays unmounted on initial load so VyoraLoader owns first reveal, then reveals on scene change', () => {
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
    expect(screen.getByText('Opening authentication')).toBeInTheDocument()

    scrollSpy.mockRestore()
  })
})
