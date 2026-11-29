export const MAX_PROJECT_CONTEXT_BYTES = 102400
export const MAX_PROJECT_CONTEXT_FILES = 10

export interface ContextCandidate {
  path: string
  content: string
}

export interface BoundedContextResult {
  files: ContextCandidate[]
  totalBytes: number
  truncated: boolean
  omittedPaths: string[]
}

const DIRECTIVE_RE = /\\(?:input|include|bibliography)\{([^}]+)\}/g

function resolveDirectivePath(baseDir: string, target: string): string[] {
  const clean = target.trim().replace(/^\.\//, '')
  const prefix = baseDir ? `${baseDir}/` : ''
  const withPrefix = `${prefix}${clean}`
  if (/\.[a-z0-9]+$/i.test(clean)) {
    return [withPrefix, clean]
  }
  return [`${withPrefix}.tex`, `${clean}.tex`, `${withPrefix}.bib`, `${clean}.bib`]
}

export function buildBoundedContext(
  activePath: string,
  allTextFiles: Map<string, string>,
  extraSelectedPaths: string[] = []
): BoundedContextResult {
  const orderedPaths: string[] = []
  const visited = new Set<string>()
  const queue: string[] = [activePath, ...extraSelectedPaths]

  while (queue.length > 0) {
    const current = queue.shift()!
    if (visited.has(current) || !allTextFiles.has(current)) continue
    visited.add(current)
    orderedPaths.push(current)

    const content = allTextFiles.get(current) ?? ''
    const slashIdx = current.lastIndexOf('/')
    const baseDir = slashIdx >= 0 ? current.slice(0, slashIdx) : ''

    DIRECTIVE_RE.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = DIRECTIVE_RE.exec(content)) !== null) {
      const rawTargets = match[1].split(',')
      for (const rawTarget of rawTargets) {
        for (const candidate of resolveDirectivePath(baseDir, rawTarget)) {
          if (allTextFiles.has(candidate) && !visited.has(candidate)) {
            queue.push(candidate)
            break
          }
        }
      }
    }
  }

  const encoder = new TextEncoder()
  const files: ContextCandidate[] = []
  const omittedPaths: string[] = []
  let totalBytes = 0
  let truncated = false

  for (const path of orderedPaths) {
    const content = allTextFiles.get(path) ?? ''
    const byteLen = encoder.encode(content).length

    if (
      files.length >= MAX_PROJECT_CONTEXT_FILES ||
      totalBytes + byteLen > MAX_PROJECT_CONTEXT_BYTES
    ) {
      truncated = true
      omittedPaths.push(path)
      continue
    }

    files.push({ path, content })
    totalBytes += byteLen
  }

  return { files, totalBytes, truncated, omittedPaths }
}
