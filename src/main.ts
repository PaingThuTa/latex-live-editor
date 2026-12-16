// Step 1: proves that pdfLaTeX can compile a real CV in the browser.
import { BusyTexRunner, PdfLatex } from 'texlyre-busytex'

const ASSETS = '/core/busytex'

const source = document.querySelector<HTMLTextAreaElement>('#source')!
const preview = document.querySelector<HTMLIFrameElement>('#preview')!
const status = document.querySelector<HTMLElement>('#status')!
const log = document.querySelector<HTMLElement>('#log')!
const button = document.querySelector<HTMLButtonElement>('#compile')!

// ?packs=basic,recommended,extra picks the TeX Live packs to load.
const packs = (
  new URLSearchParams(location.search).get('packs') ?? 'basic,extra'
).split(',')

source.value = String.raw`\documentclass{article}
\begin{document}
Hello from the browser.
\end{document}
`

const runner = new BusyTexRunner({
  busytexBasePath: ASSETS,
  preloadDataPackages: packs.map((pack) => `${ASSETS}/texlive-${pack}.js`),
})
const pdflatex = new PdfLatex(runner)
let pdfUrl = ''

async function compile(): Promise<void> {
  button.disabled = true
  log.textContent = ''
  try {
    if (!runner.isInitialized()) {
      status.textContent = 'Loading LaTeX...'
      await runner.initialize()
    }
    status.textContent = 'Compiling...'
    const start = performance.now()
    const result = await pdflatex.compile({ input: source.value, rerun: true })
    const seconds = ((performance.now() - start) / 1000).toFixed(1)
    if (!result.success || !result.pdf) {
      status.textContent = `Failed in ${seconds}s`
      log.textContent = result.log
      return
    }
    URL.revokeObjectURL(pdfUrl)
    pdfUrl = URL.createObjectURL(
      new Blob([new Uint8Array(result.pdf)], { type: 'application/pdf' })
    )
    preview.src = pdfUrl
    status.textContent = `Compiled in ${seconds}s`
  } catch (error: unknown) {
    status.textContent = 'Engine error'
    log.textContent = error instanceof Error ? error.message : String(error)
  } finally {
    button.disabled = false
  }
}

button.addEventListener('click', () => void compile())
