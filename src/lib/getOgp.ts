import { JSDOM } from 'jsdom'

import { getAmazonImageUrl, getAmazonShortUrl } from './amazon'
import { readCache, writeCache } from './cache'

export type OgpMeta = {
  title: string
  description: string
  image: string
  url: string
}

const trimTitle = (title: string) => title.trim()

const getImageUrl = (imageUrl: string, url: string) => {
  if (imageUrl.charAt(0) !== '/') return imageUrl
  const parsed = new URL(url)
  return `https://${parsed.hostname}${imageUrl}`
}

type HasImageURL = {
  'og:image:secure_url'?: string
  'og:image'?: string
}
const getOgpImageUrl = (mergedData: HasImageURL, encodedUri: string) => {
  const imageUrl =
    mergedData['og:image:secure_url'] ?? mergedData['og:image'] ?? ''
  return getImageUrl(imageUrl, encodedUri)
}

export type GetOgpOptions = {
  persistCache?: boolean
}

export const getOgp = async (
  url: string,
  options: GetOgpOptions = {}
): Promise<OgpMeta> => {
  const { persistCache = true } = options
  const isAmazon = url.includes('https://www.amazon.co.jp/')
  const encodedUri = encodeURI(isAmazon ? getAmazonShortUrl(url) ?? url : url)

  const cache = await readCache(encodedUri)
  if (cache) return cache

  const headers = { 'User-Agent': 'bot' }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10_000)
  let res: Response
  try {
    res = await fetch(encodedUri, { headers, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
  const html = await res.text()
  const dom = new JSDOM(html)
  const meta = isAmazon
    ? dom.window.document.body.querySelectorAll('meta')
    : dom.window.document.head.querySelectorAll('meta')

  const metaTags = Array.from(meta.values())
  const metaData = Object.fromEntries(
    metaTags
      .filter(element => element.name !== '')
      .map(element => [element.name, element.content])
  )
  const propertyData = Object.fromEntries(
    metaTags
      .filter(element => element.hasAttribute('property'))
      .map(element => [
        element.getAttribute('property')?.trim(),
        element.content
      ])
  )

  const mergedData = { ...metaData, ...propertyData }

  const ogpMeta: OgpMeta = {
    title: trimTitle(mergedData['og:title'] ?? mergedData.title ?? ''),
    description: mergedData['og:description'] ?? mergedData.description ?? '',
    image: isAmazon
      ? getAmazonImageUrl(encodedUri) ?? ''
      : getOgpImageUrl(mergedData, encodedUri),
    url: encodedUri
  }

  if (persistCache) {
    await writeCache(ogpMeta)
  }

  return ogpMeta
}
