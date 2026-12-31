import react from '@vitejs/plugin-react'
import { chapters } from './src/course/index.ts'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'static-delivery',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_, bundle) {
          const shell = bundle['index.html']
          if (shell?.type !== 'asset' || typeof shell.source !== 'string') {
            this.error('Missing the built index HTML for lesson routes')
          }
          for (const { id, title } of chapters.flatMap(chapter => chapter.lessons)) {
            const escaped = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
            this.emitFile({
              type: 'asset',
              fileName: `lessons/${id}.html`,
              source: shell.source.replace(/<title>[^<]*<\/title>/, () => `<title>${escaped} · Hello Blood</title>`),
            })
          }

          // Wrangler matches headers by request path, including on 404 responses.
          const assets = Object.keys(bundle).filter(file => file.startsWith('assets/'))
          const headers = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8').trimEnd()
          if (assets.length + 1 > 100) this.error('Asset caching would exceed Wrangler’s 100 header rule limit')
          const cacheRules = assets.map(file => `/${file}\n  Cache-Control: public, max-age=31536000, immutable`)
          this.emitFile({
            type: 'asset',
            fileName: '_headers',
            source: [headers, ...cacheRules].join('\n\n') + '\n',
          })
        },
      },
    },
  ],
  server: { watch: { ignored: ['**/.lab/**'] } },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
  },
})
