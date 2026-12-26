# Vyora Frontend

React 19 + TypeScript + Vite 8 client for the Vyora Customer Spend Intelligence Platform.

## Folder Structure

```text
frontend/web/src/
├── app/
│   ├── layouts/        # AppLayout (authenticated workspace shell) and AuthLayout
│   ├── routes/         # Lazy-loaded routes (including ProfilePage & auth gates)
│   ├── providers.tsx   # ThemeProvider, AuthProvider, and TanStack QueryClientProvider
│   └── router.tsx      # Lazy-loaded routes, protected gates, and redirect shortcuts
├── components/
│   ├── brand/          # VyoraLoader, VyoraCurtainChrome, VyoraDotMark, VyoraStaticLogo, and loader session state
│   ├── feedback/       # EmptyState, ErrorBoundary, ErrorState, FirstTimeGuideCard
│   ├── navigation/     # AppHeader (with dataset switcher), AppSidebar, LineSidebar, ThemeToggle
│   └── ui/             # Radix-backed and styled primitives (Button, Card, Table, CustomCursor, DisplayPeriod, GlossaryTerm, etc.)
├── config/             # Startup/runtime env validation (__VYORA_ENV__) and domain glossary
├── context/            # ThemeContext/ThemeProvider and AuthContext/AuthProvider
├── experience/         # ExperienceShell, WAAPI SceneTransitionCurtain, SceneRedirect, ReducedMotionProvider, RouteAnnouncer, Zustand store
├── features/           # Domain modules (auth, clv-overview, customer-segments, customers, data-upload, datasets, insights, landing, model-evaluation, predictions)
├── hooks/              # Shared React hooks (useTheme, useChartTheme, useDebounce)
├── lib/                # apiClient, CSV export sanitizer, formatters, Supabase lazy loader, motion & prefetching
├── services/           # Typed API, upload, system health, and Auth service layers
└── styles/             # Tailwind CSS v4 theme tokens, typography, globals, animations, and motion presets
```

## Environment Variables & Deployment

Copy `frontend/web/.env.example` to `frontend/web/.env` for local development or configure in your hosting provider / container environment:

- `VITE_API_BASE_URL` — FastAPI backend URL (defaults to `http://localhost:8000`)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Public Supabase publishable (`anon`) key

Static hosting and runtime configuration:

- **Vercel / Cloudflare / Netlify SPA routing:** Included in `frontend/web/vercel.json` (rewrites + security headers) and `frontend/web/public/_redirects`.
- **Docker / runtime injection:** `frontend/web/public/env-config.js` exposes optional `globalThis.__VYORA_ENV__` overrides so container builds can inject environment variables at startup without rebuilding assets.
- **Consolidated Account & Settings:** Available at `/app/profile` (`/app/settings` redirects automatically).
- **Scene Transitions:** Cross-scene routes transition via native WAAPI + `requestAnimationFrame` in `ExperienceShell` / `SceneTransitionCurtain` (keeping `gsap`, `lenis`, `recharts`, and `DotGrid` lazily isolated and avoiding Barba.js DOM swapping against React Router).

## Commands

Run from the repository root with `--prefix frontend/web` or from `frontend/web/`:

```bash
npm install
npm run dev           # Start Vite dev server
npm run lint          # Run ESLint
npm run format        # Format code with Prettier
npm run format:check  # Check formatting
npm test              # Run Vitest unit & component suite
npm run test:e2e      # Run Playwright browser smoke tests against built bundle
npm run build         # Type-check (tsc -b) and build production bundle
npm run check:size    # Verify entry JS gzip size against the bundle budget
npm run preview       # Preview built bundle locally
```
