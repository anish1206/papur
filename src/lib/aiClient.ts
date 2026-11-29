import { supabase } from './supabase'
import type { ContextCandidate } from './contextLoader'

export type AiProvider = 'gemini' | 'openai' | 'openai-compatible'

export interface AiSettings {
  provider: AiProvider
  baseUrl: string
  model: string
  hasApiKey: boolean
}

export interface AiSettingsDraft extends AiSettings {
  apiKey: string
}

export interface ProposedFileEdit {
  path: string
  content: string
}

export interface ParsedAiResponse {
  explanation: string
  edits: ProposedFileEdit[]
  rawReply: string
}

interface AiApiResponse {
  settings?: AiSettings
  reply?: string
  error?: string
}

async function requestAiApi(method: 'GET' | 'PUT' | 'POST', body?: unknown): Promise<AiApiResponse> {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session?.access_token) {
    throw new Error('Sign in to use the AI assistant.')
  }

  const res = await fetch('/api/ai', {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      Authorization: `Bearer ${session.access_token}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const data = (await res.json().catch(() => ({}))) as AiApiResponse
  if (!res.ok) {
    throw new Error(data.error || `AI relay error (${res.status})`)
  }
  return data
}

export async function loadAiSettings(): Promise<AiSettings> {
  const data = await requestAiApi('GET')
  if (!data.settings) throw new Error('AI settings response was incomplete.')
  return data.settings
}

export async function saveAiSettings(settings: AiSettingsDraft): Promise<AiSettings> {
  const data = await requestAiApi('PUT', settings)
  if (!data.settings) throw new Error('AI settings response was incomplete.')
  return data.settings
}

export async function callAiRelay(params: {
  mode: 'chat' | 'test-connection'
  settingsDraft?: AiSettingsDraft
  prompt?: string
  contextFiles?: ContextCandidate[]
  imagePaths?: string[]
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
}): Promise<string> {
  const {
    mode,
    settingsDraft,
    prompt = '',
    contextFiles = [],
    imagePaths = [],
    history = [],
  } = params
  const data = await requestAiApi('POST', {
    mode,
    ...(mode === 'test-connection' && settingsDraft
      ? {
          settingsDraft: {
            provider: settingsDraft.provider,
            baseUrl: settingsDraft.baseUrl,
            model: settingsDraft.model,
            apiKey: settingsDraft.apiKey,
          },
        }
      : {}),
    prompt,
    contextFiles,
    imagePaths,
    history,
  })
  return data.reply ?? ''
}

export function parseAiReply(rawReply: string): ParsedAiResponse {
  const jsonFence = rawReply.match(/```json\s*([\s\S]*?)```/i)
  const candidate = jsonFence ? jsonFence[1].trim() : rawReply.trim()

  try {
    const parsed = JSON.parse(candidate) as {
      explanation?: unknown
      edits?: Array<{ path?: unknown; content?: unknown }>
    }
    if (parsed && typeof parsed === 'object') {
      const explanation =
        typeof parsed.explanation === 'string' ? parsed.explanation : rawReply
      const edits = Array.isArray(parsed.edits)
        ? parsed.edits
            .filter(
              (e): e is { path: string; content: string } =>
                typeof e?.path === 'string' && typeof e?.content === 'string'
            )
            .map((e) => ({ path: e.path, content: e.content }))
        : []
      return { explanation, edits, rawReply }
    }
  } catch {
    // Plain prose reply with no structured edits.
  }

  return { explanation: rawReply, edits: [], rawReply }
}
