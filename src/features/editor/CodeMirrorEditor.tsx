import { useEffect, useRef } from 'react'
import { EditorState, StateField, StateEffect, RangeSetBuilder } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, Decoration, type DecorationSet } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language'
import { searchKeymap } from '@codemirror/search'
import { langs } from '@uiw/codemirror-extensions-langs'
import type { DiffLine } from '@/lib/diff'

interface CodeMirrorEditorProps {
  value: string
  readOnly?: boolean
  dark?: boolean
  diffLines?: DiffLine[] | null
  onChange: (nextValue: string) => void
}

const lightTheme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '14px',
    backgroundColor: '#ffffff',
    color: '#000000',
  },
  '.cm-scroller': {
    overflow: 'auto',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    lineHeight: '1.6',
  },
  '.cm-gutters': {
    backgroundColor: '#f6f5f4',
    color: '#615d59',
    borderRight: '1px solid #e6e6e6',
  },
  '.cm-activeLine': { backgroundColor: 'rgba(0,117,222,0.04)' },
  '.cm-activeLineGutter': { backgroundColor: 'rgba(0,117,222,0.08)' },
  '&.cm-focused': { outline: 'none' },
  // Diff decorations
  '.cm-diff-add': { backgroundColor: 'rgba(34,197,94,0.15)', borderLeft: '3px solid #22c55e' },
  '.cm-diff-remove': { backgroundColor: 'rgba(239,68,68,0.12)', borderLeft: '3px solid #ef4444', textDecoration: 'line-through', opacity: '0.7' },
})

const darkTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      fontSize: '14px',
      backgroundColor: '#1a1b1e',
      color: '#d4d4d8',
    },
    '.cm-scroller': {
      overflow: 'auto',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      lineHeight: '1.6',
    },
    '.cm-gutters': {
      backgroundColor: '#141517',
      color: '#6b7280',
      borderRight: '1px solid #2d2f36',
    },
    '.cm-activeLine': { backgroundColor: 'rgba(255,255,255,0.04)' },
    '.cm-activeLineGutter': { backgroundColor: 'rgba(255,255,255,0.07)' },
    '.cm-cursor': { borderLeftColor: '#a78bfa' },
    '.cm-selectionBackground': { backgroundColor: 'rgba(167,139,250,0.25)' },
    '&.cm-focused .cm-selectionBackground': { backgroundColor: 'rgba(167,139,250,0.35)' },
    '&.cm-focused': { outline: 'none' },
    // Diff decorations
    '.cm-diff-add': { backgroundColor: 'rgba(34,197,94,0.14)', borderLeft: '3px solid #22c55e' },
    '.cm-diff-remove': { backgroundColor: 'rgba(239,68,68,0.10)', borderLeft: '3px solid #ef4444', textDecoration: 'line-through', opacity: '0.6' },
  },
  { dark: true }
)

// ── Diff decoration StateField ─────────────────────────────────────────────
const setDiffEffect = StateEffect.define<DiffLine[] | null>()

const diffField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setDiffEffect)) {
        const lines = effect.value
        if (!lines || lines.length === 0) return Decoration.none

        const builder = new RangeSetBuilder<Decoration>()
        const docLines = tr.state.doc.lines
        // Map new-file line numbers to doc positions
        // We only decorate lines that exist in the current doc (afterContent)
        // addLine tracks which 1-indexed line in the new file each doc line corresponds to
        let newLineIdx = 0
        for (let docLine = 1; docLine <= docLines; docLine++) {
          // find the matching DiffLine for this doc line
          while (newLineIdx < lines.length && lines[newLineIdx].newLine === undefined && lines[newLineIdx].type === 'remove') {
            // removed lines don't map to a doc line — they appear as decorations on the next context/add line
            newLineIdx++
          }
          if (newLineIdx >= lines.length) break
          const dl = lines[newLineIdx]
          if (dl.newLine === docLine) {
            const line = tr.state.doc.line(docLine)
            if (dl.type === 'add') {
              builder.add(line.from, line.from, Decoration.line({ class: 'cm-diff-add' }))
            }
            newLineIdx++
          }
        }
        return builder.finish()
      }
    }
    // Keep decorations stable across doc-replace transactions when in diff mode
    return deco.map(tr.changes)
  },
  provide: (f) => EditorView.decorations.from(f),
})

export function CodeMirrorEditor({
  value,
  readOnly = false,
  dark = false,
  diffLines = null,
  onChange,
}: CodeMirrorEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    if (!containerRef.current) return

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        history(),
        bracketMatching(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        langs.tex(),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
        EditorView.lineWrapping,
        EditorState.readOnly.of(readOnly),
        dark ? darkTheme : lightTheme,
        diffField,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString())
          }
        }),
      ],
    })

    const view = new EditorView({ state, parent: containerRef.current })
    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, dark])

  // Sync value externally
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } })
    }
  }, [value])

  // Apply / clear diff decorations
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({ effects: setDiffEffect.of(diffLines ?? null) })
  }, [diffLines])

  return <div ref={containerRef} className="h-full w-full overflow-hidden" />
}
