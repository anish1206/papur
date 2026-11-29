import { useEffect, useState } from 'react'
import { computeLineDiff } from '@/lib/diff'

export interface PendingFileDiff {
  path: string
  beforeContent: string
  afterContent: string
  baseSha256: string | undefined
  isNewFile: boolean
}

interface DiffReviewModalProps {
  open: boolean
  explanation: string
  diffs: PendingFileDiff[]
  applying: boolean
  error: string | null
  dark?: boolean
  onAccept: () => Promise<void>
  onReject: () => void
}

export function DiffReviewModal({
  open,
  explanation,
  diffs,
  applying,
  error,
  dark = false,
  onAccept,
  onReject,
}: DiffReviewModalProps) {
  const [selectedPath, setSelectedPath] = useState<string>('')

  useEffect(() => {
    if (diffs.length > 0) {
      setSelectedPath(diffs[0].path)
    }
  }, [diffs])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !applying) onReject()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, applying, onReject])

  if (!open || diffs.length === 0) return null

  const activeDiff = diffs.find((d) => d.path === selectedPath) ?? diffs[0]
  const lines = computeLineDiff(activeDiff.beforeContent, activeDiff.afterContent)

  const d = dark
  const overlay    = d ? 'bg-black/60'           : 'bg-ink/30'
  const cardBg     = d ? 'bg-[#1a1b1e]'          : 'bg-surface'
  const border     = d ? 'border-[#2d2f36]'      : 'border-hairline'
  const headerBg   = d ? 'bg-[#141517]'          : 'bg-canvas-soft'
  const textPri    = d ? 'text-[#d4d4d8]'        : 'text-ink'
  const textMuted  = d ? 'text-[#6b7280]'        : 'text-ink-muted'
  const textSec    = d ? 'text-[#a1a1aa]'        : 'text-ink-secondary'
  const editorBg   = d ? 'bg-[#141517]'          : 'bg-surface'
  const sidebarBg  = d ? 'bg-[#141517]'          : 'bg-canvas-soft'
  const btnOutline = d
    ? 'bg-[#1f2024] hover:bg-[#2a2b30] text-[#d4d4d8] border-[#2d2f36]'
    : 'bg-surface hover:bg-canvas text-ink border-hairline'
  const addLineBg  = d ? 'bg-[#14301f]'          : 'bg-accent-green/10'
  const remLineBg  = d ? 'bg-[#301414]'          : 'bg-accent-orange/10'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diff-review-title"
      className={`fixed inset-0 z-50 ${overlay} flex items-center justify-center p-4`}
    >
      <div className={`w-full max-w-4xl max-h-[88vh] ${cardBg} rounded-xl elevation-2 border ${border} flex flex-col overflow-hidden`}>
        <div className={`px-6 py-4 border-b ${border} flex items-center justify-between gap-4`}>
          <div>
            <h2 id="diff-review-title" className={`type-heading-3 ${textPri}`}>
              Review proposed changes
            </h2>
            <p className={`type-caption ${textMuted} mt-0.5`}>
              Autosave is paused on affected files until you accept or reject.
            </p>
          </div>
          <span className={`type-caption ${textSec}`}>
            {diffs.length} {diffs.length === 1 ? 'file' : 'files'} affected
          </span>
        </div>

        {explanation && (
          <div className={`px-6 py-3 ${headerBg} border-b ${border} type-body-sm ${textSec}`}>
            {explanation}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className={`mx-6 mt-3 p-3 rounded-md border border-accent-orange ${headerBg} type-caption ${textPri}`}
          >
            {error}
          </div>
        )}

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {diffs.length > 1 && (
            <nav
              aria-label="Modified files"
              className={`w-52 shrink-0 border-r ${border} ${sidebarBg} p-2 overflow-y-auto`}
            >
              <ul className="space-y-1">
                {diffs.map((diff) => (
                  <li key={diff.path}>
                    <button
                      type="button"
                      onClick={() => setSelectedPath(diff.path)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-sm type-caption truncate cursor-pointer ${
                        diff.path === activeDiff.path
                          ? `${d ? 'bg-[#1f2024]' : 'bg-surface'} text-primary font-medium border ${border}`
                          : `${textPri} ${d ? 'hover:bg-[#1f2024]' : 'hover:bg-surface'}`
                      }`}
                    >
                      {diff.isNewFile ? `+ ${diff.path}` : diff.path}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className={`flex-1 overflow-auto p-4 font-mono text-xs ${editorBg}`}>
            <div className={`type-caption font-sans font-medium ${textMuted} mb-2`}>
              {activeDiff.path} {activeDiff.isNewFile ? '(new file)' : ''}
            </div>
            <div className={`border ${border} rounded-md overflow-hidden`}>
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-0.5 whitespace-pre-wrap break-all ${
                    line.type === 'add'
                      ? `${addLineBg} ${textPri}`
                      : line.type === 'remove'
                        ? `${remLineBg} ${textSec} line-through`
                        : textMuted
                  }`}
                >
                  <span className={`inline-block w-5 select-none ${d ? 'text-[#4b5563]' : 'text-ink-faint'}`}>
                    {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                  </span>
                  {line.text || ' '}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={`px-6 py-4 border-t ${border} ${headerBg} flex items-center justify-end gap-3`}>
          <button
            type="button"
            disabled={applying}
            onClick={onReject}
            className={`${btnOutline} type-button rounded-md border px-4 py-1.5 disabled:opacity-50 cursor-pointer`}
          >
            Reject
          </button>
          <button
            type="button"
            disabled={applying}
            onClick={onAccept}
            className="bg-primary hover:bg-primary-active text-on-primary type-button rounded-full px-5 py-1.5 disabled:opacity-50 cursor-pointer"
          >
            {applying ? 'Applying...' : 'Accept and save'}
          </button>
        </div>
      </div>
    </div>
  )
}
