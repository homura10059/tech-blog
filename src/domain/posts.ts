import markdownToHtml from '../lib/markdownToHtml'
import {
  type MicroCmsTypedListContent,
  type Post,
  type Series,
  type Tag,
  getAllMicroCmsContents,
  getDraftContentsMetadata,
  getMicroCmsContentById
} from '../lib/micro-cms-client'

const DEV_CACHE_TTL_MS = 5_000

export const getPostSlugs = async (): Promise<string[]> => {
  const allPosts = await getAllPostData()
  return Array.from(new Set(allPosts.map(post => post.slug)))
}

export type PostData = {
  id: string
  slug: string
  title: string
  date: string
  coverImage: {
    url: string
    aspectRatio?: string
  }
  excerpt: string
  ogImage: {
    url: string
  }
  content: string
  tags: {
    title: string
    hash: string
  }[]
  series: {
    title: string
    hash: string
  } | null
  isDraft?: boolean
  previewUrl?: string
}

export const buildDraftPreviewUrl = (
  contentId: string,
  draftKey: string
): string => {
  const params = new URLSearchParams({ contentId, draftKey })
  return `/preview?${params.toString()}`
}

export const isLocalDraftPreviewEnabled = (): boolean =>
  import.meta.env?.DEV === true &&
  import.meta.env?.PROD !== true &&
  import.meta.env?.MODE !== 'production' &&
  import.meta.env?.MODE !== 'test' &&
  import.meta.env?.VITEST !== true &&
  process.env.VITEST !== 'true' &&
  process.env.NODE_ENV !== 'production'

export const getPostDataBySlug = async (slug: string): Promise<PostData> => {
  const allPosts = await getAllPostData()
  return allPosts.filter(post => post.slug === slug)[0]
}

const intoTags = (
  tags: MicroCmsTypedListContent<Tag>[] | null | undefined
): PostData['tags'] => {
  if (!Array.isArray(tags)) return []
  return tags.map(tag => ({
    title: tag.title,
    hash: tag.id
  }))
}

const intoSeries = (
  series: MicroCmsTypedListContent<Series> | null | undefined
): PostData['series'] => {
  if (!series) return null
  return {
    title: series.title,
    hash: series.id
  }
}

export const intoPostData = async (
  post: MicroCmsTypedListContent<Partial<Post>>,
  options?: { isDraft?: boolean; previewUrl?: string }
): Promise<PostData> => {
  const eyecatch = post.eyecatch ?? ''
  const isDraft = options?.isDraft === true
  const data: PostData = {
    id: post.id,
    slug: post.slug || post.id,
    title: post.title?.trim() ? post.title : isDraft ? '(無題の下書き)' : '',
    date:
      post.publishedAt ??
      post.revisedAt ??
      post.updatedAt ??
      post.createdAt ??
      '',
    coverImage: {
      url: eyecatch,
      aspectRatio: Array.isArray(post.aspectRatio)
        ? post.aspectRatio[0]
        : undefined
    },
    excerpt: post.excerpt ?? '',
    ogImage: {
      url: eyecatch ? `${eyecatch}m.jpeg` : ''
    },
    content: await markdownToHtml(post.content || ''),
    tags: intoTags(post.tags),
    series: intoSeries(post.series)
  }

  if (isDraft) {
    data.isDraft = true
  }
  if (options?.previewUrl) {
    data.previewUrl = options.previewUrl
  }

  return data
}

let postDataCache: PostData[] | null = null
let postDataCachedAt = 0

export const getAllPostData = async (): Promise<PostData[]> => {
  const useShortTtl = isLocalDraftPreviewEnabled()
  if (
    postDataCache &&
    (!useShortTtl || Date.now() - postDataCachedAt < DEV_CACHE_TTL_MS)
  ) {
    return postDataCache
  }
  const contents = await getAllMicroCmsContents<Post>('posts')
  postDataCache = await Promise.all(contents.map(post => intoPostData(post)))
  postDataCachedAt = Date.now()
  return postDataCache
}

export const getPostDataByDraftKey = async (
  contentId: string,
  draftKey: string
): Promise<PostData> => {
  const post = await getMicroCmsContentById<Partial<Post>>(
    'posts',
    contentId,
    draftKey
  )
  return intoPostData(post, {
    isDraft: true,
    previewUrl: buildDraftPreviewUrl(contentId, draftKey)
  })
}

export const getAllPostDataWithDrafts = async (options?: {
  enableDrafts?: boolean
}): Promise<PostData[]> => {
  const draftsEnabled = options?.enableDrafts ?? isLocalDraftPreviewEnabled()
  const publishedPosts = await getAllPostData()

  if (!draftsEnabled) {
    return publishedPosts
  }

  const draftMetas = await getDraftContentsMetadata('posts')
  if (draftMetas.length === 0) {
    return publishedPosts
  }

  const results = await Promise.allSettled(
    draftMetas.map(meta => getPostDataByDraftKey(meta.id, meta.draftKey))
  )

  const draftPosts: PostData[] = []
  for (const [index, result] of results.entries()) {
    if (result.status === 'fulfilled') {
      draftPosts.push(result.value)
    } else {
      console.warn(
        `[microCMS draft preview] Failed to load draft content id=${draftMetas[index].id}.`
      )
    }
  }

  if (draftPosts.length === 0) {
    return publishedPosts
  }

  draftPosts.sort((a, b) => b.date.localeCompare(a.date))
  const draftIds = new Set(draftPosts.map(post => post.id))
  const remainingPublished = publishedPosts.filter(
    post => !draftIds.has(post.id)
  )

  return [...draftPosts, ...remainingPublished]
}
