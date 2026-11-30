import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { AiSettings } from '@/lib/aiClient'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface AiPanelProps {
  settings: AiSettings
  settingsLoading: boolean
  messages: ChatMessage[]
  busy: boolean
  dark?: boolean
  onOpenSettings: () => void
  onSendPrompt: (prompt: string) => Promise<void>
}

const MIN_H = 44   // header only (collapsed feel)
const MAX_H = 520
const DEFAULT_H = 180

export function AiPanel({
  settings,
  settingsLoading,
  messages,
  busy,
  dark = false,
  onOpenSettings,
  onSendPrompt,
}: AiPanelProps) {
  const [input, setInput] = useState('')
  const [expanded, setExpanded] = useState(true)
  const [panelHeight, setPanelHeight] = useState(DEFAULT_H)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom whenever a new message arrives or thinking bubble appears
  useEffect(() => {
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 30)
  }, [messages.length, busy])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed || busy) return
    setInput('')
    await onSendPrompt(trimmed)
    // scroll to bottom after response
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  const startDrag = (e: React.MouseEvent) => {
    e.preventDefault()
    const startY = e.clientY
    const startH = panelHeight
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(MAX_H, Math.max(MIN_H, startH - (ev.clientY - startY)))
      setPanelHeight(next)
      if (next > MIN_H) setExpanded(true)
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const d = dark
  const panelBg    = d ? 'bg-[#141517]' : 'bg-canvas'
  const border     = d ? 'border-[#2d2f36]' : 'border-hairline'
  const headerBg   = d ? 'bg-[#1a1b1e]' : 'bg-canvas-soft'
  const labelClr   = d ? 'text-[#d4d4d8]' : 'text-ink'
  const mutedClr   = d ? 'text-[#6b7280]' : 'text-ink-muted'
  const handleClr  = d ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)'
  const gripClr    = d ? '#3a3b40' : '#d1d0ce'
  const userBubble = d ? 'bg-[#1f2024] text-[#d4d4d8] ml-8' : 'bg-canvas-soft text-ink ml-8'
  const aiBubble   = d ? 'bg-[#141517] border border-[#2d2f36] text-[#a1a1aa] mr-8' : 'bg-surface border border-hairline text-ink-secondary mr-8'
  const inputCls   = d
    ? 'flex-1 bg-[#1a1b1e] text-[#d4d4d8] type-body-sm rounded-xs border border-[#2d2f36] px-3 py-1.5 outline-none placeholder:text-[#4b5563]'
    : 'flex-1 bg-surface text-ink type-body-sm rounded-xs border border-hairline px-3 py-1.5'

  const height = expanded ? panelHeight : MIN_H

  return (
    <section
      aria-label="AI assistant"
      className={`${panelBg} border-t ${border} flex flex-col shrink-0`}
      style={{ height }}
    >
      {/* ── Drag handle ───────────────────────────────────────────── */}
      <div
        onMouseDown={startDrag}
        className="w-full flex justify-center items-center cursor-row-resize shrink-0 select-none"
        style={{ height: 10, background: handleClr }}
        title="Drag to resize AI panel"
        aria-hidden="true"
      >
        <div
          className="rounded-full"
          style={{ width: 32, height: 3, background: gripClr }}
        />
      </div>

      {/* ── Header ────────────────────────────────────────────────── */}
      <div className={`px-3 py-1.5 border-b ${border} ${headerBg} flex flex-wrap items-center justify-between gap-2 shrink-0`}>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse AI panel' : 'Expand AI panel'}
          className={`flex items-center gap-2 type-eyebrow ${labelClr} cursor-pointer`}
        >
          <span>AI</span>
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className={`w-3.5 h-3.5 ${mutedClr} shrink-0 transition-transform duration-150`}
            style={{ transform: expanded ? 'rotate(0deg)' : 'rotate(180deg)' }}
            fill="none"
          >
            <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          disabled={settingsLoading}
          onClick={onOpenSettings}
          className="type-caption text-primary hover:underline disabled:opacity-50 cursor-pointer"
        >
          {settingsLoading
            ? 'Loading AI settings...'
            : settings.hasApiKey
              ? `${settings.provider}: ${settings.model}`
              : 'Configure AI key'}
        </button>
      </div>

      {/* ── Body (only when expanded) ─────────────────────────────── */}
      {expanded && (
        <div className="flex flex-col flex-1 min-h-0 p-3 gap-2.5">
          {/* Messages — fills remaining space */}
          {(messages.length > 0 || busy) && (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`rounded-md px-3 py-2 type-caption ${msg.role === 'user' ? userBubble : aiBubble}`}
                >
                  <span className="font-semibold mr-1.5">
                    {msg.role === 'user' ? 'You:' : 'Assistant:'}
                  </span>
                  <span className="whitespace-pre-wrap">{msg.content}</span>
                </div>
              ))}
              {busy && (
                <div className={`rounded-md px-3 py-2 type-caption flex items-center gap-1.5 ${aiBubble}`}>
                  <span className={`font-semibold mr-0.5 ${mutedClr}`}>Assistant:</span>
                  <span className={`text-xs ${mutedClr}`}>Thinking</span>
                  <span className="flex items-center gap-0.5 ml-0.5">
                    {[0, 1, 2].map(i => (
                      <span
                        key={i}
                        className="inline-block w-1 h-1 rounded-full"
                        style={{
                          background: d ? '#6b7280' : '#a39e98',
                          animation: 'aiDotBounce 1.2s ease-in-out infinite',
                          animationDelay: `${i * 0.2}s`,
                        }}
                      />
                    ))}
                  </span>
                  <style>{`
                    @keyframes aiDotBounce {
                      0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
                      40%           { transform: translateY(-4px); opacity: 1; }
                    }
                  `}</style>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}

          {/* Input row — always at bottom */}
          <form onSubmit={handleSubmit} className="flex items-end gap-2 shrink-0">
            <label htmlFor="ai-prompt-input" className="sr-only">
              Ask AI to edit or explain your LaTeX
            </label>
            <textarea
              id="ai-prompt-input"
              rows={1}
              value={input}
              disabled={busy}
              autoComplete="off"
              onChange={(e) => {
                setInput(e.target.value)
                // Auto-grow: reset then set to scrollHeight
                e.target.style.height = 'auto'
                e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`
              }}
              onKeyDown={(e) => {
                // Enter submits, Shift+Enter adds newline
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSubmit(e as unknown as FormEvent)
                }
              }}
              placeholder={settings.hasApiKey ? 'Ask anything...' : 'Configure AI key first...'}
              className={`${inputCls} resize-none overflow-y-auto leading-relaxed`}
              style={{ minHeight: '36px', maxHeight: '160px' }}
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="bg-primary hover:bg-primary-active text-on-primary rounded-full p-2 disabled:opacity-50 cursor-pointer shrink-0 flex items-center justify-center"
            >
              {busy ? (
                // Spinner
                <svg viewBox="0 0 16 16" className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="8" cy="8" r="6" strokeOpacity="0.25" />
                  <path d="M14 8a6 6 0 0 0-6-6" strokeLinecap="round" />
                </svg>
              ) : (
                // Send arrow
                <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 8H2M9 3l5 5-5 5" />
                </svg>
              )}
            </button>
          </form>
        </div>
      )}
    </section>
  )
}
