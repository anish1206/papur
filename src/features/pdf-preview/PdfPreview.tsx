import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import type { BuildDiagnostic } from '@/features/compile/logParser'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

interface PdfPreviewProps {
  pdfBytes: Uint8Array | null
  compiling: boolean
  diagnostics: BuildDiagnostic[]
  rawLog: string
  projectName: string
  dark?: boolean
  onAskAiToFix: (errorSummary: string) => void
}

// Renders a single page into a canvas
function PdfPage({
  doc,
  pageNum,
  scale,
  dark,
}: {
  doc: pdfjsLib.PDFDocumentProxy
  pageNum: number
  scale: number
  dark: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let cancelled = false

    doc.getPage(pageNum).then((page) => {
      if (cancelled) return
      const viewport = page.getViewport({ scale })
      const dpr = window.devicePixelRatio || 1
      canvas.width  = Math.floor(viewport.width  * dpr)
      canvas.height = Math.floor(viewport.height * dpr)
      canvas.style.width  = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      page.render({ canvasContext: ctx, viewport })
    })

    return () => { cancelled = true }
  }, [doc, pageNum, scale])

  return (
    <div
      className="rounded-sm overflow-hidden"
      style={{
        boxShadow: dark
          ? '0 2px 16px rgba(0,0,0,0.6)'
          : '0 2px 12px rgba(0,0,0,0.15)',
      }}
    >
      <canvas ref={canvasRef} />
    </div>
  )
}

