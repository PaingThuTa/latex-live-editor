import { BusyTexRunner, PdfLatex, type FileInput } from 'texlyre-busytex'

// Absolute, because the engine's worker does not know the page address.
const ASSETS = new URL('core/busytex', document.baseURI).href
const TIMEOUT_MS = 30_000
// Size of texlive-basic.data. The server reports the gzip size, but progress
// counts unpacked bytes, so its own percentage goes past 100.
const PACK_BYTES = 92_785_062

export interface CompileOutput {
  pdf: Uint8Array | null
  log: string
}

let runner: BusyTexRunner | null = null
let cvPackages: Promise<FileInput[]> | null = null

async function loadCvPackages(): Promise<FileInput[]> {
  const response = await fetch('cv-packages.json')
  if (!response.ok) throw new Error(`CV packages: HTTP ${response.status}`)
  const files: Record<string, string> = await response.json()
  return Object.entries(files).map(([path, base64]) => ({
    path,
    content: Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
  }))
}

/** Downloads and starts LaTeX on the first call. Later calls return at once. */
async function start(
  onProgress: (percent: number) => void
): Promise<{ engine: BusyTexRunner; packages: FileInput[] }> {
  cvPackages ??= loadCvPackages()
  runner ??= new BusyTexRunner({
    busytexBasePath: ASSETS,
    preloadDataPackages: [`${ASSETS}/texlive-basic.js`],
    onDownloadProgress: ({ loaded }) =>
      onProgress(Math.min((loaded / PACK_BYTES) * 100, 100)),
  })
  const engine = runner
  try {
    const [packages] = await Promise.all([
      cvPackages,
      engine.isInitialized() ? undefined : engine.initialize(),
    ])
    return { engine, packages }
  } catch (error: unknown) {
    // Forget the failed download, so the next compile tries again.
    cvPackages = null
    stop()
    throw error
  }
}

function stop(): void {
  runner?.terminate()
  runner = null
}

export async function compile(
  source: string,
  onProgress: (percent: number) => void,
  onStart: () => void
): Promise<CompileOutput> {
  const { engine, packages } = await start(onProgress)
  onStart()

  // The font maps go on the same line as the source, so line numbers stay right.
  const maps = packages
    .filter(({ path }) => path.endsWith('.map'))
    .map(({ path }) => `\\pdfmapfile{+${path}}`)
    .join('')

  let timer: number | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      // A LaTeX loop never ends by itself. Only stopping the worker ends it.
      stop()
      reject(new Error('LaTeX took more than 30 seconds, so it was stopped.'))
    }, TIMEOUT_MS)
  })
  try {
    const result = await Promise.race([
      new PdfLatex(engine).compile({
        input: maps + source,
        rerun: true,
        additionalFiles: packages,
      }),
      timeout,
    ])
    return { pdf: result.pdf?.length ? result.pdf : null, log: result.log }
  } finally {
    window.clearTimeout(timer)
  }
}
