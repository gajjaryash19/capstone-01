export interface RouteMeta {
  title: string
  description: string
  robots: string
}

const DEFAULT_META: RouteMeta = {
  title: 'Vyora — 90-Day Customer Revenue Forecasting',
  description:
    'Forecast next 90-day customer sales with returns included, honest checks on past orders, and simple customer groups.',
  robots: 'index, follow',
}

const EXACT_ROUTE_META: Record<string, RouteMeta> = {
  '/': DEFAULT_META,
  '/login': {
    title: 'Sign In — Vyora',
    description:
      'Sign in to your Vyora workspace to inspect 90-day customer sales forecasts, customer groups, and accuracy checks.',
    robots: 'index, follow',
  },
  '/signup': {
    title: 'Create Account — Vyora',
    description:
      'Create a Vyora workspace account to upload transaction CSVs and forecast next 90-day customer sales.',
    robots: 'index, follow',
  },
  '/forgot-password': {
    title: 'Reset Password — Vyora',
    description: 'Request a password recovery email for your Vyora workspace account.',
    robots: 'noindex, nofollow',
  },
  '/reset-password': {
    title: 'Set New Password — Vyora',
    description: 'Choose a new password to restore access to your Vyora workspace account.',
    robots: 'noindex, nofollow',
  },
  '/auth/callback': {
    title: 'Completing Sign In — Vyora',
    description: 'Completing authentication redirect for your Vyora workspace session.',
    robots: 'noindex, nofollow',
  },
  '/privacy': {
    title: 'Privacy Policy — Vyora',
    description:
      'How Vyora handles authentication data, uploaded transaction CSVs, isolated datasets, deletion controls, and browser storage.',
    robots: 'index, follow',
  },
  '/terms': {
    title: 'Terms of Service — Vyora',
    description:
      'Terms governing Vyora workspace usage, 90-day revenue forecast scope limitations, user-uploaded CSV data, and reference dataset attribution.',
    robots: 'index, follow',
  },
  '/app': {
    title: 'Overview — Vyora',
    description:
      'Overview of next 90-day customer sales forecasts, top buyer estimates, and accuracy checks against simple rules.',
    robots: 'noindex, nofollow',
  },
  '/app/overview': {
    title: 'Overview — Vyora',
    description:
      'Overview of next 90-day customer sales forecasts, top buyer estimates, and accuracy checks against simple rules.',
    robots: 'noindex, nofollow',
  },
  '/app/customers': {
    title: 'Customers — Vyora',
    description:
      'Search, filter, sort, and export individual customer ledgers and 90-day expected spend forecasts.',
    robots: 'noindex, nofollow',
  },
  '/app/evaluation': {
    title: 'Model Evaluation — Vyora',
    description:
      'Review accuracy checks on later test months, error metrics (MAE / RMSE), and known scope limitations.',
    robots: 'noindex, nofollow',
  },
  '/app/segments': {
    title: 'Segments — Vyora',
    description:
      'Explore customer cohorts grouped by source segments and rule-based RFM recency, frequency, and net-spend rules.',
    robots: 'noindex, nofollow',
  },
  '/app/predictions': {
    title: 'Predictions — Vyora',
    description:
      'Compare customer-level 90-day net-revenue forecasts against historical signed net spend and export prediction tables.',
    robots: 'noindex, nofollow',
  },
  '/app/insights': {
    title: 'Insights — Vyora',
    description:
      'Review prioritized customer follow-up queues, drift alerts, and rule-based retention signals.',
    robots: 'noindex, nofollow',
  },
  '/app/actions': {
    title: 'Insights — Vyora',
    description:
      'Review prioritized customer follow-up queues, drift alerts, and rule-based retention signals.',
    robots: 'noindex, nofollow',
  },
  '/app/upload': {
    title: 'Upload CSV — Vyora',
    description:
      'Upload retail transaction CSV or TSV files, map columns, validate data quality, and train a 90-day revenue model.',
    robots: 'noindex, nofollow',
  },
  '/app/profile': {
    title: 'Profile & Settings — Vyora',
    description:
      'Manage your Vyora account details, password security, workspace datasets, team access, activity log, and data deletion controls.',
    robots: 'noindex, nofollow',
  },
  '/app/settings': {
    title: 'Profile & Settings — Vyora',
    description:
      'Manage your Vyora account details, password security, workspace datasets, team access, activity log, and data deletion controls.',
    robots: 'noindex, nofollow',
  },
}

const SHORTCUT_REDIRECTS: Record<string, string> = {
  '/overview': '/app',
  '/customers': '/app/customers',
  '/evaluation': '/app/evaluation',
  '/segments': '/app/segments',
  '/predictions': '/app/predictions',
  '/insights': '/app/insights',
  '/actions': '/app/insights',
  '/upload': '/app/upload',
  '/profile': '/app/profile',
  '/settings': '/app/profile',
}

export function resolveRouteMeta(rawPathname: string): RouteMeta {
  const normalized =
    rawPathname.length > 1 && rawPathname.endsWith('/') ? rawPathname.slice(0, -1) : rawPathname
  const pathname = SHORTCUT_REDIRECTS[normalized || '/'] ?? (normalized || '/')

  if (EXACT_ROUTE_META[pathname]) {
    return EXACT_ROUTE_META[pathname]
  }

  if (pathname.startsWith('/app/customers/') || pathname.startsWith('/customers/')) {
    return {
      title: 'Customer Profile — Vyora',
      description:
        'Individual customer history with past spend (minus returns), rule-based risk scores, and 90-day forecast details.',
      robots: 'noindex, nofollow',
    }
  }

  return {
    title: 'Page Not Found — Vyora',
    description: 'The requested page does not exist or has moved outside the Vyora workspace.',
    robots: 'noindex, nofollow',
  }
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attr, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

export function applyRouteMeta(pathname: string): RouteMeta {
  const meta = resolveRouteMeta(pathname)
  if (typeof document === 'undefined') return meta

  document.title = meta.title
  upsertMetaTag('name', 'description', meta.description)
  upsertMetaTag('name', 'robots', meta.robots)
  upsertMetaTag('property', 'og:title', meta.title)
  upsertMetaTag('property', 'og:description', meta.description)
  upsertMetaTag('name', 'twitter:title', meta.title)
  upsertMetaTag('name', 'twitter:description', meta.description)
  return meta
}
