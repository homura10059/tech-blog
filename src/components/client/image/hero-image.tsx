'use client'

import { formatPostDate } from '../../../lib/date'
import { getImgurUrl } from '../../../lib/image-loader'

type Props = {
  title: string
  coverImage: {
    url: string
    aspectRatio?: string
  }
  date: string
  description?: string
  isDraft?: boolean
}

const HeroImage = ({
  title,
  coverImage,
  date,
  description,
  isDraft
}: Props) => {
  const imgSrc = getImgurUrl(coverImage.url, 1200)
  const formattedDate = formatPostDate(date)
  return (
    <div className="relative">
      <figure className="relative h-screen">
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={title}
            style={{ objectFit: 'cover', width: '100%', height: '100%' }}
            loading="eager"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div
            aria-label={title}
            className="h-full w-full bg-background-light/20"
          />
        )}
      </figure>
      <div className="absolute inset-0 flex items-center bg-black/40 p-1 md:p-6">
        <div className="flex grow flex-col">
          {isDraft && (
            <div className="mb-3 flex justify-center">
              <span className="rounded bg-amber-400 px-3 py-1 text-xs font-bold tracking-wide text-black">
                DRAFT
              </span>
            </div>
          )}
          <h1 className="text-center text-3xl font-bold leading-tight tracking-tighter md:text-5xl md:leading-none lg:text-6xl">
            {title}
          </h1>
          <p className="mt-2 text-center md:mt-4 md:text-2xl">
            {date ? (
              <time dateTime={date}>{formattedDate}</time>
            ) : (
              <span>{formattedDate}</span>
            )}
          </p>
          {description && (
            <p className="mt-2 text-center md:mt-4 md:text-2xl">
              {description}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default HeroImage
