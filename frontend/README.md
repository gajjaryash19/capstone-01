# Valora Frontend

React 19 + TypeScript + Vite 8 client for the Valora Customer Lifetime Value Intelligence Platform.

## Folder Structure

```text
frontend/src/
├── app/
│   ├── layouts/        # AppLayout (authenticated workspace shell) and AuthLayout
│   ├── routes/         # Thin route entrypoints delegating to feature views
│   ├── providers.tsx   # ThemeProvider, AuthProvider, and TanStack QueryClientProvider
│   └── router.tsx      # Lazy-loaded routes, protected gates, and redirect shortcuts
├── components/
│   ├── brand/          # ValoraLoader, ValoraLogo, and loader session state
│   ├── feedback/       # EmptyState, ErrorBoundary, ErrorState, LoadingState
│   ├── navigation/     # AppHeader, AppSidebar, LineSidebar, ThemeToggle
│   └── ui/             # Radix-backed and styled primitives (Button, Card, Table, Dialog, etc.)
├── config/             # Startup client environment validation and constants
├── context/            # ThemeContext/ThemeProvider and AuthContext/AuthProvider
├── features/           # Domain modules (auth, clv-overview, customer-segments, customers, data-upload, insights, landing, model-evaluation, predictions)
├── hooks/              # Shared React hooks (useTheme, useChartTheme, useDebounce)
├── lib/                # apiClient, formatters, Supabase lazy loader, GSAP/Lenis motion helpers, route prefetching
├── services/           # Typed API and Auth service layers
└── styles/             # Tailwind CSS v4 theme tokens, typography, globals, animations, and motion presets
```

## Environment Variables

Copy `frontend/.env.example` to `frontend/.env` and configure:

- `VITE_API_BASE_URL` — FastAPI backend URL (defaults to `http://localhost:8000`)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Public Supabase publishable (`anon`) key

## Commands

Run from the repository root with `--prefix frontend` or from `frontend/`:

```powershell
npm install
npm run dev           # Start Vite dev server
npm run lint          # Run ESLint
npm run format        # Format code with Prettier
npm run format:check  # Check formatting
npm run build         # Type-check (tsc -b) and build production bundle
npm run check:size    # Verify entry JS gzip size against the Phase 6 budget
npm run preview       # Preview built bundle locally
```
