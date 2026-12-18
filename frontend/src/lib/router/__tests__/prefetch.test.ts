import { createElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  preloadRouteForPath,
  prefetchEntryRoutes,
  prefetchRoute,
  prefetchWorkspaceRoutes,
  routeLoaders,
  shouldAvoidPrefetch,
} from '../prefetch'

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

  it('schedules entry and workspace route groups during idle time', () => {
    const idleCallbacks: Array<() => void> = []
    Object.defineProperty(window, 'requestIdleCallback', {
      configurable: true,
      value: (callback: () => void) => idleCallbacks.push(callback),
    })
    const entryLoaders = ['authLayout', 'login', 'signup'].map((key) =>
      vi
        .spyOn(routeLoaders, key as keyof typeof routeLoaders)
        .mockImplementation(() => Promise.resolve({} as never)),
    )
    const workspaceLoaders = [
      'overview',
      'customers',
      'evaluation',
      'segments',
      'predictions',
      'insights',
      'profile',
    ].map((key) =>
      vi
        .spyOn(routeLoaders, key as keyof typeof routeLoaders)
        .mockImplementation(() => Promise.resolve({} as never)),
    )

    prefetchEntryRoutes()
    prefetchWorkspaceRoutes()
    expect(idleCallbacks).toHaveLength(2)
    idleCallbacks.forEach((callback) => callback())

    expect(entryLoaders.every((loader) => loader).valueOf()).toBeTruthy()
    entryLoaders.forEach((loader) => expect(loader).toHaveBeenCalledTimes(1))
    workspaceLoaders.forEach((loader) => expect(loader).toHaveBeenCalledTimes(1))
  })

  it('does not schedule grouped prefetches when data saving is enabled', () => {
    const idleCallback = vi.fn()
    Object.defineProperty(window, 'requestIdleCallback', {
      configurable: true,
      value: idleCallback,
    })
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true, effectiveType: '4g' },
    })

    prefetchEntryRoutes()
    prefetchWorkspaceRoutes()

    expect(idleCallback).not.toHaveBeenCalled()
  })

  it.each([
    ['/', 'landing'],
    ['/login?next=/app', 'login'],
    ['/signup#form', 'signup'],
    ['/forgot-password', 'forgotPassword'],
    ['/reset-password', 'resetPassword'],
    ['/overview', 'overview'],
    ['/customers/abc-123', 'customerProfile'],
    ['/settings', 'profile'],
  ] as const)('preloads %s as the %s route', async (path, expectedKey) => {
    const loader = vi
      .spyOn(routeLoaders, expectedKey)
      .mockImplementation(() => Promise.resolve({ default: () => createElement('div') } as never))

    await preloadRouteForPath(path)

    expect(loader).toHaveBeenCalledTimes(1)
    loader.mockRestore()
  })

  it('returns without loading a chunk for paths without a matching route', async () => {
    const loader = vi.spyOn(routeLoaders, 'overview')
    await preloadRouteForPath('/not-a-route')

    expect(loader).not.toHaveBeenCalled()
    loader.mockRestore()
  })

  it('waits for route loading but respects the timeout', async () => {
    const loader = vi.spyOn(routeLoaders, 'landing').mockReturnValue(new Promise(() => undefined))
    const start = Date.now()

    await preloadRouteForPath('/', 20)

    expect(Date.now() - start).toBeGreaterThanOrEqual(15)
    loader.mockRestore()
  })
})
