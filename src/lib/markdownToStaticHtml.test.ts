import { beforeEach, expect, test, vi } from 'vitest'

const mockGetOgp = vi.fn()

vi.mock('./getOgp', () => ({
  getOgp: mockGetOgp
}))

beforeEach(() => {
  mockGetOgp.mockReset()
})

test('processHtmlEmbeds forwards persistCache: false when persistOgpCache is false', async () => {
  mockGetOgp.mockResolvedValue({
    title: 'Example',
    description: 'Desc',
    image: '',
    url: 'https://example.com/article'
  })

  const { processHtmlEmbeds } = await import('./markdownToStaticHtml')
  const result = await processHtmlEmbeds(
    '<p><a href="https://example.com/article">https://example.com/article</a></p>',
    { persistOgpCache: false }
  )

  expect(mockGetOgp).toHaveBeenCalledWith('https://example.com/article', {
    persistCache: false
  })
  expect(result).toContain('Example')
})
