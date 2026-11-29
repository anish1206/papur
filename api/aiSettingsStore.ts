import { z } from 'zod'
import {
  AiSettingsConfigurationError,
  AiSettingsStorageError,
  encryptApiKey,
  MissingAiApiKeyError,
  type AiProvider,
  type StoredAiSettings,
} from './aiSettingsCrypto.js'

const StoredSettingsSchema = z.object({
  user_id: z.string().uuid(),
  provider: z.enum(['gemini', 'openai', 'openai-compatible']),
  base_url: z.string(),
  model: z.string(),
  encrypted_api_key: z.string(),
})

function getStorageConfig(): { url: string; serviceKey: string } {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  if (!url || !serviceKey) {
    throw new AiSettingsConfigurationError(
      'Secure AI settings storage is not configured on the server.'
    )
  }
  return { url: url.replace(/\/+$/, ''), serviceKey }
}

async function requestSettings(
  userId: string,
  init: RequestInit = {},
  select?: string
): Promise<Response> {
  const { url, serviceKey } = getStorageConfig()
  const query = new URLSearchParams()
  if (init.method !== 'POST') query.set('user_id', `eq.${userId}`)
  if (select) query.set('select', select)
  if (init.method === 'POST') query.set('on_conflict', 'user_id')
  const headers = new Headers(init.headers)
  headers.set('apikey', serviceKey)
  headers.set('Authorization', `Bearer ${serviceKey}`)
  if (init.body) headers.set('Content-Type', 'application/json')
  const response = await fetch(`${url}/rest/v1/user_ai_settings?${query}`, {
    ...init,
    headers,
    redirect: 'error',
  })

  if (!response.ok) {
    await response.body?.cancel()
    throw new AiSettingsStorageError('Unable to access secure AI settings storage.')
  }
  return response
}

export async function loadUserAiSettings(userId: string): Promise<StoredAiSettings | null> {
  const response = await requestSettings(
    userId,
    { method: 'GET' },
    'user_id,provider,base_url,model,encrypted_api_key'
  )
  const rows = z.array(StoredSettingsSchema).max(1).parse(await response.json())
  return rows[0] ?? null
}

export async function saveUserAiSettings(
  userId: string,
  settings: {
    provider: AiProvider
    baseUrl: string
    model: string
    apiKey?: string
  },
  existing: StoredAiSettings | null
): Promise<StoredAiSettings> {
  const providedKey = settings.apiKey
  const encryptedApiKey =
    providedKey && providedKey.trim()
      ? encryptApiKey(providedKey)
      : existing?.encrypted_api_key

  if (!encryptedApiKey) {
    throw new MissingAiApiKeyError('Enter an API key before saving these settings.')
  }

  const row: StoredAiSettings = {
    user_id: userId,
    provider: settings.provider,
    base_url: settings.baseUrl,
    model: settings.model,
    encrypted_api_key: encryptedApiKey,
  }

  await requestSettings(
    userId,
    {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(row),
    },
  )
  return row
}
