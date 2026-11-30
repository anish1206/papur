import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createReadStream } from 'node:fs'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

const bundledTexliveAssets = new Map([
  [
    '/swiftlatex/texlive/pdftex.map',
    {
      file: resolve(__dirname, 'public/swiftlatex/texlive/pdftex.map'),
      fileId: 'pdftex.map',
    },
  ],
  [
    '/swiftlatex/texlive/swiftlatexpdftex.fmt',
    {
      file: resolve(__dirname, 'public/swiftlatex/texlive/swiftlatexpdftex.fmt'),
      fileId: 'swiftlatexpdftex.fmt',
    },
  ],
])

const serveBundledTexliveAssets: Plugin = {
  name: 'serve-bundled-texlive-assets',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const requestPath = (req.url ?? '/').split('?', 1)[0]
      if (requestPath === '/api/ai') {
        void server
          .ssrLoadModule(resolve(__dirname, 'api/ai-dev.ts'), { fixStacktrace: true })
          .then(({ default: handler }) => handler(req, res))
          .catch(next)
        return
      }

      const asset = bundledTexliveAssets.get(requestPath)
      if (!asset) {
        next()
        return
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.statusCode = 405
        res.end()
        return
      }

      res.setHeader('Content-Type', 'application/octet-stream')
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      res.setHeader('fileid', asset.fileId)
      if (req.method === 'HEAD') {
        res.end()
        return
      }

      const stream = createReadStream(asset.file)
      stream.on('error', next)
      stream.pipe(res)
    })
  },
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of [
    'SUPABASE_URL',
    'SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'AI_SETTINGS_ENCRYPTION_KEY',
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_ANON_KEY',
  ]) {
    if (process.env[key] === undefined && env[key] !== undefined) {
      process.env[key] = env[key]
    }
  }

  return {
    plugins: [serveBundledTexliveAssets, react(), tailwindcss()],
    resolve: {
      alias: { '@': resolve(__dirname, 'src') },
    },
    worker: {
      format: 'es',
    },
    server: {
      proxy: {
        '/api/texlive2020': {
          target: 'https://texlive.texlyre.org',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/texlive2020/, ''),
        },
      },
    },
  }
})
