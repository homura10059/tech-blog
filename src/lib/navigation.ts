import type { Nav } from './constants'

export const normalizePathname = (pathname: string): string => {
  if (!pathname) return ''
  if (pathname === '/') return '/'
  return pathname.replace(/\/+$/, '') || '/'
}

export const isCurrentNav = (pathname: string, nav: Nav): boolean => {
  const normalizedPath = normalizePathname(pathname)
  if (!normalizedPath) return false
  const normalizedHref = normalizePathname(nav.href)
  return (
    normalizedPath === normalizedHref ||
    nav.asCurrent.some(path => {
      const normalizedTarget = normalizePathname(path)
      return (
        normalizedTarget !== '' && normalizedPath.includes(normalizedTarget)
      )
    })
  )
}
