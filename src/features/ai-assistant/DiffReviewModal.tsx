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
  onAccept: () => Promise<void>
  onReject: () => void
}

export function DiffReviewModal({
  open,
  explanation,
  diffs,
  applying,
  error,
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="diff-review-title"
      className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl max-h-[88vh] bg-surface rounded-xl elevation-2 border border-hairline flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-hairline flex items-center justify-between gap-4">
          <div>
            <h2 id="diff-review-title" className="type-heading-3 text-ink">
              Review proposed changes
            </h2>
            <p className="type-caption text-ink-muted mt-0.5">
              Autosave is paused on affected files until you accept or reject.
            </p>
          </div>
          <span className="type-caption text-ink-secondary">
            {diffs.length} {diffs.length === 1 ? 'file' : 'files'} affected
          </span>
        </div>

        {explanation && (
          <div className="px-6 py-3 bg-canvas-soft border-b border-hairline type-body-sm text-ink-secondary">
            {explanation}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mx-6 mt-3 p-3 rounded-md border border-accent-orange bg-canvas-soft type-caption text-ink"
          >
            {error}
          </div>
        )}

        <div className="flex flex-1 min-h-0 overflow-hidden">
          {diffs.length > 1 && (
            <nav
              aria-label="Modified files"
              className="w-52 shrink-0 border-r border-hairline bg-canvas-soft p-2 overflow-y-auto"
            >
              <ul className="space-y-1">
                {diffs.map((d) => (
                  <li key={d.path}>
                    <button
                      type="button"
                      onClick={() => setSelectedPath(d.path)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-sm type-caption truncate cursor-pointer ${
                        d.path === activeDiff.path
                          ? 'bg-surface text-primary font-medium border border-hairline'
                          : 'text-ink hover:bg-surface'
                      }`}
                    >
                      {d.isNewFile ? `+ ${d.path}` : d.path}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <div className="flex-1 overflow-auto p-4 font-mono text-xs bg-surface">
            <div className="type-caption font-sans font-medium text-ink-muted mb-2">
              {activeDiff.path} {activeDiff.isNewFile ? '(new file)' : ''}
            </div>
            <div className="border border-hairline rounded-md overflow-hidden">
              {lines.map((line, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-0.5 whitespace-pre-wrap break-all ${
                    line.type === 'add'
                      ? 'bg-accent-green/10 text-ink'
                      : line.type === 'remove'
                        ? 'bg-accent-orange/10 text-ink-secondary line-through'
                        : 'text-ink-muted'
                  }`}
                >
                  <span className="inline-block w-5 select-none text-ink-faint">
                    {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                  </span>
                  {line.text || ' '}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-hairline bg-canvas-soft flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={applying}
            onClick={onReject}
            className="bg-surface hover:bg-canvas text-ink type-button rounded-md border border-hairline px-4 py-1.5 disabled:opacity-50 cursor-pointer"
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
