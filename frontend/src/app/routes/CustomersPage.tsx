import { lazy, Suspense } from 'react'
import { DATA_MODE } from '@/config/constants'
import { LoadingState } from '@/components/feedback/LoadingState'
import { CustomersDirectoryView } from '@/features/customers/components/CustomersDirectoryView'

const DemoCustomersPage = lazy(() =>
  import('./demo/DemoCustomersPage').then((m) => ({ default: m.DemoCustomersPage })),
)

export function CustomersPage() {
  if (DATA_MODE === 'api') {
    return <CustomersDirectoryView />
  }
  return (
    <Suspense fallback={<LoadingState message="Loading demo customer directory..." />}>
      <DemoCustomersPage />
    </Suspense>
  )
}

export default CustomersPage
