import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const mockGetList = vi.fn()
const mockGetListDetail = vi.fn()
const mockCreateClient = vi.fn(() => ({
  getList: mockGetList,
  getListDetail: mockGetListDetail
}))

vi.mock('microcms-js-sdk', () => ({
  createClient: mockCreateClient
}))

const originalApiKey = process.env.MICRO_CMS_API_KEY
const originalManagementKey = process.env.MICRO_CMS_MANAGEMENT_API_KEY

beforeEach(() => {
  vi.resetModules()
  mockGetList.mockReset()
  mockGetListDetail.mockReset()
  mockCreateClient.mockClear()
  process.env.MICRO_CMS_API_KEY = 'test-content-key'
  Reflect.deleteProperty(process.env, 'MICRO_CMS_MANAGEMENT_API_KEY')
})

afterEach(() => {
  if (originalApiKey === undefined) {
    Reflect.deleteProperty(process.env, 'MICRO_CMS_API_KEY')
  } else {
    process.env.MICRO_CMS_API_KEY = originalApiKey
  }
  if (originalManagementKey === undefined) {
    Reflect.deleteProperty(process.env, 'MICRO_CMS_MANAGEMENT_API_KEY')
  } else {
    process.env.MICRO_CMS_MANAGEMENT_API_KEY = originalManagementKey
  }
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('getMicroCmsContentById passes draftKey query param to getListDetail', async () => {
  mockGetListDetail.mockResolvedValue({
    id: 'draft-1',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    title: 'Draft Title'
  })

  const { getMicroCmsContentById } = await import('./micro-cms-client')
  const result = await getMicroCmsContentById('posts', 'draft-1', 'secret-key')

  expect(result.id).toBe('draft-1')
  expect(mockGetListDetail).toHaveBeenCalledWith({
    endpoint: 'posts',
    contentId: 'draft-1',
    queries: { draftKey: 'secret-key' }
  })
})

test('getMicroCmsContentById maps HTTP status without leaking draftKey or API key', async () => {
  mockGetListDetail.mockRejectedValue(
    new Error(
      'fetch API response status: 404\n  message is `not found secret-draft-key test-content-key`'
    )
  )

  const { MicroCmsApiError, getMicroCmsContentById } = await import(
    './micro-cms-client'
  )

  try {
    await getMicroCmsContentById('posts', 'missing-id', 'secret-draft-key')
    throw new Error('Expected error to be thrown')
  } catch (error) {
    expect(error).toBeInstanceOf(MicroCmsApiError)
    expect((error as InstanceType<typeof MicroCmsApiError>).status).toBe(404)
    expect((error as Error).message).not.toContain('secret-draft-key')
    expect((error as Error).message).not.toContain('test-content-key')
  }
})

test('getDraftContentsMetadata returns empty array without fetching when key is unset', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)

  const { getDraftContentsMetadata } = await import('./micro-cms-client')
  const drafts = await getDraftContentsMetadata('posts')

  expect(drafts).toEqual([])
  expect(fetchMock).not.toHaveBeenCalled()
})

test('getDraftContentsMetadata paginates with GET and selects unpublished and active draft revisions', async () => {
  process.env.MICRO_CMS_MANAGEMENT_API_KEY = 'test-mgmt-key'

  const firstPageContents = Array.from({ length: 100 }, (_, index) => {
    if (index === 0) {
      return {
        id: 'draft-only',
        draftKey: 'dk-1',
        status: ['DRAFT'],
        updatedAt: '2026-01-02T00:00:00.000Z',
        publishedAt: null
      }
    }
    if (index === 1) {
      return {
        id: 'pub-and-draft',
        draftKey: 'dk-2',
        status: ['PUBLISH', 'DRAFT'],
        updatedAt: '2026-01-03T00:00:00.000Z',
        publishedAt: '2025-12-01T00:00:00.000Z'
      }
    }
    return {
      id: `pub-${index}`,
      draftKey: null,
      status: ['PUBLISH'],
      updatedAt: '2025-01-01T00:00:00.000Z',
      publishedAt: '2025-01-01T00:00:00.000Z'
    }
  })

  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          contents: firstPageContents,
          totalCount: 102
        })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          contents: [
            {
              id: 'pub-with-draft-str',
              draftKey: 'dk-3',
              status: 'PUBLISH_AND_DRAFT',
              updatedAt: '2026-01-04T00:00:00.000Z',
              publishedAt: '2025-11-01T00:00:00.000Z'
            },
            {
              id: 'closed-item',
              draftKey: 'dk-4',
              status: ['CLOSED'],
              updatedAt: '2025-10-01T00:00:00.000Z',
              publishedAt: '2025-09-01T00:00:00.000Z'
            }
          ],
          totalCount: 102
        })
    })

  vi.stubGlobal('fetch', fetchMock)

  const { getDraftContentsMetadata } = await import('./micro-cms-client')
  const drafts = await getDraftContentsMetadata('posts')

  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(fetchMock).toHaveBeenNthCalledWith(
    1,
    'https://homura-tech-blog.microcms-management.io/api/v1/contents/posts?limit=100&offset=0',
    expect.objectContaining({
      method: 'GET',
      headers: { 'X-MICROCMS-API-KEY': 'test-mgmt-key' }
    })
  )
  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    'https://homura-tech-blog.microcms-management.io/api/v1/contents/posts?limit=100&offset=100',
    expect.objectContaining({
      method: 'GET',
      headers: { 'X-MICROCMS-API-KEY': 'test-mgmt-key' }
    })
  )
  expect(drafts.map(d => d.id)).toEqual([
    'draft-only',
    'pub-and-draft',
    'pub-with-draft-str'
  ])
})

test.each([401, 403, 500])(
  'getDraftContentsMetadata falls back safely without leaking key on HTTP %i',
  async status => {
    process.env.MICRO_CMS_MANAGEMENT_API_KEY = 'super-secret-mgmt-key'
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status
      })
    )

    const { getDraftContentsMetadata } = await import('./micro-cms-client')
    const drafts = await getDraftContentsMetadata('posts')

    expect(drafts).toEqual([])
    expect(warnSpy).toHaveBeenCalledTimes(1)
    expect(warnSpy.mock.calls[0].join(' ')).toContain(`HTTP ${status}`)
    expect(warnSpy.mock.calls[0].join(' ')).not.toContain(
      'super-secret-mgmt-key'
    )
  }
)

test('getDraftContentsMetadata falls back safely on network error', async () => {
  process.env.MICRO_CMS_MANAGEMENT_API_KEY = 'super-secret-mgmt-key'
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('network down super-secret-mgmt-key'))
  )

  const { getDraftContentsMetadata } = await import('./micro-cms-client')
  const drafts = await getDraftContentsMetadata('posts')

  expect(drafts).toEqual([])
  expect(warnSpy).toHaveBeenCalledTimes(1)
  expect(warnSpy.mock.calls[0].join(' ')).not.toContain('super-secret-mgmt-key')
})
