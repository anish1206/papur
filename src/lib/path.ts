export const MAX_PATH_LENGTH = 240
export const MAX_FILE_BYTES = 5 * 1024 * 1024
export const MAX_PROJECT_BYTES = 25 * 1024 * 1024
export const MAX_PROJECTS_PER_USER = 10

export function validateRelativePath(path: string): string | null {
  if (!path || path.length > MAX_PATH_LENGTH) {
    return 'Path must be between 1 and 240 characters.'
  }
  if (path.includes('\\') || path.includes('\0')) {
    return 'Path cannot contain backslashes or null bytes.'
  }
  if (path.startsWith('/') || path.endsWith('/') || path.includes('//')) {
    return 'Path must be a clean relative POSIX path.'
  }
  const segments = path.split('/')
  if (segments.some((s) => s === '' || s === '.' || s === '..')) {
    return 'Path cannot contain empty, ".", or ".." segments.'
  }
  return null
}

export function isTextEditablePath(path: string): boolean {
  const lower = path.toLowerCase()
  return (
    lower.endsWith('.tex') ||
    lower.endsWith('.bib') ||
    lower.endsWith('.sty') ||
    lower.endsWith('.cls') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md')
  )
}

// Verify magic bytes instead of trusting file extensions or browser MIME types.
export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array
): 'image/png' | 'image/jpeg' | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }
  return null
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
