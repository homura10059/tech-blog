import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { MicroCmsTypedListContent, Post } from '../lib/micro-cms-client'

const mockGetAllMicroCmsContents = vi.fn()
const mockGetMicroCmsContentById = vi.fn()
const mockGetDraftContentsMetadata = vi.fn()

vi.mock('../lib/micro-cms-client', () => ({
  getAllMicroCmsContents: mockGetAllMicroCmsContents,
  getMicroCmsContentById: mockGetMicroCmsContentById,
  getDraftContentsMetadata: mockGetDraftContentsMetadata
}))

const makeCmsPost = (
  overrides: Partial<MicroCmsTypedListContent<Post>>
): MicroCmsTypedListContent<Post> => ({
  id: 'post-1',
  createdAt: '2024-01-08T00:00:00.000Z',
  updatedAt: '2024-01-08T00:00:00.000Z',
  publishedAt: '2024-01-08T11:41:34.345Z',
  revisedAt: '2024-01-08T11:41:34.345Z',
  slug: '2024-01-08-1',
  title: 'Sample Post',
  eyecatch: 'https://i.imgur.com/bM0eCRR',
  aspectRatio: ['16/9'],
  excerpt: 'Sample excerpt',
  content: 'Hello world',
  series: null,
  tags: [],
  ...overrides
})

