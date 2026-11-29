// Dedicated Web Worker for browser WASM LaTeX compilation (no Supabase or AI key access).
export interface WorkerCompileRequest {
  entrypoint: string
  files: Array<{ path: string; bytes: Uint8Array }>
}

interface SwiftLatexEngine {
  loadEngine(): Promise<void>
  makeMemFSFolder(path: string): void
  writeMemFSFile(path: string, data: Uint8Array): void
  flushCache(): void
  setEngineMainFile(path: string): void
  compileLaTeX(): Promise<{ status: number; log?: string; pdf?: Uint8Array }>
}

declare function importScripts(...urls: string[]): void
declare const PdfTeXEngine: new () => SwiftLatexEngine

let enginePromise: Promise<SwiftLatexEngine> | null = null

async function getEngine(): Promise<SwiftLatexEngine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      importScripts('/swiftlatex/PdfTeXEngine.js')
      const NativeWorker = Worker
      const OriginWorker = class extends NativeWorker {
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options)
          this.postMessage({
            cmd: 'settexliveurl',
            url: `${self.location.origin}/api/texlive2020/`,
          })
        }
      }
      ;(self as unknown as { Worker: typeof Worker }).Worker =
        OriginWorker as unknown as typeof Worker
      const engine = new PdfTeXEngine()
      await engine.loadEngine()
      return engine
    })()
  }
  return enginePromise
}

self.onmessage = async (event: MessageEvent<WorkerCompileRequest>) => {
  const { entrypoint, files } = event.data
  try {
    const engine = await getEngine()
    engine.flushCache()
    const createdDirs = new Set<string>()

    for (const file of files) {
      const parts = file.path.split('/')
      if (parts.length > 1) {
        let dir = ''
        for (let i = 0; i < parts.length - 1; i += 1) {
          dir = dir ? `${dir}/${parts[i]}` : parts[i]
          if (!createdDirs.has(dir)) {
            try {
              engine.makeMemFSFolder(dir)
            } catch {
              // Folder may already exist from a previous compile in the same worker.
            }
            createdDirs.add(dir)
          }
        }
      }
      engine.writeMemFSFile(file.path, new Uint8Array(file.bytes))
    }

    engine.setEngineMainFile(entrypoint)
    const result = await engine.compileLaTeX()
    const pdfCopy = result.pdf ? new Uint8Array(result.pdf) : null

    const workerPost = (self as unknown as {
      postMessage: (msg: unknown, transfer?: Transferable[]) => void
    }).postMessage
    workerPost(
      {
        ok: result.status === 0 && Boolean(pdfCopy),
        status: result.status,
        log: result.log ?? '',
        pdf: pdfCopy,
      },
      pdfCopy ? [pdfCopy.buffer] : []
    )
  } catch (err) {
    // Reset cached engine on fatal WASM failure so the next compile starts clean.
    enginePromise = null
    self.postMessage({
      ok: false,
      status: 1,
      log: err instanceof Error ? err.message : String(err),
      pdf: null,
    })
  }
}
