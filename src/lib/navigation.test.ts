import { expect, test } from 'vitest'

import { NAVIGATIONS } from './constants'
import { isCurrentNav, normalizePathname } from './navigation'

test.each([
  { input: '', expected: '' },
  { input: '/', expected: '/' },
  { input: '///', expected: '/' },
  { input: '/posts', expected: '/posts' },
  { input: '/posts/', expected: '/posts' },
  { input: '/posts///', expected: '/posts' },
  { input: '/about/privacy_policy/', expected: '/about/privacy_policy' }
])('normalizePathname($input) -> $expected', ({ input, expected }) => {
  expect(normalizePathname(input)).toBe(expected)
})

test.each([
  { pathname: '/posts', navIndex: 0, expected: true },
  { pathname: '/posts/', navIndex: 0, expected: true },
  { pathname: '/', navIndex: 0, expected: false },
  { pathname: '', navIndex: 0, expected: false },
  { pathname: '/posts/2026-03-28', navIndex: 0, expected: false },
  { pathname: '/profile', navIndex: 1, expected: true },
  { pathname: '/profile/', navIndex: 1, expected: true },
  { pathname: '/about', navIndex: 2, expected: true },
  { pathname: '/about/', navIndex: 2, expected: true },
  { pathname: '/about/disclaimer', navIndex: 2, expected: false }
])(
  'isCurrentNav($pathname, NAVIGATIONS[$navIndex]) -> $expected',
  ({ pathname, navIndex, expected }) => {
    expect(isCurrentNav(pathname, NAVIGATIONS[navIndex])).toBe(expected)
  }
)

test('isCurrentNav matches asCurrent entries after normalization', () => {
  const nav = { name: 'Blog', href: '/posts', asCurrent: ['/tags/'] }
  expect(isCurrentNav('/tags/abc123', nav)).toBe(true)
  expect(isCurrentNav('/series/abc123', nav)).toBe(false)
})
