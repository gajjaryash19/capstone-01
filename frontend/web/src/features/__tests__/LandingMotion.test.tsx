import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SmoothScrollProvider } from '@/lib/motion/SmoothScrollProvider'
import { useSmoothScroll } from '@/lib/motion/useSmoothScroll'
import { useDesktopGsap } from '../landing/useDesktopGsap'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('activates desktop motion on resize and removes the media listener on unmount', async () => {
  const media = Object.assign(new EventTarget(), { matches: false })
  const remove = vi.spyOn(media, 'removeEventListener')
  vi.stubGlobal('matchMedia', () => media)
  const { result, unmount } = renderHook(useDesktopGsap)
  expect(result.current).toBeUndefined()
  act(() => {
    media.matches = true
    media.dispatchEvent(new Event('change'))
  })
  await waitFor(() => expect(result.current?.context).toBeTypeOf('function'))
  unmount()
  expect(remove).toHaveBeenCalledWith('change', expect.any(Function))
})

it('scrolls to the latest pending anchor and cancels outstanding work on unmount', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 768px)' }))
  const { result, unmount } = renderHook(useSmoothScroll, { wrapper: SmoothScrollProvider })
  expect(result.current.isMobile).toBe(true)
  const anchor = (id: string) => {
    const el = document.createElement('div')
    el.id = id
    el.scrollIntoView = vi.fn()
    return el
  }
  const first = anchor('first')
  const latest = anchor('latest')
  const late = anchor('late')
  try {
    result.current.scrollTo('#first')
    result.current.scrollTo('#latest')
    document.body.append(first, latest)
    await waitFor(() => expect(latest.scrollIntoView).toHaveBeenCalledOnce())
    expect(first.scrollIntoView).not.toHaveBeenCalled()
    result.current.scrollTo('#late')
    unmount()
    document.body.append(late)
    await Promise.resolve()
    expect(late.scrollIntoView).not.toHaveBeenCalled()
  } finally {
    first.remove()
    latest.remove()
    late.remove()
  }
})
