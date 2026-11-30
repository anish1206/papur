import { useEffect, useState, type FormEvent } from 'react'
import {
  callAiRelay,
  type AiProvider,
  type AiSettings,
  type AiSettingsDraft,
} from '@/lib/aiClient'

interface AiSettingsModalProps {
  open: boolean
  settings: AiSettings
  settingsLoading: boolean
  settingsError: string | null
  dark?: boolean
  onSave: (next: AiSettingsDraft) => Promise<AiSettings>
  onClose: () => void
}

const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: 'gemini-1.5-flash',
  openai: 'gpt-4o-mini',
  'openai-compatible': 'gpt-4o-mini',
}

export function AiSettingsModal({
  open,
  settings,
  settingsLoading,
  settingsError,
  dark = false,
  onSave,
  onClose,
}: AiSettingsModalProps) {
  const [draft, setDraft] = useState<AiSettingsDraft>({ ...settings, apiKey: '' })
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    setDraft({ ...settings, apiKey: '' })
    setTestResult(null)
    setSaveError(null)
  }, [settings, settingsError, open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    setSaveError(null)
    try {
      const reply = await callAiRelay({ mode: 'test-connection', settingsDraft: draft })
      setTestResult({ ok: true, text: `Connected (${reply.slice(0, 40)})` })
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Connection test failed.',
      })
    } finally {
      setTesting(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setSaveError(null)
    try {
      await onSave(draft)
      onClose()
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save AI settings.')
    } finally {
      setSaving(false)
    }
  }

  const d = dark
  const overlay    = d ? 'bg-black/60'       : 'bg-ink/30'
  const cardBg     = d ? 'bg-[#1a1b1e]'     : 'bg-surface'
  const border     = d ? 'border-[#2d2f36]'  : 'border-hairline'
  const textPri    = d ? 'text-[#d4d4d8]'   : 'text-ink'
  const textMuted  = d ? 'text-[#6b7280]'   : 'text-ink-muted'
  const textSec    = d ? 'text-[#a1a1aa]'   : 'text-ink-secondary'
  const inputCls   = d
    ? 'w-full bg-[#141517] text-[#d4d4d8] type-body-sm rounded-xs border border-[#2d2f36] px-3 py-2 outline-none focus:border-primary'
    : 'w-full bg-surface text-ink type-body-sm rounded-xs border border-hairline px-3 py-2'
  const btnOutline = d
    ? 'bg-[#1f2024] hover:bg-[#2a2b30] text-[#d4d4d8] border border-[#2d2f36]'
    : 'bg-surface hover:bg-canvas-soft text-ink border border-hairline'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
      className={`fixed inset-0 z-50 ${overlay} flex items-center justify-center p-4`}
    >
      <div className={`w-full max-w-md ${cardBg} rounded-xl elevation-2 p-6 border ${border}`}>
        <div className="flex items-center justify-between mb-3">
          <h2 id="ai-settings-title" className={`type-heading-3 ${textPri}`}>
            AI settings
          </h2>
          <button
            type="button"
            disabled={saving || testing || settingsLoading}
            onClick={onClose}
            className={`type-caption ${textMuted} hover:${textPri} disabled:opacity-50 cursor-pointer`}
          >
            Close
          </button>
        </div>

        <p className={`type-caption ${textMuted} mb-4`}>
          Saved API keys are encrypted on the server and are not returned to the browser. Usage is
          billed directly to your provider account.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
          {settingsLoading && (
            <div role="status" className={`type-caption ${textMuted}`}>
              Loading saved AI settings...
            </div>
          )}

          <div>
            <label htmlFor="ai-provider" className={`block type-caption ${textSec} mb-1`}>
              Provider
            </label>
            <select
              id="ai-provider"
              disabled={settingsLoading || saving || testing}
              value={draft.provider}
              onChange={(e) => {
                const provider = e.target.value as AiProvider
                setDraft((prev) => ({
                  ...prev,
                  provider,
                  model: DEFAULT_MODELS[provider],
                }))
              }}
              className={inputCls}
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
              <option value="openai-compatible">OpenAI-compatible (custom endpoint)</option>
            </select>
          </div>

          {draft.provider === 'openai-compatible' && (
            <div>
              <label htmlFor="ai-base-url" className={`block type-caption ${textSec} mb-1`}>
                Base URL
              </label>
              <input
                id="ai-base-url"
                type="text"
                required
                disabled={settingsLoading || saving || testing}
                autoComplete="off"
                placeholder="https://api.example.com/v1"
                value={draft.baseUrl}
                onChange={(e) => setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))}
                className={inputCls}
              />
            </div>
          )}

          <div>
            <label htmlFor="ai-model" className={`block type-caption ${textSec} mb-1`}>
              Model identifier
            </label>
            {draft.provider === 'openai-compatible' ? (
              <input
                id="ai-model"
                type="text"
                disabled={settingsLoading || saving || testing}
                autoComplete="off"
                placeholder="(optional)"
                value={draft.model}
                onChange={(e) => setDraft((prev) => ({ ...prev, model: e.target.value }))}
                className={inputCls}
              />
            ) : (
              <input
                id="ai-model"
                type="text"
                required
                disabled={settingsLoading || saving || testing}
                autoComplete="off"
                placeholder="gemini-2.5-flash"
                value={draft.model}
                onChange={(e) => setDraft((prev) => ({ ...prev, model: e.target.value }))}
                className={inputCls}
              />
            )}
          </div>

          <div>
            <label htmlFor="ai-key" className={`block type-caption ${textSec} mb-1`}>
              Provider API key
            </label>
            <input
              id="ai-key"
              type="password"
              required={!settings.hasApiKey}
              disabled={settingsLoading || saving || testing}
              autoComplete="new-password"
              placeholder={
                settings.hasApiKey ? 'Saved key. Leave blank to keep it.' : 'Paste your API key'
              }
              value={draft.apiKey}
              onChange={(e) => setDraft((prev) => ({ ...prev, apiKey: e.target.value }))}
              className={inputCls}
            />
          </div>

          {(settingsError || saveError) && (
            <div
              role="alert"
              className={`p-2.5 rounded-md border border-accent-orange ${textPri} type-caption`}
            >
              {saveError ?? settingsError}
            </div>
          )}

          {testResult && (
            <div
              role="status"
              className={`p-2.5 rounded-md border type-caption ${
                testResult.ok
                  ? `border-accent-green ${textPri}`
                  : `border-accent-orange ${textPri}`
              }`}
            >
              {testResult.text}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={
                settingsLoading ||
                testing ||
                saving ||
                (!draft.apiKey && !settings.hasApiKey) ||
                (draft.provider !== 'openai-compatible' && !draft.model)
              }
              onClick={handleTest}
              className={`${btnOutline} type-button rounded-md px-3.5 py-1.5 disabled:opacity-50 cursor-pointer`}
            >
              {testing ? 'Testing...' : 'Test connection'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={settingsLoading || saving || testing}
                onClick={onClose}
                className={`type-button ${textMuted} px-3 py-1.5 cursor-pointer`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={settingsLoading || saving || testing}
                className="bg-primary hover:bg-primary-active text-on-primary type-button rounded-full px-5 py-1.5 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