export function PdfPreview({
  pdfBytes,
  compiling,
  diagnostics,
  rawLog,
  projectName,
  dark = false,
  onAskAiToFix,
}: PdfPreviewProps) {
  const [pageCount, setPageCount] = useState(0)
  const [scale, setScale] = useState(1.15)
  const [renderErr, setRenderErr] = useState<string | null>(null)
  const [showLog, setShowLog] = useState(false)
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null)
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)

  useEffect(() => {
    let cancelled = false
    setRenderErr(null)

    if (!pdfBytes) {
      pdfDocRef.current?.destroy()
      pdfDocRef.current = null
      setPdfDoc(null)
      setPageCount(0)
      return
    }

    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes) })
    loadingTask.promise
      .then((doc) => {
        if (cancelled) { doc.destroy(); return }
        pdfDocRef.current?.destroy()
        pdfDocRef.current = doc
        setPageCount(doc.numPages)
        setPdfDoc(doc)
      })
      .catch((err) => {
        if (!cancelled)
          setRenderErr(err instanceof Error ? err.message : 'Failed to load PDF.')
      })

    return () => { cancelled = true }
  }, [pdfBytes])

  const handleDownload = () => {
    if (!pdfBytes) return
    const blob = new Blob([pdfBytes], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${projectName.replace(/[^a-z0-9-_]+/gi, '_') || 'document'}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  const errors = diagnostics.filter((d) => d.severity === 'error')

  // Dark-mode tokens
  const dk = dark
  const sectionBg     = dk ? 'bg-[#0f1011]'   : 'bg-canvas-soft'
  const headerBg      = dk ? 'bg-[#141517]'   : 'bg-canvas'
  const border        = dk ? 'border-[#2d2f36]' : 'border-hairline'
  const eyebrow       = dk ? 'text-[#6b7280]' : 'text-ink-muted'
  const textClr       = dk ? 'text-[#d4d4d8]' : 'text-ink'
  const textMuted     = dk ? 'text-[#6b7280]' : 'text-ink-muted'
  const btnCls        = dk
    ? 'type-caption px-2 py-1 rounded-xs border border-[#2d2f36] bg-[#1f2024] hover:bg-[#2a2b30] text-[#d4d4d8] cursor-pointer'
    : 'type-caption px-2 py-1 rounded-xs border border-hairline bg-surface hover:bg-canvas-soft cursor-pointer'
  const btnMd         = dk
    ? 'type-caption px-2.5 py-1 rounded-md border border-[#2d2f36] bg-[#1f2024] hover:bg-[#2a2b30] text-[#d4d4d8] cursor-pointer'
    : 'type-caption px-2.5 py-1 rounded-md border border-hairline bg-surface hover:bg-canvas-soft text-ink cursor-pointer'
  const errorBannerBg = dk ? 'bg-[#1a1004] border-b border-accent-orange' : 'bg-surface border-b border-accent-orange'
  const logBg         = dk
    ? 'bg-[#141517] border-b border-[#2d2f36] text-[#a1a1aa]'
    : 'bg-surface border-b border-hairline text-ink-secondary'
  const emptyCard     = dk
    ? 'bg-[#1a1b1e] border border-[#2d2f36] rounded-lg p-6'
    : 'bg-surface rounded-lg elevation-0 p-6'
  const scrollArea    = dk ? 'bg-[#0f1011]' : 'bg-canvas-soft'

  return (
    <section
      aria-label="PDF preview and build output"
      className={`flex flex-col h-full ${sectionBg} border-l ${border} overflow-hidden`}
    >
      {/* Toolbar — no more prev/next, just zoom + download */}
      <div className={`${headerBg} px-3 py-2 border-b ${border} flex flex-wrap items-center justify-between gap-2`}>
        <div className="flex items-center gap-2">
          <span className={`type-eyebrow uppercase ${eyebrow}`}>Preview</span>
          {pageCount > 0 && (
            <span className={`type-caption ${textMuted}`}>{pageCount} {pageCount === 1 ? 'page' : 'pages'}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {pdfBytes && (
            <>
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.4, +(s - 0.15).toFixed(2)))}
                aria-label="Zoom out"
                className={btnCls}
              >
                −
              </button>
              <span className={`type-caption ${textMuted} w-11 text-center`}>
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(3.0, +(s + 0.15).toFixed(2)))}
                aria-label="Zoom in"
                className={btnCls}
              >
                +
              </button>
              <button type="button" onClick={handleDownload} className={btnMd}>
                Download
              </button>
            </>
          )}
          {rawLog && (
            <button
              type="button"
              onClick={() => setShowLog((v) => !v)}
              className={btnMd}
            >
              {showLog ? 'Hide log' : `Log (${errors.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Error banner */}
      {errors.length > 0 && (
        <div className={`${errorBannerBg} px-3 py-2.5 max-h-44 overflow-y-auto`}>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="type-caption font-semibold text-accent-orange">
              Build failed ({errors.length} {errors.length === 1 ? 'error' : 'errors'})
            </span>
            <button
              type="button"
              onClick={() =>
                onAskAiToFix(
                  errors.slice(0, 6)
                    .map((e) => `${e.file}${e.line ? `:${e.line}` : ''}: ${e.message}`)
                    .join('\n')
                )
              }
              className="type-caption bg-primary hover:bg-primary-active text-on-primary rounded-full px-3 py-1 cursor-pointer"
            >
              Ask AI to fix
            </button>
          </div>
          <ul className="space-y-1">
            {errors.slice(0, 8).map((err, idx) => (
              <li key={idx} className={`type-caption font-mono text-xs ${textClr}`}>
                {err.file}{err.line ? `:${err.line}` : ''}: {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Raw log */}
      {showLog && rawLog && (
        <pre className={`${logBg} p-3 text-xs font-mono max-h-48 overflow-auto whitespace-pre-wrap`}>
          {rawLog}
        </pre>
      )}

      {/* Scrollable all-pages view */}
      <div className={`flex-1 overflow-y-auto overflow-x-auto p-4 ${scrollArea}`}>
        {compiling && !pdfBytes ? (
          <div className={`${emptyCard} type-body-sm ${textMuted} mt-8 mx-auto w-fit`}>
            Compiling LaTeX in browser WebAssembly...
          </div>
        ) : renderErr ? (
          <div className={`${emptyCard} border border-accent-orange type-body-sm ${textClr} mt-8 mx-auto w-fit`}>
            {renderErr}
          </div>
        ) : !pdfDoc || pageCount === 0 ? (
          <div className={`${emptyCard} text-center max-w-sm mt-8 mx-auto`}>
            <h2 className={`type-title ${textClr} mb-1`}>No PDF compiled yet</h2>
            <p className={`type-body-sm ${textMuted}`}>
              Select Compile in the top bar to build {projectName} in your browser.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4 pb-6">
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
              <PdfPage
                key={`${pdfBytes?.length}-${n}`}
                doc={pdfDoc}
                pageNum={n}
                scale={scale}
                dark={dark}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
