import { CustomersDirectoryView } from '@/features/customers/components/CustomersDirectoryView'
import { MOCK_CUSTOMERS } from '@/features/customers/mockData'

export function DemoCustomersPage() {
  return <CustomersDirectoryView initialCustomers={MOCK_CUSTOMERS} />
}

export default DemoCustomersPage
