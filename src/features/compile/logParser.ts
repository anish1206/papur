export interface BuildDiagnostic {
  severity: 'error' | 'warning'
  file: string
  line: number | null
  message: string
}

// Strip ANSI/control characters before rendering compiler logs in the UI.
export function sanitizeCompilerLog(raw: string): string {
  return raw.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
}

export function parseLatexDiagnostics(rawLog: string): BuildDiagnostic[] {
  const clean = sanitizeCompilerLog(rawLog)
  const lines = clean.split(/\r?\n/)
  const diagnostics: BuildDiagnostic[] = []
  let currentFile = 'main.tex'

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const fileMatch = line.match(/\(\.?\/?([^\s()]+\.tex)/)
    if (fileMatch) {
      currentFile = fileMatch[1]
    }

    if (line.startsWith('! ')) {
      let errLine: number | null = null
      for (let j = i + 1; j < Math.min(i + 5, lines.length); j += 1) {
        const lMatch = lines[j].match(/^l\.(\d+)/)
        if (lMatch) {
          errLine = Number(lMatch[1])
          break
        }
      }
      diagnostics.push({
        severity: 'error',
        file: currentFile,
        line: errLine,
        message: line.slice(2).trim(),
      })
    } else if (/LaTeX Warning:/i.test(line)) {
      const lineNumMatch = line.match(/input line (\d+)/i)
      diagnostics.push({
        severity: 'warning',
        file: currentFile,
        line: lineNumMatch ? Number(lineNumMatch[1]) : null,
        message: line.replace(/^LaTeX Warning:\s*/i, '').trim(),
      })
    }
  }

  return diagnostics
}
