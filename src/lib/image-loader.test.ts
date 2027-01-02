import { expect, test } from 'vitest'

import { getImgurUrl } from './image-loader'

test.each([
  {
    name: 'replaces .png extension for Logo small width',
    src: 'https://i.imgur.com/H2X0iCp.png',
    width: 36,
    expected: 'https://i.imgur.com/H2X0iCpm.webp'
  },
  {
    name: 'replaces .webp extension for MainVisual desktop width',
    src: 'https://i.imgur.com/A81alGu.webp',
    width: 1200,
    expected: 'https://i.imgur.com/A81alGuh.webp'
  },
  {
    name: 'replaces uppercase .JPG extension for medium width',
    src: 'https://i.imgur.com/4xPTo1B.JPG',
    width: 640,
    expected: 'https://i.imgur.com/4xPTo1Bl.webp'
  },
  {
    name: 'appends h.webp for extensionless Imgur URL at width >= 1024',
    src: 'https://i.imgur.com/sUGwLjX',
    width: 1024,
    expected: 'https://i.imgur.com/sUGwLjXh.webp'
  },
  {
    name: 'appends l.webp for extensionless Imgur URL at width 640..1023',
    src: 'https://i.imgur.com/sUGwLjX',
    width: 640,
    expected: 'https://i.imgur.com/sUGwLjXl.webp'
  },
  {
    name: 'appends m.webp for extensionless Imgur URL at width < 640',
    src: 'https://i.imgur.com/sUGwLjX',
    width: 639,
    expected: 'https://i.imgur.com/sUGwLjXm.webp'
  },
  {
    name: 'returns non-Imgur URL unchanged',
    src: 'https://example.com/photo.png',
    width: 1200,
    expected: 'https://example.com/photo.png'
  },
  {
    name: 'ignores Imgur URL embedded in another host query string',
    src: 'https://example.com/?next=https://i.imgur.com/H2X0iCp.png',
    width: 36,
    expected: 'https://example.com/?next=https://i.imgur.com/H2X0iCp.png'
  },
  {
    name: 'returns relative path unchanged',
    src: '/favicon/favicon-32x32.png',
    width: 36,
    expected: '/favicon/favicon-32x32.png'
  },
  {
    name: 'returns empty string unchanged',
    src: '',
    width: 36,
    expected: ''
  },
  {
    name: 'returns empty string for undefined',
    src: undefined,
    width: 36,
    expected: ''
  },
  {
    name: 'returns empty string for null',
    src: null,
    width: 36,
    expected: ''
  }
])('getImgurUrl: $name', ({ src, width, expected }) => {
  expect(getImgurUrl(src, width)).toBe(expected)
})
