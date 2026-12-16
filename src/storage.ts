export interface SavedFile {
  name: string
  source: string
}

const KEY = 'latex-live-editor:file'

export function loadFile(): SavedFile | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (typeof value !== 'object' || value === null) return null
    const { name, source } = value as Partial<SavedFile>
    if (typeof name !== 'string' || typeof source !== 'string') return null
    return { name, source }
  } catch {
    // Storage is blocked or the value is damaged: start with the sample.
    return null
  }
}

/** Returns false when the browser refuses to save, for example when it is full. */
export function saveFile(file: SavedFile): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(file))
    return true
  } catch {
    return false
  }
}
