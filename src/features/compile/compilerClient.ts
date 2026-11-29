import { parseLatexDiagnostics, sanitizeCompilerLog, type BuildDiagnostic } from './logParser'

export interface CompileInputFile {
  path: string
  bytes: Uint8Array
}

export interface CompileResult {
  ok: boolean
  pdfBytes: Uint8Array | null
  rawLog: string
  diagnostics: BuildDiagnostic[]
}

let activeWorker: Worker | null = null
let compilationInProgress = false

function failedCompilation(entrypoint: string, message: string): CompileResult {
  return {
    ok: false,
    pdfBytes: null,
    rawLog: message,
    diagnostics: [{ severity: 'error', file: entrypoint, line: null, message }],
  }
}

export function compileProject(
  entrypoint: string,
  files: CompileInputFile[]
): Promise<CompileResult> {
  if (compilationInProgress) {
    return Promise.resolve(failedCompilation(entrypoint, 'A compilation is already in progress.'))
  }

  return new Promise((resolve) => {
    let worker: Worker
    try {
      worker =
        activeWorker ??
        new Worker(new URL('./latexWorker.ts', import.meta.url), {
          type: 'classic',
        })
    } catch (err) {
      resolve(
        failedCompilation(
          entrypoint,
          err instanceof Error ? err.message : 'Unable to start the WASM compiler worker.'
        )
      )
      return
    }

    activeWorker = worker
    compilationInProgress = true

    const timeout = window.setTimeout(() => {
      worker.terminate()
      if (activeWorker === worker) activeWorker = null
      compilationInProgress = false
      const message =
        'Compilation timed out after 300 seconds. The browser compiler may be waiting for a package download; check your connection and retry.'
      resolve(failedCompilation(entrypoint, message))
    }, 300_000)

    worker.onmessage = (
      event: MessageEvent<{
        ok: boolean
        status: number
        log: string
        pdf: Uint8Array | null
      }>
    ) => {
      window.clearTimeout(timeout)
      compilationInProgress = false
      const { ok, log, pdf } = event.data
      const cleanLog = sanitizeCompilerLog(log)
      resolve({
        ok,
        pdfBytes: pdf,
        rawLog: cleanLog,
        diagnostics: parseLatexDiagnostics(cleanLog),
      })
    }

    worker.onerror = (err) => {
      window.clearTimeout(timeout)
      worker.terminate()
      if (activeWorker === worker) activeWorker = null
      compilationInProgress = false
      const msg = err.message || 'WASM compiler worker crashed.'
      resolve(failedCompilation(entrypoint, msg))
    }

    try {
      worker.postMessage({ entrypoint, files })
    } catch (err) {
      window.clearTimeout(timeout)
      worker.terminate()
      if (activeWorker === worker) activeWorker = null
      compilationInProgress = false
      resolve(
        failedCompilation(
          entrypoint,
          err instanceof Error ? err.message : 'Unable to send files to the compiler worker.'
        )
      )
    }
  })
}
