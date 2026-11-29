export interface DiffLine {
  type: 'context' | 'add' | 'remove'
  text: string
  oldLine?: number
  newLine?: number
}

// Myers-style LCS line diff bounded for interactive UI review of LaTeX files.
export function computeLineDiff(before: string, after: string): DiffLine[] {
  const a = before.split('\n')
  const b = after.split('\n')
  const m = a.length
  const n = b.length

  if (m * n > 2_500_000) {
    return [
      ...a.map((text, idx) => ({ type: 'remove' as const, text, oldLine: idx + 1 })),
      ...b.map((text, idx) => ({ type: 'add' as const, text, newLine: idx + 1 })),
    ]
  }

  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1))
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
      }
    }
  }

  const result: DiffLine[] = []
  let i = 0
  let j = 0
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'context', text: a[i], oldLine: i + 1, newLine: j + 1 })
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'remove', text: a[i], oldLine: i + 1 })
      i += 1
    } else {
      result.push({ type: 'add', text: b[j], newLine: j + 1 })
      j += 1
    }
  }
  while (i < m) {
    result.push({ type: 'remove', text: a[i], oldLine: i + 1 })
    i += 1
  }
  while (j < n) {
    result.push({ type: 'add', text: b[j], newLine: j + 1 })
    j += 1
  }

  return result
}
