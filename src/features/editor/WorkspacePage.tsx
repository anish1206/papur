import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/AuthContext'
import {
  createFolder,
  deleteProjectEntry,
  downloadFileBytes,
  getProject,
  listProjectFiles,
  renameProjectFile,
  saveProjectFile,
  uploadImageAsset,
  type ProjectFileRecord,
  type ProjectRecord,
} from '@/features/projects/projectApi'
import { FileExplorer } from '@/features/projects/FileExplorer'
import { CodeMirrorEditor } from '@/features/editor/CodeMirrorEditor'
import { PdfPreview } from '@/features/pdf-preview/PdfPreview'
import { compileProject } from '@/features/compile/compilerClient'
import type { BuildDiagnostic } from '@/features/compile/logParser'
import { AiPanel, type ChatMessage } from '@/features/ai-assistant/AiPanel'
import { AiSettingsModal } from '@/features/ai-assistant/AiSettingsModal'
import { type PendingFileDiff } from '@/features/ai-assistant/DiffReviewModal'
import { computeLineDiff } from '@/lib/diff'
import { ToastList, type ToastMessage } from '@/components/Toast'
import {
  callAiRelay,
  parseAiReply,
  type AiSettings,
  type AiSettingsDraft,
} from '@/lib/aiClient'
import { buildBoundedContext } from '@/lib/contextLoader'
import { sha256Hex } from '@/lib/hash'
import { isTextEditablePath } from '@/lib/path'
import { useDarkMode } from '@/lib/useDarkMode'

interface WorkspacePageProps {
  aiSettings: AiSettings
  aiSettingsLoading: boolean
  aiSettingsError: string | null
  onUpdateAiSettings: (next: AiSettingsDraft) => Promise<AiSettings>
}

