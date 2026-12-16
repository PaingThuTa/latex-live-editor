// Bundles the CTAN packages that CVs often need into public/cv-packages.json.
// Run it again to add a package or to update them all.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const PACKAGES = ['preprint', 'titlesec', 'marvosym', 'enumitem', 'lastpage', 'charter']
const MIRROR = 'https://mirror.ctan.org/systems/texlive/tlnet/archive'
const NEEDED = /\.(sty|def|fd|tss|tfm|vf|pfb|map|enc)$/

const dir = mkdtempSync(join(tmpdir(), 'cv-packages-'))
try {
  const files = {}
  for (const name of PACKAGES) {
    const response = await fetch(`${MIRROR}/${name}.tar.xz`)
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`)
    const archive = join(dir, `${name}.tar.xz`)
    writeFileSync(archive, Buffer.from(await response.arrayBuffer()))
    execFileSync('tar', ['-xJf', archive, '-C', dir])
  }
  for (const path of readdirSync(dir, { recursive: true }).sort()) {
    if (NEEDED.test(path)) {
      files[basename(path)] = readFileSync(join(dir, path)).toString('base64')
    }
  }
  writeFileSync('public/cv-packages.json', JSON.stringify(files))
  console.log(`${Object.keys(files).length} files from ${PACKAGES.length} packages`)
} finally {
  rmSync(dir, { recursive: true })
}
