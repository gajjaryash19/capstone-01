import { Providers } from './app/providers'
import { Router } from './app/router'
import { CustomCursor } from './components/ui/CustomCursor'

function App() {
  return (
    <Providers>
      <CustomCursor />
      <Router />
    </Providers>
  )
}

export default App
