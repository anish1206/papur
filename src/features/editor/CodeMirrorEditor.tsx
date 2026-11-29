import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language'
import { searchKeymap } from '@codemirror/search'
import { langs } from '@uiw/codemirror-extensions-langs'

interface CodeMirrorEditorProps {
  value: string
  readOnly?: boolean
  dark?: boolean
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
  },
  { dark: true }
)

export function CodeMirrorEditor({
  value,
  readOnly = false,
  dark = false,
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
    // Reinitialize when readOnly or dark toggles; value syncs via effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, dark])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } })
    }
  }, [value])

  return <div ref={containerRef} className="h-full w-full overflow-hidden" />
}
