import { useEffect, useRef, useState, type FormEvent } from 'react'
import { formatBytes, MAX_PROJECT_BYTES } from '@/lib/path'
import type { ProjectFileRecord } from './projectApi'

interface FileExplorerProps {
  files: ProjectFileRecord[]
  activePath: string
  totalBytes: number
  dark?: boolean
  onSelectFile: (path: string) => void
  onCreateFile: (path: string) => Promise<void>
  onCreateFolder: (path: string) => Promise<void>
  onUploadImage: (folderPrefix: string, file: File) => Promise<void>
  onImportTex: (file: File) => Promise<void>
  onRenameEntry: (entry: ProjectFileRecord, newPath: string) => Promise<void>
  onDeleteEntry: (entry: ProjectFileRecord) => Promise<void>
}

export function FileExplorer({
  files,
  activePath,
  totalBytes,
  dark = false,
  onSelectFile,
  onCreateFile,
  onCreateFolder,
  onUploadImage,
  onImportTex,
  onRenameEntry,
  onDeleteEntry,
}: FileExplorerProps) {
  const [newPath, setNewPath] = useState('')
  const [creatingKind, setCreatingKind] = useState<'file' | 'folder' | null>(null)
  const [busy, setBusy] = useState(false)

  // + dropdown
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  // Context menu
  const [ctxMenu, setCtxMenu] = useState<{
    entry: ProjectFileRecord
    x: number
    y: number
  } | null>(null)
  const ctxRef = useRef<HTMLDivElement | null>(null)

  // Inline rename
  const [renamingEntry, setRenamingEntry] = useState<ProjectFileRecord | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const renameInputRef = useRef<HTMLInputElement | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const texInputRef  = useRef<HTMLInputElement | null>(null)

  // Close + dropdown and context menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
      if (ctxRef.current && !ctxRef.current.contains(e.target as Node)) {
        setCtxMenu(null)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Focus rename input when it appears
  useEffect(() => {
    if (renamingEntry) renameInputRef.current?.select()
  }, [renamingEntry])

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = newPath.trim()
    if (!trimmed || !creatingKind) return
    setBusy(true)
    try {
      if (creatingKind === 'file') await onCreateFile(trimmed)
      else await onCreateFolder(trimmed)
      setNewPath('')
      setCreatingKind(null)
    } finally {
      setBusy(false)
    }
  }

  const pickOption = (kind: 'file' | 'folder' | 'image' | 'tex') => {
    setMenuOpen(false)
    if (kind === 'image') fileInputRef.current?.click()
    else if (kind === 'tex') texInputRef.current?.click()
    else setCreatingKind(creatingKind === kind ? null : kind)
  }

  const openCtxMenu = (e: React.MouseEvent, entry: ProjectFileRecord) => {
    e.preventDefault()
    setCtxMenu({ entry, x: e.clientX, y: e.clientY })
  }

  const startRename = (entry: ProjectFileRecord) => {
    setCtxMenu(null)
    setRenamingEntry(entry)
    setRenameValue(entry.path)
  }

  const commitRename = async () => {
    if (!renamingEntry) return
    const trimmed = renameValue.trim()
    if (trimmed && trimmed !== renamingEntry.path) {
      setBusy(true)
      try {
        await onRenameEntry(renamingEntry, trimmed)
      } finally {
        setBusy(false)
      }
    }
    setRenamingEntry(null)
  }

  const d = dark
  const bg        = d ? 'bg-[#141517]'     : 'bg-canvas'
  const border    = d ? 'border-[#2d2f36]' : 'border-hairline'
  const eyebrow   = d ? 'text-[#6b7280]'   : 'text-ink-muted'
  const btnBase   = d
    ? 'type-caption px-2 py-0.5 rounded-xs border border-[#2d2f36] hover:bg-[#1f2024] text-[#a1a1aa] cursor-pointer'
    : 'type-caption px-2 py-0.5 rounded-xs border border-hairline hover:bg-canvas-soft text-ink cursor-pointer'
  const inputCls  = d
    ? 'w-full bg-[#1a1b1e] text-[#d4d4d8] type-caption rounded-xs border border-[#2d2f36] px-2 py-1 mb-1.5 outline-none'
    : 'w-full bg-surface text-ink type-caption rounded-xs border border-hairline px-2 py-1 mb-1.5'
  const cancelCls = d
    ? 'type-caption text-[#6b7280] hover:text-[#d4d4d8] px-2 py-0.5 cursor-pointer'
    : 'type-caption text-ink-muted hover:text-ink px-2 py-0.5 cursor-pointer'
  const footerBg  = d ? 'bg-[#141517]' : 'bg-canvas-soft'

  return (
    <aside
      aria-label="Project files"
      className={`shrink-0 ${bg} border-r ${border} flex flex-col h-full overflow-hidden w-full`}
    >
      {/* Header */}
      <div className={`px-3 py-2.5 border-b ${border} flex items-center justify-between gap-2`}>
        <span className={`type-eyebrow uppercase ${eyebrow}`}>Files</span>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Add file, folder, or image"
            title="Add"
            className={`w-6 h-6 flex items-center justify-center rounded-sm cursor-pointer transition-colors ${btnBase}`}
          >
            <svg viewBox="0 0 12 12" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 1v10M1 6h10" />
            </svg>
          </button>

          {menuOpen && (
            <div
              className="absolute right-0 top-full mt-1 z-20 rounded-lg overflow-hidden border"
              style={{
                minWidth: '140px',
                background: d ? 'rgba(20,21,23,0.97)' : 'rgba(255,255,255,0.97)',
                borderColor: d ? '#2d2f36' : '#e6e6e6',
                boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
                backdropFilter: 'blur(12px)',
              }}
            >
              {([
                { kind: 'file'  , label: 'New file',     icon: 'M9 2H4a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V5L9 2zm0 0v3h3' },
                { kind: 'folder', label: 'New folder',   icon: 'M2 5a1 1 0 0 1 1-1h3l1.5-1.5H11a1 1 0 0 1 1 1V11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5z' },
                { kind: 'tex'   , label: 'Import .tex',  icon: 'M1 4h12M4 4v8m6-8v8M7 4v8' },
                { kind: 'image' , label: 'Upload image', icon: 'M1 9l3-3 2 2 3-4 3 5H1zM9.5 4a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0z' },
              ] as const).map(({ kind, label, icon }) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => pickOption(kind)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-left type-caption transition-colors cursor-pointer"
                  style={{ color: d ? '#d4d4d8' : '#31302e' }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = d ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)')}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'transparent')}
                >
                  <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 shrink-0 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={icon} />
                  </svg>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        <input ref={fileInputRef} type="file" accept="image/png,image/jpeg" className="hidden"
          onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await onUploadImage('assets', f) }} />
        <input ref={texInputRef} type="file" accept=".tex,text/x-tex" className="hidden"
          onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) await onImportTex(f) }} />
      </div>

      {/* New file/folder inline form */}
      {creatingKind && (
        <form onSubmit={handleCreateSubmit} className={`p-2 border-b ${border} ${footerBg}`}>
          <input
            type="text"
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder={creatingKind === 'file' ? 'sections/methods.tex' : 'sections'}
            disabled={busy}
            autoFocus
            className={inputCls}
          />
          <div className="flex justify-end gap-1.5">
            <button type="button" onClick={() => { setCreatingKind(null); setNewPath('') }} className={cancelCls}>Cancel</button>
            <button type="submit" disabled={busy || !newPath.trim()} className="type-caption bg-primary text-on-primary rounded-xs px-2.5 py-0.5 disabled:opacity-50 cursor-pointer">Create</button>
          </div>
        </form>
      )}

      {/* File list */}
      <div className="flex-1 overflow-y-auto py-1">
        {files.length === 0 ? (
          <p className={`px-3 py-4 type-caption ${eyebrow}`}>No files in this project.</p>
        ) : (
          <ul className="space-y-0.5 px-1.5">
            {files.map((entry) => {
              const depth = entry.path.split('/').length - 1
              const isSelected = entry.kind === 'file' && entry.path === activePath
              const rowSelected = d ? 'bg-[#1f2024] border-l-2 border-primary' : 'bg-canvas-soft border-l-2 border-primary'
              const rowHover    = d ? 'hover:bg-[#1f2024]' : 'hover:bg-canvas-soft'
              const isRenaming  = renamingEntry?.id === entry.id

              return (
                <li
                  key={entry.id}
                  style={{ paddingLeft: `${depth * 12 + 8}px` }}
                  className={`group flex items-center justify-between gap-1 pr-1.5 py-1 rounded-sm ${isSelected ? rowSelected : rowHover}`}
                  onContextMenu={(e) => openCtxMenu(e, entry)}
                >
                  {isRenaming ? (
                    // ── Inline rename input ────────────────────────────
                    <input
                      ref={renameInputRef}
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); commitRename() }
                        if (e.key === 'Escape') setRenamingEntry(null)
                      }}
                      disabled={busy}
                      className="flex-1 type-caption rounded-xs px-1.5 py-0.5 outline-none min-w-0"
                      style={{
                        background: d ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)',
                        border: `1px solid ${d ? '#7cb5ff' : '#0075de'}`,
                        color: d ? '#d4d4d8' : '#0a0a0a',
                      }}
                    />
                  ) : entry.kind === 'folder' ? (
                    <span className={`type-caption truncate ${eyebrow}`}>{entry.name}/</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectFile(entry.path)}
                      className={`flex-1 text-left type-caption truncate cursor-pointer ${
                        isSelected ? 'text-primary font-medium' : d ? 'text-[#d4d4d8]' : 'text-ink'
                      }`}
                    >
                      {entry.name}
                    </button>
                  )}

                  {!isRenaming && entry.path !== 'main.tex' && (
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry)}
                      aria-label={`Delete ${entry.path}`}
                      className={`opacity-0 group-hover:opacity-100 focus:opacity-100 type-caption hover:text-accent-orange px-1 cursor-pointer ${eyebrow}`}
                    >
                      ×
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Footer */}
      <div className={`px-3 py-2 border-t ${border} ${footerBg} type-caption ${eyebrow} flex items-center justify-between`}>
        <span>Storage</span>
        <span>{formatBytes(totalBytes)} / {formatBytes(MAX_PROJECT_BYTES)}</span>
      </div>

      {/* Context menu (portal-style, fixed position) */}
      {ctxMenu && (
        <div
          ref={ctxRef}
          className="fixed z-50 rounded-lg overflow-hidden border"
          style={{
            top: ctxMenu.y,
            left: ctxMenu.x,
            minWidth: '130px',
            background: d ? 'rgba(20,21,23,0.97)' : 'rgba(255,255,255,0.97)',
            borderColor: d ? '#2d2f36' : '#e6e6e6',
            boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <button
            type="button"
            onClick={() => startRename(ctxMenu.entry)}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-left type-caption cursor-pointer"
            style={{ color: d ? '#d4d4d8' : '#31302e' }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = d ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)')}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'transparent')}
          >
            <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 shrink-0 opacity-60" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9.5 2.5l2 2-7 7H2.5v-2l7-7z" />
            </svg>
            Rename
          </button>

          {ctxMenu.entry.path !== 'main.tex' && (
            <>
              <div className="h-px mx-2 my-0.5" style={{ background: d ? '#2d2f36' : '#e6e6e6' }} />
              <button
                type="button"
                onClick={() => { setCtxMenu(null); onDeleteEntry(ctxMenu.entry) }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left type-caption cursor-pointer"
                style={{ color: '#ff7055' }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = d ? 'rgba(255,100,80,0.1)' : 'rgba(255,100,80,0.07)')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'transparent')}
              >
                <svg viewBox="0 0 14 14" className="w-3.5 h-3.5 shrink-0 opacity-70" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 4h10M5 4V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1M3 4l.9 8a1 1 0 0 0 1 .9h4.2a1 1 0 0 0 1-.9L11 4" />
                </svg>
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </aside>
  )
}
