/**
 * Returns the appropriate Imgur CDN URL for the given source and viewport width.
 */
export const getImgurUrl = (
  src: string | null | undefined,
  width: number
): string => {
  if (!src) return ''
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return src
  }
  if (url.hostname !== 'i.imgur.com') return src
  const basePath = url.pathname.replace(/\.[^/.]+$/, '')
  if (!basePath || basePath === '/') return src
  const suffix = width >= 1024 ? 'h' : width >= 640 ? 'l' : 'm'
  url.pathname = `${basePath}${suffix}.webp`
  return url.toString()
}
