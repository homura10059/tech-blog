import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import tailwind from '@astrojs/tailwind'
import sitemap from '@astrojs/sitemap'

const localDraftPreview = () => ({
  name: 'local-draft-preview',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev') {
        injectRoute({
          pattern: '/preview',
          entryPoint: './src/preview/draft-preview.astro'
        })
      }
    }
  }
})

export default defineConfig({
  site: 'https://tech-blog.homura10059.dev',
  integrations: [
    react(),
    tailwind({ applyBaseStyles: false }),
    sitemap(),
    localDraftPreview()
  ],
  output: 'static',
  build: { concurrency: 4 }
})
