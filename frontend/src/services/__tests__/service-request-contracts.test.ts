import { beforeEach, describe, expect, it, vi } from 'vitest'
import { analyticsService } from '../analytics'
import { systemService } from '../system'
import { uploadsService } from '../uploads'
import { apiClient } from '@/lib/api-client'

vi.mock('@/lib/api-client', () => ({
  apiClient: vi.fn(),
}))

const mockedApiClient = vi.mocked(apiClient)

describe('service request contracts', () => {
  beforeEach(() => {
    mockedApiClient.mockReset()
    mockedApiClient.mockResolvedValue({})
  })

  it('builds encoded analytics query and customer URLs', () => {
    analyticsService.getSummary('high value')
    expect(mockedApiClient).toHaveBeenCalledWith('/api/v1/summary?segment=high+value')

    analyticsService.getCustomers({
      page: 2,
      pageSize: 25,
      q: 'A&B',
      segment: 'all',
      churnRisk: '',
      sort: 'predictedClv',
      dir: 'desc',
    })
    expect(mockedApiClient).toHaveBeenLastCalledWith(
      '/api/v1/customers?page=2&pageSize=25&q=A%26B&segment=all&sort=predictedClv&dir=desc',
    )

    analyticsService.getCustomer('customer/id')
    expect(mockedApiClient).toHaveBeenLastCalledWith('/api/v1/customers/customer%2Fid')
  })

  it('uses the expected public system endpoints and upload request options', () => {
    systemService.getHealth()
    expect(mockedApiClient).toHaveBeenCalledWith('/health', { skipAuth: true })
    systemService.getSystemInfo()
    expect(mockedApiClient).toHaveBeenCalledWith('/api/v1/system', { skipAuth: true })

    uploadsService.previewCsv('orders.csv', 'a,b\n1,2')
    expect(mockedApiClient).toHaveBeenLastCalledWith('/api/v1/uploads/preview', {
      method: 'POST',
      body: JSON.stringify({ filename: 'orders.csv', csvText: 'a,b\n1,2' }),
      timeoutMs: 60_000,
    })

    uploadsService.getJob('job/id')
    expect(mockedApiClient).toHaveBeenLastCalledWith('/api/v1/uploads/job%2Fid')
  })
})
