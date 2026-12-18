import { createElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prefetchRoute, routeLoaders, shouldAvoidPrefetch } from '../prefetch'

describe('route prefetch policy', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: false, effectiveType: '4g' },
    })
  })

  it('avoids prefetching for data-saver and slow network connections', () => {
    expect(shouldAvoidPrefetch()).toBe(false)

    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true, effectiveType: '4g' },
    })
    expect(shouldAvoidPrefetch()).toBe(true)

    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: false, effectiveType: '2g' },
    })
    expect(shouldAvoidPrefetch()).toBe(true)
  })

  it('invokes each route loader once and suppresses duplicate work', () => {
    const loader = vi.spyOn(routeLoaders, 'landing').mockResolvedValue({
      LandingPage: () => createElement('div'),
      default: () => createElement('div'),
    })

    prefetchRoute('landing')
    prefetchRoute('landing')

    expect(loader).toHaveBeenCalledTimes(1)
    loader.mockRestore()
  })
})
