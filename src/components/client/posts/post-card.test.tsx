import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'

import { mockedPost } from './__mocks__/post'
import PostCards from './post-card'

afterEach(() => {
  vi.restoreAllMocks()
})

test('PostCards renders posts sharing a duplicate slug without React key warnings', () => {
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  const posts = [
    {
      ...mockedPost,
      id: 'yp37rliqf',
      slug: '2024-01-08-1',
      title: 'Lucas Number'
    },
    {
      ...mockedPost,
      id: '1t-3zk_kohv',
      slug: '2024-01-08-1',
      title: 'Fairness'
    }
  ]

  const html = renderToString(<PostCards posts={posts} />)

  expect(html).toContain('Lucas Number')
  expect(html).toContain('Fairness')
  expect(errorSpy).not.toHaveBeenCalled()
})

test('PostCards renders draft post safely with DRAFT badge, previewUrl, fallback date, and no empty img src', () => {
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  const posts = [
    {
      ...mockedPost,
      id: 'draft-1',
      slug: 'draft-1',
      title: 'Draft Title',
      date: '',
      coverImage: { url: '' },
      isDraft: true,
      previewUrl: '/preview?contentId=draft-1&draftKey=dk-1'
    }
  ]

  const html = renderToString(<PostCards posts={posts} />)

  expect(html).toContain('DRAFT')
  expect(html).toContain('href="/preview?contentId=draft-1&amp;draftKey=dk-1"')
  expect(html).toContain('未公開')
  expect(html).not.toContain('<img src=""')
  expect(html).toContain('No Cover Image')
  expect(errorSpy).not.toHaveBeenCalled()
})
