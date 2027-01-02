import { type MicroCMSListContent, createClient } from 'microcms-js-sdk'

const SERVICE_DOMAIN = 'homura-tech-blog'
const MANAGEMENT_API_LIMIT = 100
const MANAGEMENT_API_MAX_PAGES = 50
const REQUEST_TIMEOUT_MS = 10_000

export class MicroCmsApiError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'MicroCmsApiError'
    this.status = status
  }
}

const getMicroCmsApiKey = (): string | undefined => {
  const value =
    import.meta.env?.MICRO_CMS_API_KEY || process.env.MICRO_CMS_API_KEY
  return value || undefined
}

const getMicroCmsManagementApiKey = (): string | undefined => {
  const value =
    import.meta.env?.MICRO_CMS_MANAGEMENT_API_KEY ||
    process.env.MICRO_CMS_MANAGEMENT_API_KEY
  return value || undefined
}

let cachedClientKey: string | undefined
let cachedClient: ReturnType<typeof createClient> | undefined

const getContentClient = () => {
  const apiKey = getMicroCmsApiKey()
  if (!apiKey) {
    throw new MicroCmsApiError('MICRO_CMS_API_KEY is not set', 500)
  }
  if (!cachedClient || cachedClientKey !== apiKey) {
    cachedClient = createClient({
      serviceDomain: SERVICE_DOMAIN,
      apiKey
    })
    cachedClientKey = apiKey
  }
  return cachedClient
}

const extractHttpStatus = (error: unknown): number | undefined => {
  if (error instanceof MicroCmsApiError) return error.status
  if (error instanceof Error) {
    const match = error.message.match(/response status:\s*(\d{3})/i)
    if (match) return Number(match[1])
  }
  return undefined
}

export const getAllMicroCmsContents = async <T>(
  endpoint: string,
  offset = 0,
  limit = 100
): Promise<MicroCmsTypedListContent<T>[]> => {
  const { contents, totalCount } = await getContentClient().getList<T>({
    endpoint,
    queries: { offset, limit, orders: '-publishedAt' }
  })

  if (contents.length === 0 || offset + contents.length >= totalCount) {
    return contents
  }
  const nextRes = await getAllMicroCmsContents<T>(
    endpoint,
    offset + contents.length,
    limit
  )
  return [...contents, ...nextRes]
}

export const getMicroCmsContentById = async <T>(
  endpoint: string,
  contentId: string,
  draftKey?: string
): Promise<MicroCmsTypedListContent<T>> => {
  try {
    return await getContentClient().getListDetail<T>({
      endpoint,
      contentId,
      queries: draftKey ? { draftKey } : undefined
    })
  } catch (error) {
    if (error instanceof MicroCmsApiError) throw error
    const status = extractHttpStatus(error)
    throw new MicroCmsApiError(
      status
        ? `Failed to fetch content from microCMS (HTTP ${status})`
        : 'Failed to fetch content from microCMS',
      status
    )
  }
}

export type DraftContentMeta = {
  id: string
  draftKey: string
  status: string[]
  updatedAt: string
  publishedAt: string | null
}

type ManagementContentItem = {
  id?: unknown
  draftKey?: unknown
  status?: unknown
  updatedAt?: unknown
  publishedAt?: unknown
}

type ManagementListResponse = {
  contents?: ManagementContentItem[]
  totalCount?: number
}

const normalizeStatusList = (status: unknown): string[] => {
  if (Array.isArray(status)) {
    return status.filter((value): value is string => typeof value === 'string')
  }
  if (typeof status === 'string' && status.length > 0) {
    return [status]
  }
  return []
}

const isDraftItem = (
  item: ManagementContentItem
): item is {
  id: string
  draftKey: string
  status: string[] | string
  updatedAt?: string
  publishedAt?: string | null
} => {
  if (typeof item.id !== 'string' || item.id.trim().length === 0) return false
  if (typeof item.draftKey !== 'string' || item.draftKey.trim().length === 0) {
    return false
  }
  const statuses = normalizeStatusList(item.status)
  return statuses.some(status => status.toUpperCase().includes('DRAFT'))
}

export const getDraftContentsMetadata = async (
  endpoint: string
): Promise<DraftContentMeta[]> => {
  const managementApiKey = getMicroCmsManagementApiKey()
  if (!managementApiKey) {
    return []
  }

  const drafts: DraftContentMeta[] = []
  let offset = 0

  for (let page = 0; page < MANAGEMENT_API_MAX_PAGES; page++) {
    const url = `https://${SERVICE_DOMAIN}.microcms-management.io/api/v1/contents/${encodeURIComponent(
      endpoint
    )}?limit=${MANAGEMENT_API_LIMIT}&offset=${offset}`

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    let res: Response
    try {
      res = await fetch(url, {
        method: 'GET',
        headers: {
          'X-MICROCMS-API-KEY': managementApiKey
        },
        signal: controller.signal
      })
    } catch {
      console.warn(
        '[microCMS draft preview] Management API request failed; falling back to published posts.'
      )
      return []
    } finally {
      clearTimeout(timer)
    }

    if (!res.ok) {
      console.warn(
        `[microCMS draft preview] Management API returned HTTP ${res.status}; falling back to published posts.`
      )
      return []
    }

    let data: ManagementListResponse
    try {
      data = (await res.json()) as ManagementListResponse
    } catch {
      console.warn(
        '[microCMS draft preview] Management API returned invalid JSON; falling back to published posts.'
      )
      return []
    }

    const contents = Array.isArray(data.contents) ? data.contents : []
    for (const item of contents) {
      if (!isDraftItem(item)) continue
      drafts.push({
        id: item.id,
        draftKey: item.draftKey,
        status: normalizeStatusList(item.status),
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : '',
        publishedAt:
          typeof item.publishedAt === 'string' ? item.publishedAt : null
      })
    }

    const totalCount =
      typeof data.totalCount === 'number' ? data.totalCount : contents.length
    if (contents.length === 0 || offset + contents.length >= totalCount) {
      break
    }
    offset += contents.length
  }

  return drafts
}

export type MicroCmsTypedListContent<T> = T & MicroCMSListContent

export type Series = {
  title: string
}
export type Tag = {
  title: string
}

export type Post = {
  slug: string
  title: string
  eyecatch: string
  aspectRatio: string[]
  excerpt: string
  content: string
  series: MicroCmsTypedListContent<Series> | null
  tags: MicroCmsTypedListContent<Tag>[]
}
