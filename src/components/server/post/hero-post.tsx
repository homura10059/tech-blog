import HeroImage from '../../client/image/hero-image'

type Props = {
  title: string
  coverImage: {
    url: string
  }
  date: string
  description: string
  slug: string
  isDraft?: boolean
  previewUrl?: string
}

const HeroPost = ({
  title,
  coverImage,
  date,
  description,
  slug,
  isDraft,
  previewUrl
}: Props) => {
  const href = previewUrl ?? `/posts/${slug}`
  return (
    <section className="p-2">
      <h2 className="m-2 text-5xl font-bold leading-tight tracking-tighter md:text-7xl">
        Latest Post
      </h2>
      <a href={href}>
        <HeroImage
          title={title}
          coverImage={coverImage}
          date={date}
          description={description}
          isDraft={isDraft}
        />
      </a>
    </section>
  )
}

export default HeroPost
