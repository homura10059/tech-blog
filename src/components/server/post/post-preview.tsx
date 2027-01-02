import { formatPostDate } from '../../../lib/date'
import CoverImage from '../../client/image/cover-image'

type Props = {
  title: string
  coverImage: {
    url: string
  }
  date: string
  excerpt: string
  slug: string
  isDraft?: boolean
  previewUrl?: string
}

const PostPreview = ({
  title,
  coverImage,
  date,
  excerpt,
  slug,
  isDraft,
  previewUrl
}: Props) => {
  const href = previewUrl ?? `/posts/${slug}`
  const formattedDate = formatPostDate(date)
  return (
    <div>
      <div className="mb-5">
        <CoverImage
          slug={slug}
          href={href}
          title={title}
          src={coverImage.url}
        />
      </div>
      <h3 className="mb-3 flex flex-wrap items-center gap-2 text-3xl leading-snug">
        {isDraft && (
          <span className="rounded bg-amber-400 px-2 py-0.5 text-xs font-bold tracking-wide text-black">
            DRAFT
          </span>
        )}
        <a href={href} className="hover:underline">
          {title}
        </a>
      </h3>
      <div className="mb-4 text-lg">
        {date ? (
          <time dateTime={date}>{formattedDate}</time>
        ) : (
          <span>{formattedDate}</span>
        )}
      </div>
      <p className="text-lg leading-relaxed">{excerpt}</p>
    </div>
  )
}

export default PostPreview
