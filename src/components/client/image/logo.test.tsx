import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'

import Logo from './logo'

test('Logo renders valid Imgur webp thumbnail URL with no-referrer policy', () => {
  const html = renderToString(<Logo width={36} height={36} />)

  expect(html).toContain('src="https://i.imgur.com/H2X0iCpm.webp"')
  expect(html).not.toContain('.pngm.webp')
  expect(html).toContain('referrerPolicy="no-referrer"')
})
