import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'

import NavLinks from './nav-links'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('NavLinks highlights Blog for /posts and /posts/ consistently on SSR and CSR', () => {
  const ssrPosts = renderToString(<NavLinks currentPath="/posts" />)
  const ssrPostsSlash = renderToString(<NavLinks currentPath="/posts/" />)

  expect(ssrPosts).toBe(ssrPostsSlash)
  expect(ssrPosts).toContain('href="/posts" class="bg-gray-900 text-white')
  expect(ssrPosts).toContain('aria-current="page"')

  vi.stubGlobal('window', { location: { pathname: '/posts/' } })
  const csrPosts = renderToString(<NavLinks currentPath="/posts" />)
  expect(csrPosts).toBe(ssrPosts)
})

test('NavLinks without currentPath renders identically on SSR and initial CSR render', () => {
  const ssrHtml = renderToString(<NavLinks />)

  vi.stubGlobal('window', { location: { pathname: '/posts' } })
  const csrInitialHtml = renderToString(<NavLinks />)

  expect(csrInitialHtml).toBe(ssrHtml)
  expect(csrInitialHtml).not.toContain('aria-current="page"')
})
