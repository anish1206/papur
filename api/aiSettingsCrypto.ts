import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

export type AiProvider = 'gemini' | 'openai' | 'openai-compatible'

export interface StoredAiSettings {
  user_id: string
  provider: AiProvider
  base_url: string
  model: string
  encrypted_api_key: string
}

export interface PublicAiSettings {
  provider: AiProvider
  baseUrl: string
  model: string
  hasApiKey: boolean
}

export class AiSettingsConfigurationError extends Error {}
export class AiSettingsStorageError extends Error {}
export class MissingAiApiKeyError extends Error {}

const DEFAULT_SETTINGS: PublicAiSettings = {
  provider: 'gemini',
  baseUrl: '',
  model: 'gemini-2.5-flash',
  hasApiKey: false,
}

function getEncryptionKey(): Buffer {
  const encoded = process.env.AI_SETTINGS_ENCRYPTION_KEY
  if (!encoded) {
    throw new AiSettingsConfigurationError('AI settings encryption is not configured on the server.')
  }

  const key = Buffer.from(encoded, 'base64')
  if (key.length !== 32 || key.toString('base64') !== encoded) {
    throw new AiSettingsConfigurationError('AI settings encryption configuration is invalid.')
  }
  return key
}

export function encryptApiKey(apiKey: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(), iv)
  const ciphertext = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64')
}

export function decryptApiKey(encryptedApiKey: string): string {
  try {
    const data = Buffer.from(encryptedApiKey, 'base64')
    if (data.length < 29) throw new Error('Invalid encrypted key.')
    const decipher = createDecipheriv('aes-256-gcm', getEncryptionKey(), data.subarray(0, 12))
    decipher.setAuthTag(data.subarray(12, 28))
    return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8')
  } catch {
    throw new AiSettingsConfigurationError(
      'Saved API key could not be decrypted. Check the server encryption key.'
    )
  }
}

export function toPublicAiSettings(settings: StoredAiSettings | null): PublicAiSettings {
  if (!settings) return { ...DEFAULT_SETTINGS }
  return {
    provider: settings.provider,
    baseUrl: settings.base_url,
    model: settings.model,
    hasApiKey: Boolean(settings.encrypted_api_key),
  }
}
