import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerSrc

const PAGE_WIDTH = 900

/** Draws every page, then swaps them in at once, so the scroll position stays. */
export async function showPdf(container: HTMLElement, pdf: Uint8Array): Promise<number> {
  // pdf.js takes over the bytes it gets, so give it a copy.
  const task = getDocument({ data: pdf.slice() })
  try {
    const doc = await task.promise
    const pages: HTMLCanvasElement[] = []
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number)
      const scale = (PAGE_WIDTH / page.getViewport({ scale: 1 }).width) * 2
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      canvas.setAttribute('role', 'img')
      canvas.setAttribute('aria-label', `Page ${number} of ${doc.numPages}`)
      await page.render({ canvas, viewport }).promise
      pages.push(canvas)
    }
    const { scrollTop } = container
    container.replaceChildren(...pages)
    container.scrollTop = scrollTop
    return doc.numPages
  } finally {
    await task.destroy()
  }
}