beforeEach(() => {
  vi.resetModules()
  mockGetAllMicroCmsContents.mockReset()
  mockGetMicroCmsContentById.mockReset()
  mockGetDraftContentsMetadata.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

test('intoPostData preserves unique MicroCMS id alongside slug', async () => {
  const { intoPostData } = await import('./posts')

  const postA = await intoPostData(
    makeCmsPost({ id: 'yp37rliqf', slug: '2024-01-08-1', title: 'Post B' })
  )
  const postB = await intoPostData(
    makeCmsPost({ id: '1t-3zk_kohv', slug: '2024-01-08-1', title: 'Post A' })
  )

  expect(postA.id).toBe('yp37rliqf')
  expect(postB.id).toBe('1t-3zk_kohv')
  expect(postA.slug).toBe('2024-01-08-1')
  expect(postB.slug).toBe('2024-01-08-1')
})

test('getPostSlugs deduplicates repeated slugs while getAllPostData keeps distinct ids', async () => {
  mockGetAllMicroCmsContents.mockResolvedValue([
    makeCmsPost({ id: 'yp37rliqf', slug: '2024-01-08-1', title: 'Post B' }),
    makeCmsPost({ id: '1t-3zk_kohv', slug: '2024-01-08-1', title: 'Post A' }),
    makeCmsPost({ id: 'tqz4szcc4jg', slug: '2026-03-28', title: 'Latest' })
  ])

  const { getAllPostData, getPostSlugs } = await import('./posts')
  const posts = await getAllPostData()
  const slugs = await getPostSlugs()

  expect(posts.map(p => p.id)).toEqual([
    'yp37rliqf',
    '1t-3zk_kohv',
    'tqz4szcc4jg'
  ])
  expect(slugs).toEqual(['2024-01-08-1', '2026-03-28'])
})

test('intoPostData defensively fills missing fields on incomplete drafts', async () => {
  const { intoPostData } = await import('./posts')

  const draft = await intoPostData(
    {
      id: 'draft-empty',
      createdAt: '',
      updatedAt: ''
    },
    { isDraft: true, previewUrl: '/preview?contentId=draft-empty&draftKey=k' }
  )

  expect(draft.id).toBe('draft-empty')
  expect(draft.slug).toBe('draft-empty')
  expect(draft.title).toBe('(無題の下書き)')
  expect(draft.date).toBe('')
  expect(draft.coverImage).toEqual({ url: '', aspectRatio: undefined })
  expect(draft.ogImage).toEqual({ url: '' })
  expect(draft.excerpt).toBe('')
  expect(draft.content).toMatch(/<body>\s*<\/body>/)
  expect(draft.tags).toEqual([])
  expect(draft.series).toBeNull()
  expect(draft.isDraft).toBe(true)
  expect(draft.previewUrl).toBe('/preview?contentId=draft-empty&draftKey=k')
})

test('getPostDataByDraftKey fetches content with draftKey and sets previewUrl', async () => {
  mockGetMicroCmsContentById.mockResolvedValue(
    makeCmsPost({
      id: 'draft-99',
      slug: undefined,
      publishedAt: undefined,
      title: 'WIP Post'
    })
  )

  const { getPostDataByDraftKey } = await import('./posts')
  const post = await getPostDataByDraftKey('draft-99', 'dk-value')

  expect(mockGetMicroCmsContentById).toHaveBeenCalledWith(
    'posts',
    'draft-99',
    'dk-value'
  )
  expect(post.isDraft).toBe(true)
  expect(post.previewUrl).toBe('/preview?contentId=draft-99&draftKey=dk-value')
  expect(post.slug).toBe('draft-99')
})

test('getAllPostDataWithDrafts skips management API by default in test/prod', async () => {
  mockGetAllMicroCmsContents.mockResolvedValue([
    makeCmsPost({ id: 'pub-1', title: 'Published 1' })
  ])

  const { getAllPostDataWithDrafts } = await import('./posts')
  const posts = await getAllPostDataWithDrafts()

  expect(mockGetDraftContentsMetadata).not.toHaveBeenCalled()
  expect(posts.map(p => p.id)).toEqual(['pub-1'])
})

test('getAllPostDataWithDrafts returns published posts when management metadata is empty', async () => {
  mockGetAllMicroCmsContents.mockResolvedValue([
    makeCmsPost({ id: 'pub-1', title: 'Published 1' })
  ])
  mockGetDraftContentsMetadata.mockResolvedValue([])

  const { getAllPostDataWithDrafts } = await import('./posts')
  const posts = await getAllPostDataWithDrafts({ enableDrafts: true })

  expect(mockGetDraftContentsMetadata).toHaveBeenCalledWith('posts')
  expect(posts.map(p => p.id)).toEqual(['pub-1'])
})

test('getAllPostDataWithDrafts merges drafts and replaces published duplicate by id', async () => {
  mockGetAllMicroCmsContents.mockResolvedValue([
    makeCmsPost({
      id: 'pub-and-draft',
      title: 'Old Published Title',
      publishedAt: '2025-12-01T00:00:00.000Z'
    }),
    makeCmsPost({
      id: 'pub-only',
      title: 'Published Only',
      publishedAt: '2025-11-01T00:00:00.000Z'
    })
  ])
  mockGetDraftContentsMetadata.mockResolvedValue([
    {
      id: 'draft-only',
      draftKey: 'dk-1',
      status: ['DRAFT'],
      updatedAt: '2026-01-05T00:00:00.000Z',
      publishedAt: null
    },
    {
      id: 'pub-and-draft',
      draftKey: 'dk-2',
      status: ['PUBLISH', 'DRAFT'],
      updatedAt: '2026-01-06T00:00:00.000Z',
      publishedAt: '2025-12-01T00:00:00.000Z'
    }
  ])
  mockGetMicroCmsContentById
    .mockResolvedValueOnce(
      makeCmsPost({
        id: 'draft-only',
        title: 'Unpublished Draft',
        publishedAt: undefined,
        revisedAt: undefined,
        updatedAt: '2026-01-05T00:00:00.000Z'
      })
    )
    .mockResolvedValueOnce(
      makeCmsPost({
        id: 'pub-and-draft',
        title: 'Updated Draft Title',
        publishedAt: '2025-12-01T00:00:00.000Z',
        revisedAt: '2026-01-06T00:00:00.000Z'
      })
    )

  const { getAllPostDataWithDrafts } = await import('./posts')
  const posts = await getAllPostDataWithDrafts({ enableDrafts: true })

  expect(posts.map(p => p.id)).toEqual([
    'draft-only',
    'pub-and-draft',
    'pub-only'
  ])
  expect(posts[0].isDraft).toBe(true)
  expect(posts[0].previewUrl).toBe(
    '/preview?contentId=draft-only&draftKey=dk-1'
  )
  expect(posts[1].isDraft).toBe(true)
  expect(posts[1].title).toBe('Updated Draft Title')
  expect(posts[1].previewUrl).toBe(
    '/preview?contentId=pub-and-draft&draftKey=dk-2'
  )
  expect(posts[2].isDraft).toBeUndefined()
})

test('getAllPostDataWithDrafts warns without leaking draftKey when a single draft fetch fails', async () => {
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  mockGetAllMicroCmsContents.mockResolvedValue([
    makeCmsPost({ id: 'pub-1', title: 'Published 1' })
  ])
  mockGetDraftContentsMetadata.mockResolvedValue([
    {
      id: 'draft-ok',
      draftKey: 'ok-key',
      status: ['DRAFT'],
      updatedAt: '2026-01-05T00:00:00.000Z',
      publishedAt: null
    },
    {
      id: 'draft-fail',
      draftKey: 'very-secret-key',
      status: ['DRAFT'],
      updatedAt: '2026-01-04T00:00:00.000Z',
      publishedAt: null
    }
  ])
  mockGetMicroCmsContentById
    .mockResolvedValueOnce(
      makeCmsPost({
        id: 'draft-ok',
        title: 'Loaded Draft',
        publishedAt: undefined,
        updatedAt: '2026-01-05T00:00:00.000Z'
      })
    )
    .mockRejectedValueOnce(new Error('HTTP 404'))

  const { getAllPostDataWithDrafts } = await import('./posts')
  const posts = await getAllPostDataWithDrafts({ enableDrafts: true })

  expect(posts.map(p => p.id)).toEqual(['draft-ok', 'pub-1'])
  expect(warnSpy).toHaveBeenCalledTimes(1)
  expect(warnSpy.mock.calls[0].join(' ')).toContain('draft-fail')
  expect(warnSpy.mock.calls[0].join(' ')).not.toContain('very-secret-key')
})
