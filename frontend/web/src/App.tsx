import { lazy, Suspense } from 'react'
import { Providers } from './app/providers'
import { Router } from './app/router'

const CustomCursor = lazy(() =>
  import('./components/ui/CustomCursor').then((m) => ({ default: m.CustomCursor })),
)

function App() {
  return (
    <Providers>
      <Suspense fallback={null}>
        <CustomCursor />
      </Suspense>
      <Router />
    </Providers>
  )
}

export default App
