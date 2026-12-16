# LaTeX Live Editor

A LaTeX editor for CVs that runs fully in the browser. The LaTeX engine is
WebAssembly, so no server compiles or stores your document.

Status: step 1, engine test only.

## Run it

```bash
npm install
npm run assets   # downloads about 500 MB of engine files to public/core
npm run dev
```

## Engine test results (2026-12-17)

Test: a real two-page CV, pdfLaTeX, headless Chrome on a Mac mini, local files.

| TeX Live packs | Result | Compile time |
|---|---|---|
| basic + recommended | Fails, `fullpage.sty` is missing | - |
| basic + extra (326 MB) | Works | 1.0 s |
| basic + 6 CTAN packages (under 1 MB) | Works, same PDF size | 1.0 s |

The six packages: `preprint`, `titlesec`, `marvosym`, `enumitem`, `lastpage`,
`charter`.

Decision for the first version: ship the basic pack and a small CV package set.
The first visit then downloads about 75 MB (gzip): 63 MB of packages and 12 MB
of engine.

## License

AGPL-3.0-or-later, because the engine (`texlyre-busytex`) uses AGPL-3.0.
