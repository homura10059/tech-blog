import { beforeEach, expect, test, vi } from 'vitest'

import type { MicroCmsTypedListContent, Post } from '../lib/micro-cms-client'

const mockGetAllMicroCmsContents = vi.fn()

vi.mock('../lib/micro-cms-client', () => ({
  getAllMicroCmsContents: mockGetAllMicroCmsContents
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
