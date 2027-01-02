'use client'

import type { PostData } from '../../../domain/posts'
import { formatPostDate } from '../../../lib/date'
import { getImgurUrl } from '../../../lib/image-loader'

const PostCard = ({
  title,
  coverImage,
  date,
  slug,
  tags,
  isDraft,
  previewUrl
}: PostData) => {
  const imgSrc = getImgurUrl(coverImage.url, 640)
  const href = previewUrl ?? `/posts/${slug}`
  const formattedDate = formatPostDate(date)
  return (
    <div className="relative mb-4 block break-inside-avoid">
      <a href={href}>
        <figure
          style={{
            position: 'relative',
            aspectRatio: coverImage.aspectRatio ?? '4/3'
          }}
          className="w-full rounded-md overflow-hidden"
        >
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={title}
              style={{ objectFit: 'cover', width: '100%', height: '100%' }}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div
              aria-label={title}
              className="flex h-full w-full items-center justify-center bg-background-light/20 text-xs text-surface/70"
            >
              No Cover Image
            </div>
          )}
        </figure>
        <div className="absolute inset-0 flex flex-col bg-black/40 p-2">
          <div className="">
            {isDraft && (
              <span className="mb-1 inline-block rounded bg-amber-400 px-1.5 py-0.5 text-xs font-bold tracking-wide text-black">
                DRAFT
              </span>
            )}
            <h1 className="mb-1 text-xl font-bold">{title}</h1>
            {date ? (
              <time dateTime={date}>{formattedDate}</time>
            ) : (
              <span>{formattedDate}</span>
            )}
          </div>
          <div className="mt-auto flex flex-wrap gap-1">
            {tags.map(tag => (
              <span
                key={tag.hash}
                className="rounded-md bg-white/60 px-2 text-black"
              >
                #{tag.title}
              </span>
            ))}
          </div>
        </div>
      </a>
    </div>
  )
}

type Props = {
  posts: PostData[]
}

const PostCards = ({ posts }: Props) => {
  return (
    <div className="columns-1 p-4 md:columns-2 lg:columns-3 xl:columns-4">
      {posts.map(post => (
        <PostCard {...post} key={post.id} />
      ))}
    </div>
  )
}

export default PostCards
