export interface LatexError {
  /** Line in the source, starting at 1. Null when the log does not give one. */
  line: number | null
  message: string
}

const MISSING_PACKAGE = /File `([^']+)\.sty' not found/
// TeX prints these after the real error, so they add nothing next to it.
const STOPPED = /^(Emergency stop|\s*==> Fatal error)/
const STOPPED_EARLY: LatexError = {
  line: null,
  message:
    'LaTeX stopped early. Check that \\begin{document} and \\end{document} are there.',
}

export function parseErrors(log: string): LatexError[] {
  // Each error starts with "!" at the start of a line. "l.12 ..." gives its line.
  const blocks = log.split(/^! ?/m).slice(1)
  const errors = blocks.map((block): LatexError => {
    const message = block.split('\n', 1)[0].trim()
    const location = /^l\.(\d+) ?(.*)$/m.exec(block)
    const line = location ? Number(location[1]) : null

    const missing = MISSING_PACKAGE.exec(message)
    if (missing) {
      return {
        line,
        message: `The package "${missing[1]}" is not included in this editor yet.`,
      }
    }
    const command = /\\[A-Za-z@]+\s*$/.exec(location?.[2] ?? '')
    if (message === 'Undefined control sequence.' && command) {
      return { line, message: `Undefined control sequence: ${command[0].trim()}` }
    }
    return { line, message }
  })

  const real = errors.filter((error) => !STOPPED.test(error.message))
  const shown = real.length > 0 || errors.length === 0 ? real : [STOPPED_EARLY]
  return shown.filter(
    (error, index) =>
      shown.findIndex(
        (other) => other.line === error.line && other.message === error.message
      ) === index
  )
}