export function WorkspacePage({
  aiSettings,
  aiSettingsLoading,
  aiSettingsError,
  onUpdateAiSettings,
}: WorkspacePageProps) {
  const { projectId } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [files, setFiles] = useState<ProjectFileRecord[]>([])
  const [textBuffers, setTextBuffers] = useState<Record<string, string>>({})
  const [binaryCache, setBinaryCache] = useState<Record<string, Uint8Array>>({})
  const [activePath, setActivePath] = useState<string>('main.tex')

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty' | 'error'>('saved')

  const [compiling, setCompiling] = useState(false)
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null)
  const [rawLog, setRawLog] = useState('')
  const [diagnostics, setDiagnostics] = useState<BuildDiagnostic[]>([])

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [pendingProposal, setPendingProposal] = useState<{
    explanation: string
    diffs: PendingFileDiff[]
  } | null>(null)
  const [applyingDiff, setApplyingDiff] = useState(false)
  const [diffError, setDiffError] = useState<string | null>(null)

  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const autosaveTimers = useRef<Map<string, number>>(new Map())

  const [dark, toggleDark] = useDarkMode()

  // ── Panel sizing ──────────────────────────────────────────────────────────
  const [explorerOpen, setExplorerOpen] = useState(true)
  const [explorerWidth, setExplorerWidth] = useState(240)   // px
  const [pdfWidth, setPdfWidth] = useState(44)              // %
  const containerRef = useRef<HTMLDivElement>(null)

  const startDragExplorer = (e: React.MouseEvent) => {
    e.preventDefault()
    const startX = e.clientX
    const startW = explorerWidth
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(480, Math.max(160, startW + ev.clientX - startX))
      setExplorerWidth(next)
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const startDragPdf = (e: React.MouseEvent) => {
    e.preventDefault()
    const container = containerRef.current
    if (!container) return
    const totalW = container.getBoundingClientRect().width
    const startX = e.clientX
    const startPct = pdfWidth
    const onMove = (ev: MouseEvent) => {
      const delta = ev.clientX - startX
      const deltaPct = (delta / totalW) * 100
      const next = Math.min(65, Math.max(20, startPct - deltaPct))
      setPdfWidth(next)
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev, { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 5000)
  }, [])

  const lockedPaths = useMemo(() => {
    return new Set(pendingProposal?.diffs.map((d) => d.path) ?? [])
  }, [pendingProposal])

  useEffect(() => {
    if (!projectId) return
    let cancelled = false

    const loadAll = async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [proj, fileRows] = await Promise.all([
          getProject(projectId),
          listProjectFiles(projectId),
        ])
        if (cancelled) return
        setProject(proj)
        setFiles(fileRows)

        const texts: Record<string, string> = {}
        const bins: Record<string, Uint8Array> = {}
        await Promise.all(
          fileRows
            .filter((f) => f.kind === 'file' && f.storage_path)
            .map(async (f) => {
              const bytes = await downloadFileBytes(f.storage_path!)
              if (isTextEditablePath(f.path)) {
                texts[f.path] = new TextDecoder().decode(bytes)
              } else {
                bins[f.path] = bytes
              }
            })
        )
        if (cancelled) return
        setTextBuffers(texts)
        setBinaryCache(bins)
        setActivePath(
          fileRows.some((f) => f.path === proj.root_file_path)
            ? proj.root_file_path
            : fileRows.find((f) => f.kind === 'file' && isTextEditablePath(f.path))?.path ||
                'main.tex'
        )
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load workspace.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadAll()
    return () => {
      cancelled = true
      autosaveTimers.current.forEach((timerId) => window.clearTimeout(timerId))
      autosaveTimers.current.clear()
    }
  }, [projectId])

  const persistFileNow = useCallback(
    async (path: string, content: string) => {
      if (!user || !projectId) return
      setSaveState('saving')
      try {
        const updated = await saveProjectFile(user.id, projectId, path, content, 'text/x-tex')
        setFiles((prev) => {
          const exists = prev.some((f) => f.path === path)
          return exists ? prev.map((f) => (f.path === path ? updated : f)) : [...prev, updated]
        })
        setSaveState('saved')
      } catch (err) {
        setSaveState('error')
        pushToast(err instanceof Error ? err.message : 'Autosave failed.', 'error')
      }
    },
    [user, projectId, pushToast]
  )

  const handleEditorChange = useCallback(
    (nextValue: string) => {
      setTextBuffers((prev) => ({ ...prev, [activePath]: nextValue }))
      if (lockedPaths.has(activePath)) return

      setSaveState('dirty')
      const existingTimer = autosaveTimers.current.get(activePath)
      if (existingTimer) window.clearTimeout(existingTimer)

      const targetPath = activePath
      const timerId = window.setTimeout(() => {
        autosaveTimers.current.delete(targetPath)
        persistFileNow(targetPath, nextValue)
      }, 2000)
      autosaveTimers.current.set(targetPath, timerId)
    },
    [activePath, lockedPaths, persistFileNow]
  )

  const handleCompile = useCallback(async () => {
    if (!project) return
    setCompiling(true)

    // Flush any pending autosaves before compiling so Storage stays aligned with editor.
    for (const [path, timerId] of autosaveTimers.current.entries()) {
      window.clearTimeout(timerId)
      autosaveTimers.current.delete(path)
      if (!lockedPaths.has(path) && textBuffers[path] !== undefined) {
        await persistFileNow(path, textBuffers[path])
      }
    }

    const encoder = new TextEncoder()
    const compileFiles = [
      ...Object.entries(textBuffers).map(([path, text]) => ({
        path,
        bytes: encoder.encode(text),
      })),
      ...Object.entries(binaryCache).map(([path, bytes]) => ({
        path,
        bytes,
      })),
    ]

    const result = await compileProject(project.root_file_path, compileFiles)
    setCompiling(false)
    setRawLog(result.rawLog)
    setDiagnostics(result.diagnostics)

    if (result.ok && result.pdfBytes) {
      setPdfBytes(result.pdfBytes)
      pushToast('Compiled PDF successfully.', 'success')
    } else {
      pushToast('Compilation finished with errors.', 'error')
    }
  }, [project, lockedPaths, textBuffers, binaryCache, persistFileNow, pushToast])

  const boundedContext = useMemo(() => {
    const map = new Map<string, string>(Object.entries(textBuffers))
    return buildBoundedContext(activePath, map)
  }, [activePath, textBuffers])

  const handleAskAi = useCallback(
    async (prompt: string) => {
      if (!aiSettings.hasApiKey) {
        setSettingsOpen(true)
        pushToast('Save an API key in AI settings first.', 'info')
        return
      }

      setAiBusy(true)
      setChatMessages((prev) => [...prev, { role: 'user', content: prompt }])

      try {
        const reply = await callAiRelay({
          mode: 'chat',
          prompt,
          contextFiles: boundedContext.files,
          imagePaths: files
            .filter((file) => file.kind === 'file' && file.mime_type?.startsWith('image/'))
            .map((file) => file.path),
          history: chatMessages.slice(-8),
        })

        const parsed = parseAiReply(reply)
        setChatMessages((prev) => [...prev, { role: 'assistant', content: parsed.explanation }])

        if (parsed.edits.length > 0) {
          const diffs: PendingFileDiff[] = await Promise.all(
            parsed.edits.map(async (edit) => {
              const existingRow = files.find((f) => f.path === edit.path)
              const beforeContent = textBuffers[edit.path] ?? ''
              // Pause any pending autosave timer for affected files before diff review.
              const pendingTimer = autosaveTimers.current.get(edit.path)
              if (pendingTimer) {
                window.clearTimeout(pendingTimer)
                autosaveTimers.current.delete(edit.path)
              }
              const baseSha256 = existingRow
                ? await sha256Hex(beforeContent)
                : undefined
              return {
                path: edit.path,
                beforeContent,
                afterContent: edit.content,
                baseSha256,
                isNewFile: !existingRow,
              }
            })
          )
          setDiffError(null)
          setPendingProposal({ explanation: parsed.explanation, diffs })
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI request failed.'
        setChatMessages((prev) => [...prev, { role: 'assistant', content: msg }])
        pushToast(msg, 'error')
      } finally {
        setAiBusy(false)
      }
    },
    [aiSettings, boundedContext.files, chatMessages, files, textBuffers, pushToast]
  )

  const handleAcceptDiff = async () => {
    if (!pendingProposal || !user || !projectId) return
    setApplyingDiff(true)
    setDiffError(null)

    const appliedBackup: Array<{
      diff: PendingFileDiff
      savedRow: ProjectFileRecord
    }> = []

    try {
      for (const diff of pendingProposal.diffs) {
        const saved = await saveProjectFile(
          user.id,
          projectId,
          diff.path,
          diff.afterContent,
          'text/x-tex',
          diff.baseSha256
        )
        appliedBackup.push({ diff, savedRow: saved })
      }

      setTextBuffers((prev) => {
        const next = { ...prev }
        for (const diff of pendingProposal.diffs) {
          next[diff.path] = diff.afterContent
        }
        return next
      })
      const updatedFiles = await listProjectFiles(projectId)
      setFiles(updatedFiles)
      setPendingProposal(null)
      setSaveState('saved')
      pushToast('Applied AI changes.', 'success')
    } catch (err) {
      // Roll back earlier writes in this multi-file batch so no partial state remains.
      for (const item of appliedBackup.reverse()) {
        try {
          if (item.diff.isNewFile) {
            await deleteProjectEntry(projectId, item.savedRow)
          } else {
            await saveProjectFile(
              user.id,
              projectId,
              item.diff.path,
              item.diff.beforeContent,
              'text/x-tex'
            )
          }
        } catch {
          // Best-effort rollback for prior writes in batch.
        }
      }
      setDiffError(err instanceof Error ? err.message : 'Failed to apply AI changes.')
    } finally {
      setApplyingDiff(false)
    }
  }

  const handleCreateFile = async (path: string) => {
    if (!user || !projectId) return
    try {
      const created = await saveProjectFile(user.id, projectId, path, '', 'text/x-tex')
      setFiles((prev) => [...prev, created].sort((a, b) => a.path.localeCompare(b.path)))
      setTextBuffers((prev) => ({ ...prev, [path]: '' }))
      setActivePath(path)
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not create file.', 'error')
    }
  }

  const handleCreateFolder = async (path: string) => {
    if (!user || !projectId) return
    try {
      const created = await createFolder(user.id, projectId, path)
      setFiles((prev) => [...prev, created].sort((a, b) => a.path.localeCompare(b.path)))
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not create folder.', 'error')
    }
  }

  const handleUploadImage = async (folderPrefix: string, file: File) => {
    if (!user || !projectId) return
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_')
    const targetPath = `${folderPrefix}/${cleanName}`
    try {
      const saved = await uploadImageAsset(user.id, projectId, targetPath, file)
      const bytes = new Uint8Array(await file.arrayBuffer())
      setBinaryCache((prev) => ({ ...prev, [targetPath]: bytes }))
      setFiles((prev) => {
        const exists = prev.some((f) => f.path === targetPath)
        const next = exists
          ? prev.map((f) => (f.path === targetPath ? saved : f))
          : [...prev, saved]
        return next.sort((a, b) => a.path.localeCompare(b.path))
      })
      pushToast(`Uploaded ${targetPath}.`, 'success')
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Image upload failed.', 'error')
    }
  }

  const handleRenameEntry = async (entry: ProjectFileRecord, newPath: string) => {
    if (!user || !projectId) return
    try {
      const updated = await renameProjectFile(user.id, projectId, entry, newPath)
      setFiles((prev) =>
        prev.map((f) => (f.id === entry.id ? updated : f)).sort((a, b) => a.path.localeCompare(b.path))
      )
      // Update text buffer key if renamed
      if (entry.kind === 'file' && textBuffers[entry.path] !== undefined) {
        setTextBuffers((prev) => {
          const next = { ...prev }
          next[newPath] = next[entry.path]
          delete next[entry.path]
          return next
        })
      }
      if (activePath === entry.path) setActivePath(newPath)
      pushToast(`Renamed to ${newPath}.`, 'success')
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Rename failed.', 'error')
    }
  }

  const handleImportTex = async (file: File) => {
    if (!user || !projectId) return
    const cleanName = file.name.replace(/[^a-zA-Z0-9._/-]+/g, '_')
    const targetPath = cleanName
    try {
      const text = await file.text()
      const created = await saveProjectFile(user.id, projectId, targetPath, text, 'text/x-tex')
      setFiles((prev) => {
        const exists = prev.some((f) => f.path === targetPath)
        const next = exists ? prev.map((f) => (f.path === targetPath ? created : f)) : [...prev, created]
        return next.sort((a, b) => a.path.localeCompare(b.path))
      })
      setTextBuffers((prev) => ({ ...prev, [targetPath]: text }))
      setActivePath(targetPath)
      pushToast(`Imported ${targetPath}.`, 'success')
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Import failed.', 'error')
    }
  }

  const handleDeleteEntry = async (entry: ProjectFileRecord) => {
    if (!projectId) return
    if (!window.confirm(`Delete "${entry.path}"?`)) return
    try {
      await deleteProjectEntry(projectId, entry)
      const remaining = await listProjectFiles(projectId)
      setFiles(remaining)
      setTextBuffers((prev) => {
        const next = { ...prev }
        delete next[entry.path]
        return next
      })
      if (activePath === entry.path) {
        setActivePath('main.tex')
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Delete failed.', 'error')
    }
  }

  const totalBytes = useMemo(
    () => files.reduce((sum, f) => sum + (f.size_bytes ?? 0), 0),
    [files]
  )

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center type-body-sm ${dark ? 'bg-[#0f1011] text-[#6b7280]' : 'bg-canvas-soft text-ink-muted'}`}>
        Loading workspace...
      </div>
    )
  }

  if (loadError || !project) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${dark ? 'bg-[#0f1011]' : 'bg-canvas-soft'}`}>
        <div className={`rounded-xl p-8 max-w-md text-center ${dark ? 'bg-[#1a1b1e] border border-[#2d2f36]' : 'bg-surface elevation-0'}`}>
          <h1 className={`type-heading-3 mb-2 ${dark ? 'text-[#d4d4d8]' : 'text-ink'}`}>Workspace unavailable</h1>
          <p className={`type-body-sm mb-4 ${dark ? 'text-[#6b7280]' : 'text-ink-muted'}`}>{loadError || 'Project not found.'}</p>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="bg-primary text-on-primary type-button rounded-full px-5 py-2 cursor-pointer"
          >
            Back to projects
          </button>
        </div>
      </div>
    )
  }

  const isActiveEditable = isTextEditablePath(activePath)

  // Dark-mode colour tokens for the workspace shell
  const dk = dark
  const shellBg      = dk ? 'bg-[#0f1011]'   : 'bg-canvas-soft'
  const headerBg     = dk ? 'bg-[#141517]'   : 'bg-canvas'
  const headerBorder = dk ? 'border-[#2d2f36]' : 'border-hairline'
  const textPrimary  = dk ? 'text-[#d4d4d8]' : 'text-ink'
  const textMuted    = dk ? 'text-[#6b7280]' : 'text-ink-muted'
  const textFaint    = dk ? 'text-[#4b5563]' : 'text-ink-faint'
  const editorBg     = dk ? 'bg-[#1a1b1e]'   : 'bg-surface'
  const tabBg        = dk ? 'bg-[#141517]'   : 'bg-canvas-soft'
  const btnOutline   = dk
    ? 'bg-[#1f2024] hover:bg-[#2a2b30] text-[#d4d4d8] border-[#2d2f36]'
    : 'bg-surface hover:bg-canvas-soft text-ink border-hairline'

  return (
    <div className={`h-screen flex flex-col ${shellBg} overflow-hidden`}>
      {/* Header */}
      <header className={`${headerBg} border-b ${headerBorder} px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className={`type-caption ${textMuted} hover:${textPrimary} cursor-pointer`}
          >
            Projects
          </button>
          <span className={textFaint}>/</span>
          <h1 className={`type-body-sm font-semibold ${textPrimary} truncate max-w-xs`}>
            {project.name}
          </h1>
          <span className={`type-caption ${textFaint}`}>
            {saveState === 'saving'
              ? 'Saving...'
              : saveState === 'dirty'
                ? 'Unsaved edits'
                : saveState === 'error'
                  ? 'Save error'
                  : 'Saved'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Dark mode toggle */}
          <button
            type="button"
            onClick={toggleDark}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={dark ? 'Light mode' : 'Dark mode'}
            className={`type-caption rounded-md border px-2.5 py-1.5 cursor-pointer transition-colors ${btnOutline}`}
          >
            {dark ? '☀︎' : '☾'}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className={`type-caption rounded-md border px-3 py-1.5 cursor-pointer ${btnOutline}`}
          >
            AI settings
          </button>
          <button
            type="button"
            disabled={compiling}
            onClick={handleCompile}
            className="bg-primary hover:bg-primary-active text-on-primary type-caption font-medium rounded-full px-4 py-1.5 disabled:opacity-60 cursor-pointer flex items-center gap-1.5"
          >
            {compiling ? (
              <>
                <svg className="w-3 h-3 animate-spin" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
                  <path d="M10.5 6a4.5 4.5 0 0 0-4.5-4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                Compiling
              </>
            ) : 'Compile'}
          </button>
        </div>
      </header>

      <div ref={containerRef} className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* File explorer + toggle */}
        <div
          className="relative shrink-0 flex flex-row min-h-0"
          style={{ width: explorerOpen ? explorerWidth : 0, transition: explorerOpen ? 'none' : 'width 0.2s ease' }}
        >
          {explorerOpen && (
            <div className="flex-1 min-w-0 overflow-hidden" style={{ width: explorerWidth }}>
              <FileExplorer
                files={files}
                activePath={activePath}
                totalBytes={totalBytes}
                dark={dark}
                onSelectFile={setActivePath}
                onCreateFile={handleCreateFile}
                onCreateFolder={handleCreateFolder}
                onUploadImage={handleUploadImage}
                onImportTex={handleImportTex}
                onRenameEntry={handleRenameEntry}
                onDeleteEntry={handleDeleteEntry}
              />
            </div>
          )}

          {/* Drag handle — only when open */}
          {explorerOpen && (
            <div
              onMouseDown={startDragExplorer}
              className="w-1 shrink-0 cursor-col-resize hover:bg-primary/40 transition-colors"
              style={{ background: dk ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }}
              title="Drag to resize"
            />
          )}
        </div>

        {/* Explorer toggle tab — always visible */}
        <button
          type="button"
          onClick={() => setExplorerOpen((v) => !v)}
          aria-label={explorerOpen ? 'Collapse file explorer' : 'Expand file explorer'}
          title={explorerOpen ? 'Collapse files' : 'Expand files'}
          className={`shrink-0 self-stretch flex items-center justify-center w-5 cursor-pointer transition-colors border-r ${headerBorder}`}
          style={{ background: dk ? '#141517' : '#f0efee' }}
        >
          <svg
            viewBox="0 0 8 14"
            className="w-2.5 h-3.5 transition-transform duration-200"
            style={{ transform: explorerOpen ? 'rotate(0deg)' : 'rotate(180deg)', color: dk ? '#6b7280' : '#a39e98' }}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 1 1 7l5 6" />
          </svg>
        </button>

        {/* Editor column */}
        <div className={`flex-1 flex flex-col min-w-0 min-h-0 ${editorBg}`}>
          {/* ── Inline diff review bar ─────────────────────────────────── */}
          {pendingProposal && lockedPaths.has(activePath) && (() => {
            const activeDiff = pendingProposal.diffs.find(d => d.path === activePath)!
            const otherCount = pendingProposal.diffs.length - 1
            return (
              <div
                className={`shrink-0 flex flex-col gap-0 border-b ${headerBorder}`}
                style={{ background: dk ? '#0f1a12' : '#f0faf2' }}
              >
                {/* Accept / Reject row */}
                <div className="px-3 py-1.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="type-caption" style={{ color: dk ? '#86efac' : '#15803d' }}>
                      Proposed changes to <span className="font-mono font-semibold">{activePath}</span>
                    </span>
                    {otherCount > 0 && (
                      <span className="type-caption" style={{ color: dk ? '#6b7280' : '#6b7280' }}>
                        (+{otherCount} other {otherCount === 1 ? 'file' : 'files'})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {diffError && (
                      <span className="type-caption text-red-500 mr-1">{diffError}</span>
                    )}
                    {pendingProposal.diffs.length > 1 && pendingProposal.diffs.map(d => (
                      <button
                        key={d.path}
                        type="button"
                        onClick={() => setActivePath(d.path)}
                        className={`type-caption font-mono px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                          d.path === activePath
                            ? 'border-green-500/60 bg-green-500/10 text-green-400'
                            : dk
                              ? 'border-[#2d2f36] text-[#6b7280] hover:text-[#d4d4d8]'
                              : 'border-hairline text-ink-muted hover:text-ink'
                        }`}
                      >
                        {d.path}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={applyingDiff}
                      onClick={() => setPendingProposal(null)}
                      className="type-caption px-3 py-1 rounded-md border cursor-pointer disabled:opacity-50 transition-colors"
                      style={{
                        background: dk ? '#2d0f0f' : '#fff1f2',
                        borderColor: '#ef4444',
                        color: '#ef4444',
                      }}
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={applyingDiff}
                      onClick={handleAcceptDiff}
                      className="type-caption px-3 py-1 rounded-md border cursor-pointer disabled:opacity-50 transition-colors font-semibold"
                      style={{
                        background: dk ? '#0f2d1a' : '#f0fdf4',
                        borderColor: '#22c55e',
                        color: '#22c55e',
                      }}
                    >
                      {applyingDiff ? 'Applying…' : 'Accept'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Tab bar */}
          <div className={`px-3 py-1.5 border-b ${headerBorder} ${tabBg} flex items-center justify-between`}>
            <span className={`type-caption font-mono text-xs ${textMuted}`}>{activePath}</span>
            {lockedPaths.has(activePath) && !pendingProposal && (
              <span className="type-caption text-primary">
                Locked while AI diff review is open
              </span>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {isActiveEditable ? (() => {
              const activeDiff = pendingProposal?.diffs.find(d => d.path === activePath)
              const editorValue = activeDiff ? activeDiff.afterContent : (textBuffers[activePath] ?? '')
              const diffLines = activeDiff
                ? computeLineDiff(activeDiff.beforeContent, activeDiff.afterContent)
                : null
              return (
                <CodeMirrorEditor
                  key={activePath}
                  value={editorValue}
                  readOnly={lockedPaths.has(activePath)}
                  dark={dark}
                  diffLines={diffLines}
                  onChange={handleEditorChange}
                />
              )
            })() : (
              <div className={`h-full flex flex-col items-center justify-center gap-4 p-6 ${dk ? 'bg-[#1a1b1e]' : 'bg-surface'}`}>
                {binaryCache[activePath] ? (
                  <img
                    src={(() => {
                      const bytes = binaryCache[activePath]
                      let binary = ''
                      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
                      const ext = activePath.split('.').pop()?.toLowerCase() ?? 'png'
                      const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : 'image/png'
                      return `data:${mime};base64,${btoa(binary)}`
                    })()}
                    alt={activePath}
                    className="max-w-full max-h-[70vh] rounded-lg shadow-lg object-contain select-none"
                    style={{ border: `1px solid ${dk ? '#2d2f36' : '#e5e7eb'}` }}
                  />
                ) : (
                  <div className={`text-5xl ${textMuted}`}>🖼</div>
                )}
                <div className={`type-caption text-center ${textMuted}`}>
                  <span className={`font-mono text-xs ${textPrimary}`}>{activePath}</span>
                  <br />
                  <span className="mt-1 block">Use in LaTeX:</span>
                  <code className={`font-mono text-xs ${textPrimary}`}>
                    \includegraphics{'{' + activePath + '}'}
                  </code>
                </div>
              </div>
            )}
          </div>

          <AiPanel
            settings={aiSettings}
            settingsLoading={aiSettingsLoading}
            messages={chatMessages}
            busy={aiBusy}
            dark={dark}
            onOpenSettings={() => setSettingsOpen(true)}
            onSendPrompt={handleAskAi}
          />
        </div>

        {/* Drag handle between editor and PDF */}
        <div
          onMouseDown={startDragPdf}
          className="hidden lg:flex w-1.5 shrink-0 cursor-col-resize hover:bg-primary/40 transition-colors items-center justify-center"
          style={{ background: dk ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' }}
          title="Drag to resize"
        >
          <div className="w-0.5 h-8 rounded-full opacity-40" style={{ background: dk ? '#6b7280' : '#a39e98' }} />
        </div>

        {/* PDF panel */}
        <div
          className="hidden lg:block h-72 lg:h-auto min-h-0 shrink-0"
          style={{ width: `${pdfWidth}%` }}
        >
          <PdfPreview
            pdfBytes={pdfBytes}
            compiling={compiling}
            diagnostics={diagnostics}
            rawLog={rawLog}
            projectName={project.name}
            dark={dark}
            onAskAiToFix={(errSummary) =>
              handleAskAi(`Fix these LaTeX compilation errors:\n${errSummary}`)
            }
          />
        </div>

        {/* PDF panel mobile (fixed height, no resize) */}
        <div className="lg:hidden h-72 shrink-0">
          <PdfPreview
            pdfBytes={pdfBytes}
            compiling={compiling}
            diagnostics={diagnostics}
            rawLog={rawLog}
            projectName={project.name}
            dark={dark}
            onAskAiToFix={(errSummary) =>
              handleAskAi(`Fix these LaTeX compilation errors:\n${errSummary}`)
            }
          />
        </div>
      </div>

      <AiSettingsModal
        open={settingsOpen}
        settings={aiSettings}
        settingsLoading={aiSettingsLoading}
        settingsError={aiSettingsError}
        dark={dark}
        onSave={onUpdateAiSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <ToastList
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  )
}
