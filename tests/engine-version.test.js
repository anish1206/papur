import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const workerClient = readFileSync(
  new URL('../src/features/compile/latexWorker.ts', import.meta.url),
  'utf8'
)
const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
const vercelConfig = JSON.parse(
  readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')
)

test('routes package requests to the TeX Live version compatible with the bundled 2020 format', () => {
  assert.match(workerClient, /\/api\/texlive2020\//)
  assert.match(viteConfig, /['"]\/api\/texlive2020['"]\s*:\s*\{[\s\S]*?target:\s*['"]https:\/\/texlive\.texlyre\.org['"]/)
  assert.doesNotMatch(viteConfig, /texlive2026\.texlyre\.org/)

  const packageRewrite = vercelConfig.rewrites.find((rewrite) =>
    rewrite.source.startsWith('/api/texlive2020/')
  )
  assert.ok(packageRewrite)
  assert.match(packageRewrite.destination, /^https:\/\/texlive\.texlyre\.org\//)
  assert.doesNotMatch(packageRewrite.destination, /texlive2026\.texlyre\.org/)
})
