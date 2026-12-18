import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/config/constants'
import { analyticsService } from '../analytics'
import { systemService } from '../system'
import { uploadsService } from '../uploads'
import { apiClient } from '@/lib/api-client'
import { getSupabase } from '@/lib/supabase'

vi.mock('@/lib/api-client', () => ({
  apiClient: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  getSupabase: vi.fn(async () => null),
}))

const mockedApiClient = vi.mocked(apiClient)
const mockedGetSupabase = vi.mocked(getSupabase)

describe('service request contracts', () => {
  beforeEach(() => {
    mockedApiClient.mockReset()
    mockedApiClient.mockResolvedValue({})
    mockedGetSupabase.mockReset()
    mockedGetSupabase.mockResolvedValue(null)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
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

  it('downloads filtered customer CSV data and revokes its temporary URL', async () => {
    const createObjectURL = vi.fn((blob: Blob | MediaSource) =>
      blob instanceof Blob ? 'blob:customers' : 'blob:media',
    )
    const revokeObjectURL = vi.fn()
    class StubbedURL extends URL {
      static override createObjectURL(_object: Blob | MediaSource): string {
        return createObjectURL(_object)
      }

      static override revokeObjectURL(url: string): void {
        revokeObjectURL(url)
      }
    }

    const fetchMock = vi.fn(async () => new Response('id,name\n1,Ada', { status: 200 }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    vi.stubGlobal('URL', StubbedURL)
    vi.stubGlobal('fetch', fetchMock)

    await analyticsService.downloadDatasetCustomersCsv('dataset/1', {
      segment: 'VIP cohort',
      churnRisk: 'high',
    })

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_BASE_URL}/api/v1/datasets/dataset%2F1/export/customers.csv?segment=VIP+cohort&churnRisk=high`,
      { headers: {} },
    )
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:customers')
  })

  it('reports an export response error without creating a download URL', async () => {
    const createObjectURL = vi.fn((blob: Blob | MediaSource) =>
      blob instanceof Blob ? 'blob:customers' : 'blob:media',
    )
    class StubbedURL extends URL {
      static override createObjectURL(object: Blob | MediaSource): string {
        return createObjectURL(object)
      }

      static override revokeObjectURL(): void {}
    }
    vi.stubGlobal('URL', StubbedURL)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 500 })),
    )

    await expect(analyticsService.downloadDatasetCustomersCsv('dataset-1')).rejects.toThrow(
      'Export failed (500).',
    )
    expect(createObjectURL).not.toHaveBeenCalled()
  })
})
