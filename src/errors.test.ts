import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseErrors } from './errors.ts'

test('finds the message and line of an error', () => {
  const log = [
    '(./main.tex',
    '! Undefined control sequence.',
    'l.12 \\resumeItm',
    '              {Built a thing}',
    'The control sequence at the end of the top line',
  ].join('\n')
  assert.deepEqual(parseErrors(log), [
    { line: 12, message: 'Undefined control sequence: \\resumeItm' },
  ])
})

test('names a missing package in plain words', () => {
  const log = [
    "! LaTeX Error: File `fontawesome5.sty' not found.",
    '',
    'Type X to quit or <RETURN> to proceed,',
    'l.4 \\usepackage',
    '               {xcolor}^^M',
  ].join('\n')
  assert.deepEqual(parseErrors(log), [
    {
      line: 4,
      message: 'The package "fontawesome5" is not included in this editor yet.',
    },
  ])
})

test('keeps errors apart, drops repeats and the closing summary', () => {
  const log = [
    '! Missing $ inserted.',
    '<inserted text>',
    'l.7 50%_',
    '! Missing $ inserted.',
    'l.7 50%_more',
    '! Emergency stop.',
    '<*> main.tex',
    '!  ==> Fatal error occurred, no output PDF file produced!',
  ].join('\n')
  assert.deepEqual(parseErrors(log), [
    { line: 7, message: 'Missing $ inserted.' },
  ])
})

test('reports a stop when it is the only error', () => {
  assert.deepEqual(parseErrors('! Emergency stop.\n<*> main.tex'), [
    {
      line: null,
      message:
        'LaTeX stopped early. Check that \\begin{document} and \\end{document} are there.',
    },
  ])
})

test('returns nothing for a clean log', () => {
  assert.deepEqual(parseErrors('Output written on main.pdf (2 pages).'), [])
})
