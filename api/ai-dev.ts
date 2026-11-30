/**
 * Local dev shim — bridges Vite's Node.js IncomingMessage/ServerResponse
 * to the Web Request/Response interface expected by the Edge Function (api/ai.js).
 * Only loaded by vite.config.ts during `vite dev`. Never deployed to Vercel.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

// Dynamically import the Edge handler at runtime so Vite SSR can resolve it
async function loadHandler() {
  const require = createRequire(import.meta.url)
  // resolve relative to this file
  const handlerPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'ai.js')
  // Clear require cache so hot-reload works
  delete require.cache[handlerPath]
  return require(handlerPath)
}

export default async function devHandler(req: IncomingMessage, res: ServerResponse) {
  const url = `http://localhost${req.url ?? '/'}`

  // Collect request body
  const chunks: Buffer[] = []
  await new Promise<void>((resolve, reject) => {
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', resolve)
    req.on('error', reject)
  })
  const bodyBuf = chunks.length ? Buffer.concat(chunks) : undefined

  // Build Web Request
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) {
    if (v) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
  }

  const webReq = new Request(url, {
    method: req.method ?? 'GET',
    headers,
    body: bodyBuf?.length ? bodyBuf : undefined,
  })

  // Call the Edge handler
  const mod = await loadHandler()
  const handler = mod.default ?? mod
  const webRes: Response = await handler(webReq)

  // Stream Web Response back to Node ServerResponse
  res.statusCode = webRes.status
  webRes.headers.forEach((value: string, key: string) => res.setHeader(key, value))
  const resBody = await webRes.arrayBuffer()
  res.end(Buffer.from(resBody))
}
