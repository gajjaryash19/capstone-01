import { afterEach, describe, expect, it } from 'vitest'
import { applyRouteMeta, resolveRouteMeta } from '../routeMeta'

describe('route metadata and titles', () => {
  afterEach(() => {
    document.head.querySelectorAll('meta').forEach((tag) => tag.remove())
    document.title = ''
  })

  it('assigns descriptive titles, descriptions, and robots directives per route', () => {
    expect(resolveRouteMeta('/')).toMatchObject({
      title: 'Vyora — 90-Day Customer Revenue Forecasting',
      robots: 'index, follow',
    })
    expect(resolveRouteMeta('/login')).toMatchObject({
      title: 'Sign In — Vyora',
      robots: 'index, follow',
    })
    expect(resolveRouteMeta('/privacy')).toMatchObject({
      title: 'Privacy Policy — Vyora',
      robots: 'index, follow',
    })
    expect(resolveRouteMeta('/terms')).toMatchObject({
      title: 'Terms of Service — Vyora',
      robots: 'index, follow',
    })
    expect(resolveRouteMeta('/app')).toMatchObject({
      title: 'Overview — Vyora',
      robots: 'noindex, nofollow',
    })
    expect(resolveRouteMeta('/app/customers/CUST-001')).toMatchObject({
      title: 'Customer Profile — Vyora',
      robots: 'noindex, nofollow',
    })
    expect(resolveRouteMeta('/missing-route')).toMatchObject({
      title: 'Page Not Found — Vyora',
      robots: 'noindex, nofollow',
    })
  })

  it('normalizes trailing slashes and shortcut routes', () => {
    expect(resolveRouteMeta('/overview/')).toEqual(resolveRouteMeta('/app'))
    expect(resolveRouteMeta('/settings')).toEqual(resolveRouteMeta('/app/profile'))
  })

  it('updates document.title, description, robots, and Open Graph/Twitter tags', () => {
    const meta = applyRouteMeta('/privacy')
    expect(document.title).toBe('Privacy Policy — Vyora')
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      meta.description,
    )
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'index, follow',
    )
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(
      meta.title,
    )
    expect(
      document.head.querySelector('meta[name="twitter:description"]')?.getAttribute('content'),
    ).toBe(meta.description)
  })
})
