'use client'

import cx from 'classnames'

import { getImgurUrl } from '../../../lib/image-loader'

type Props = {
  title: string
  src: string
  slug?: string
  href?: string
  isHero?: boolean
}

const CoverImage = ({ title, src, slug, href, isHero }: Props) => {
  const height = isHero ? 'clamp(200px,50vw,1000px)' : 'clamp(200px,30vw,500px)'
  const imgSrc = getImgurUrl(src, isHero ? 1200 : 640)
  const linkHref = href ?? (slug ? `/posts/${slug}` : undefined)
  const image = (
    <figure
      style={{ position: 'relative', height: `${height}` }}
      className={cx('relative shadow-sm w-full overflow-hidden', {
        'hover:shadow-lg transition-shadow duration-200': linkHref
      })}
    >
      {imgSrc ? (
        <img
          src={imgSrc}
          alt={title}
          style={{ objectFit: 'cover', width: '100%', height: '100%' }}
          loading={isHero ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
        />
      ) : (
        <div
          aria-label={title}
          className="flex h-full w-full items-center justify-center bg-background-light/20 text-sm text-surface/70"
        >
          No Cover Image
        </div>
      )}
    </figure>
  )
  return (
    <div className="sm:mx-0">
      {linkHref ? <a href={linkHref}>{image}</a> : image}
    </div>
  )
}

export default CoverImage
