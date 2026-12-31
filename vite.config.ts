import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'root-favicon',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/favicon.svg') {
            res.setHeader('Content-Type', 'image/svg+xml')
            res.end(readFileSync(resolve('favicon.svg')))
            return
          }
          next()
        })
      },
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'favicon.svg',
          source: readFileSync(resolve('favicon.svg')),
        })
      },
    },
  ],
  publicDir: false,
})
