import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test, { after } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
})
const { default: handler } = await vite.ssrLoadModule('/api/ai.ts')
after(() => vite.close())

const userId = 'c88e7e5d-97b8-4d61-8e17-d641b194a371'
const testApiKey = 'test-provider-secret'
const envNames = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'AI_SETTINGS_ENCRYPTION_KEY',
  'NODE_ENV',
]

function setup(t) {
  const previousEnv = Object.fromEntries(envNames.map((name) => [name, process.env[name]]))
  const previousFetch = globalThis.fetch
  process.env.SUPABASE_URL = 'https://papur-test.supabase.co'
  process.env.SUPABASE_ANON_KEY = 'test-anon-key'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
  process.env.AI_SETTINGS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')
  process.env.NODE_ENV = 'development'

  let storedRow = null
  let providerRequest = null
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input)
    if (url.endsWith('/auth/v1/user')) {
      return Response.json({ id: userId })
    }
    if (url.includes('/rest/v1/user_ai_settings')) {
      if (init.method === 'POST') {
        storedRow = JSON.parse(init.body)
        return new Response(null, { status: 204 })
      }
      if (init.method === 'DELETE') {
        storedRow = null
        return new Response(null, { status: 204 })
      }
      return Response.json(storedRow ? [storedRow] : [])
    }
    if (url.startsWith('https://generativelanguage.googleapis.com/')) {
      providerRequest = { url, init }
      return Response.json({
        candidates: [{ content: { parts: [{ text: 'OK' }] } }],
      })
    }
    throw new Error(`Unexpected fetch URL: ${url}`)
  }

  t.after(() => {
    globalThis.fetch = previousFetch
    for (const name of envNames) {
      if (previousEnv[name] === undefined) delete process.env[name]
      else process.env[name] = previousEnv[name]
    }
  })

  return {
    getStoredRow: () => storedRow,
    getProviderRequest: () => providerRequest,
  }
}

async function invoke(method, body) {
  const req = Readable.from(body === undefined ? [] : [JSON.stringify(body)])
  req.method = method
  req.headers = { authorization: 'Bearer test-session-token' }

  const chunks = []
  const res = {
    statusCode: 200,
    setHeader() {},
    end(chunk) {
      if (chunk !== undefined) chunks.push(Buffer.from(chunk))
    },
  }

  await handler(req, res)
  const text = Buffer.concat(chunks).toString('utf8')
  return { status: res.statusCode, body: text ? JSON.parse(text) : null }
}

test('saves settings encrypted and returns only safe metadata', async (t) => {
  const state = setup(t)
  const saved = await invoke('PUT', {
    provider: 'gemini',
    baseUrl: '',
    model: 'gemini-2.5-flash',
    apiKey: testApiKey,
  })

  assert.equal(saved.status, 200)
  assert.deepEqual(saved.body.settings, {
    provider: 'gemini',
    baseUrl: '',
    model: 'gemini-2.5-flash',
    hasApiKey: true,
  })
  assert.notEqual(state.getStoredRow().encrypted_api_key, testApiKey)
  assert.equal(JSON.stringify(saved.body).includes(testApiKey), false)
  assert.equal(JSON.stringify(state.getStoredRow()).includes(testApiKey), false)
})

test('loads saved metadata without returning the encrypted key', async (t) => {
  const state = setup(t)
  await invoke('PUT', {
    provider: 'gemini',
    baseUrl: '',
    model: 'gemini-2.5-flash',
    apiKey: testApiKey,
  })

  const loaded = await invoke('GET')

  assert.equal(loaded.status, 200)
  assert.deepEqual(loaded.body.settings, {
    provider: 'gemini',
    baseUrl: '',
    model: 'gemini-2.5-flash',
    hasApiKey: true,
  })
  assert.equal(JSON.stringify(loaded.body).includes(state.getStoredRow().encrypted_api_key), false)
})

test('preserves the saved key when updating settings with a blank key field', async (t) => {
  const state = setup(t)
  await invoke('PUT', {
    provider: 'gemini',
    baseUrl: '',
    model: 'gemini-2.5-flash',
    apiKey: testApiKey,
  })
  const originalCiphertext = state.getStoredRow().encrypted_api_key

  const updated = await invoke('PUT', {
    provider: 'openai',
    baseUrl: '',
    model: 'gpt-4o-mini',
    apiKey: '',
  })

  assert.equal(updated.status, 200)
  assert.equal(state.getStoredRow().encrypted_api_key, originalCiphertext)
  assert.equal(state.getStoredRow().provider, 'openai')
})

test('allows an HTTP OpenAI-compatible provider on the requested loopback address in development', async (t) => {
  setup(t)
  const saved = await invoke('PUT', {
    provider: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:31415/v1',
    model: 'local-model',
    apiKey: 'local-key',
  })

  assert.equal(saved.status, 200)
  assert.equal(saved.body.settings.baseUrl, 'http://127.0.0.1:31415/v1')
})

test('continues rejecting non-loopback HTTP custom provider URLs', async (t) => {
  setup(t)
  const saved = await invoke('PUT', {
    provider: 'openai-compatible',
    baseUrl: 'http://example.com/v1',
    model: 'local-model',
    apiKey: 'test-key',
  })

  assert.equal(saved.status, 400)
  assert.match(saved.body.error, /HTTPS/)
})

test('rejects the loopback HTTP provider outside development', async (t) => {
  setup(t)
  process.env.NODE_ENV = 'production'
  const saved = await invoke('PUT', {
    provider: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:31415/v1',
    model: 'local-model',
    apiKey: 'test-key',
  })

  assert.equal(saved.status, 400)
  assert.match(saved.body.error, /HTTPS/)
})

test('tests unsaved draft settings without saving them', async (t) => {
  const state = setup(t)
  await invoke('PUT', {
    provider: 'gemini',
    baseUrl: '',
    model: 'saved-model',
    apiKey: 'saved-provider-key',
  })
  const savedRow = state.getStoredRow()

  const reply = await invoke('POST', {
    mode: 'test-connection',
    settingsDraft: {
      provider: 'gemini',
      baseUrl: '',
      model: 'unsaved-model',
      apiKey: 'unsaved-provider-key',
    },
  })
  const providerRequest = state.getProviderRequest()

  assert.equal(reply.status, 200)
  assert.equal(providerRequest.init.headers['x-goog-api-key'], 'unsaved-provider-key')
  assert.match(providerRequest.url, /unsaved-model/)
  assert.deepEqual(state.getStoredRow(), savedRow)
})

test('uses the saved key server-side for AI requests without accepting it from the browser', async (t) => {
  const state = setup(t)
  await invoke('PUT', {
    provider: 'gemini',
    baseUrl: '',
    model: 'gemini-2.5-flash',
    apiKey: testApiKey,
  })

  const reply = await invoke('POST', { mode: 'test-connection' })
  const providerRequest = state.getProviderRequest()

  assert.equal(reply.status, 200)
  assert.equal(reply.body.reply, 'OK')
  assert.equal(providerRequest.init.headers['x-goog-api-key'], testApiKey)
  assert.equal(providerRequest.init.body.includes(testApiKey), false)
})
