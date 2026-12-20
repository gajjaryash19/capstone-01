import { useEffect, useRef, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@/context/ThemeProvider'
import { AuthProvider } from '@/context/AuthProvider'
import { useAuth } from '@/context/AuthContext'
import { ReducedMotionProvider } from '@/experience/a11y/ReducedMotionProvider'
import { AppTooltipProvider } from '@/components/ui/Tooltip'

interface ProvidersProps {
  children: ReactNode
}

function AuthQueryCacheSync({ queryClient }: { queryClient: QueryClient }) {
  const { user } = useAuth()
  const prevUserIdRef = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    const nextUserId = user?.id ?? null
    if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== nextUserId) {
      void queryClient.cancelQueries()
      queryClient.clear()
    }
    prevUserIdRef.current = nextUserId
  }, [queryClient, user?.id])

  return null
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  )

  return (
    <ReducedMotionProvider>
      <ThemeProvider>
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <AppTooltipProvider delayDuration={300} skipDelayDuration={250}>
              <AuthQueryCacheSync queryClient={queryClient} />
              {children}
            </AppTooltipProvider>
          </QueryClientProvider>
        </AuthProvider>
      </ThemeProvider>
    </ReducedMotionProvider>
  )
}

export default Providers
