import { invertedEffects } from '@codemirror/commands'
import { StreamLanguage } from '@codemirror/language'
import { stex } from '@codemirror/legacy-modes/mode/stex'
import { setDiagnostics } from '@codemirror/lint'
import { StateEffect, StateField } from '@codemirror/state'
import { basicSetup, EditorView } from 'codemirror'

import { parseErrors, type LatexError } from './errors'
import { compile } from './latex'
import { showPdf } from './preview'
import sample from './sample.tex?raw'
import { loadFile, saveFile } from './storage'
import './style.css'

const COMPILE_DELAY_MS = 800
const MAX_FILE_BYTES = 1_000_000

function find<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)
  if (!element) throw new Error(`Missing element: ${id}`)
  return element as T
}

const fileName = find('file-name')
const status = find('status')
const errorList = find<HTMLOListElement>('errors')
const pages = find('pages')
const picker = find<HTMLInputElement>('picker')
const pdfButton = find<HTMLButtonElement>('download-pdf')

const saved = loadFile()
let pdf: Uint8Array | null = null
let timer: number | undefined
let compiling = false
let changedWhileCompiling = false

function setStatus(text: string, state: 'busy' | 'ok' | 'error'): void {
  status.textContent = text
  status.dataset.state = state
}

// The file name is editor state, so undoing "Open" restores it with the text.
const setName = StateEffect.define<string>()
const nameField = StateField.define<string>({
  create: () => saved?.name ?? 'sample-cv.tex',
  update: (value, transaction) =>
    transaction.effects.find((effect) => effect.is(setName))?.value ?? value,
})
const undoName = invertedEffects.of((transaction) =>
  transaction.effects.some((effect) => effect.is(setName))
    ? [setName.of(transaction.startState.field(nameField))]
    : []
)

const editor = new EditorView({
  doc: saved?.source ?? sample,
  parent: find('editor'),
  extensions: [
    basicSetup,
    StreamLanguage.define(stex),
    nameField,
    undoName,
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({ 'aria-label': 'LaTeX source' }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) onEdit()
    }),
  ],
})

function getSource(): string {
  return editor.state.doc.toString()
}

function getName(): string {
  return editor.state.field(nameField)
}

function onEdit(): void {
  fileName.textContent = getName()
  if (!saveFile({ name: getName(), source: getSource() })) {
    setStatus('Not saved: browser storage is off or full', 'error')
  }
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void update(), COMPILE_DELAY_MS)
}

/** Compiles the source. Only one compile runs at a time. */
async function update(): Promise<void> {
  if (compiling) {
    changedWhileCompiling = true
    return
  }
  compiling = true
  setStatus('Loading LaTeX...', 'busy')
  try {
    const result = await compile(
      getSource(),
      (percent) => setStatus(`Downloading LaTeX, ${Math.round(percent)}%`, 'busy'),
      () => setStatus('Compiling...', 'busy')
    )
    const errors = parseErrors(result.log)
    showErrors(errors)
    if (result.pdf) await setPdf(result.pdf)
    if (errors.length > 0 || !result.pdf) {
      const count = Math.max(errors.length, 1)
      setStatus(`${count} ${count === 1 ? 'error' : 'errors'}`, 'error')
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    showErrors([{ line: null, message }])
    setStatus('Could not compile', 'error')
  } finally {
    compiling = false
    if (changedWhileCompiling) {
      changedWhileCompiling = false
      void update()
    }
  }
}

async function setPdf(bytes: Uint8Array): Promise<void> {
  const count = await showPdf(pages, bytes)
  pdf = bytes
  pdfButton.disabled = false
  setStatus(`${count} ${count === 1 ? 'page' : 'pages'}`, 'ok')
}

/** The log can name a line the user has just deleted, so keep it in range. */
function lineAt(number: number) {
  const { doc } = editor.state
  return doc.line(Math.min(Math.max(number, 1), doc.lines))
}

function showErrors(errors: LatexError[]): void {
  errorList.replaceChildren(
    ...errors.map(({ line, message }) => {
      const item = document.createElement('li')
      if (line === null) {
        item.textContent = message
        return item
      }
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = `Line ${line}: ${message}`
      button.addEventListener('click', () => {
        const { from } = lineAt(line)
        editor.dispatch({
          selection: { anchor: from },
          effects: EditorView.scrollIntoView(from, { y: 'center' }),
        })
        editor.focus()
      })
      item.append(button)
      return item
    })
  )
  const diagnostics = errors.flatMap(({ line, message }) => {
    if (line === null) return []
    const { from, to } = lineAt(line)
    return [{ from, to, message, severity: 'error' as const }]
  })
  diagnostics.sort((a, b) => a.from - b.from)
  editor.dispatch(setDiagnostics(editor.state, diagnostics))
}

function download(content: BlobPart, type: string, as: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = as
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function openFile(file: File): Promise<void> {
  if (file.size > MAX_FILE_BYTES) {
    setStatus('That file is larger than 1 MB', 'error')
    return
  }
  const source = await file.text()
  // A normal edit, so undo brings back the text that was here before.
  editor.dispatch({
    changes: { from: 0, to: editor.state.doc.length, insert: source },
    effects: setName.of(file.name),
    selection: { anchor: 0 },
    scrollIntoView: true,
  })
}

find('open').addEventListener('click', () => picker.click())
picker.addEventListener('change', () => {
  const file = picker.files?.[0]
  // Reset, so that choosing the same file again still counts as a change.
  picker.value = ''
  if (file) {
    openFile(file).catch(() => setStatus('Could not read that file', 'error'))
  }
})
find('download-tex').addEventListener('click', () =>
  download(getSource(), 'text/x-tex', getName())
)
pdfButton.addEventListener('click', () => {
  if (pdf) {
    download(new Uint8Array(pdf), 'application/pdf', getName().replace(/\.tex$/i, '') + '.pdf')
  }
})

async function showSample(): Promise<void> {
  const response = await fetch('/sample-cv.pdf')
  if (!response.ok) throw new Error(`Sample PDF: HTTP ${response.status}`)
  await setPdf(new Uint8Array(await response.arrayBuffer()))
}

fileName.textContent = getName()
if (saved && saved.source !== sample) {
  void update()
} else {
  // New visitors see a finished PDF first. LaTeX loads when they start to edit.
  showSample().catch(() => void update())
}
