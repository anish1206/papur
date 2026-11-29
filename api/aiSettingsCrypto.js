export class AiSettingsConfigurationError extends Error {}
export class AiSettingsStorageError extends Error {}
export class MissingAiApiKeyError extends Error {}

const DEFAULT_SETTINGS = {
  provider: 'gemini',
  baseUrl: '',
  model: 'gemini-2.5-flash',
  hasApiKey: false,
}

function getEncryptionKey() {
  const encoded = process.env.AI_SETTINGS_ENCRYPTION_KEY
  if (!encoded) {
    throw new AiSettingsConfigurationError('AI settings encryption is not configured on the server.')
  }

  // Decode base64 → Uint8Array
  const decoded = atob(encoded)
  const key = new Uint8Array(decoded.length)
  for (let i = 0; i < decoded.length; i++) key[i] = decoded.charCodeAt(i)
  
  if (key.length !== 32 || btoa(String.fromCharCode(...key)) !== encoded) {
    throw new AiSettingsConfigurationError('AI settings encryption configuration is invalid.')
  }
  return key
}

function arrayToBase64(arr) {
  return btoa(String.fromCharCode(...arr))
}

function base64ToArray(base64) {
  const decoded = atob(base64)
  const arr = new Uint8Array(decoded.length)
  for (let i = 0; i < decoded.length; i++) arr[i] = decoded.charCodeAt(i)
  return arr
}

export async function encryptApiKey(apiKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    getEncryptionKey(),
    'AES-GCM',
    false,
    ['encrypt']
  )
  const plaintext = new TextEncoder().encode(apiKey)
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    keyMaterial,
    plaintext
  )
  // iv (12) + ciphertext (includes 16-byte auth tag at end)
  const combined = new Uint8Array(12 + ciphertext.byteLength)
  combined.set(iv, 0)
  combined.set(new Uint8Array(ciphertext), 12)
  return arrayToBase64(combined)
}

export async function decryptApiKey(encryptedApiKey) {
  try {
    const data = base64ToArray(encryptedApiKey)
    if (data.length < 29) throw new Error('Invalid encrypted key.')
    const iv = data.subarray(0, 12)
    const ciphertext = data.subarray(12)
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      getEncryptionKey(),
      'AES-GCM',
      false,
      ['decrypt']
    )
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      keyMaterial,
      ciphertext
    )
    return new TextDecoder().decode(plaintext)
  } catch {
    throw new AiSettingsConfigurationError(
      'Saved API key could not be decrypted. Check the server encryption key.'
    )
  }
}

export function toPublicAiSettings(settings) {
  if (!settings) return { ...DEFAULT_SETTINGS }
  return {
    provider: settings.provider,
    baseUrl: settings.base_url,
    model: settings.model,
    hasApiKey: Boolean(settings.encrypted_api_key),
  }
}
