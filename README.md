# LaTeX Live Editor

A LaTeX editor for CVs that runs fully in the browser. The LaTeX engine is
WebAssembly, so no server compiles or stores your document.

## What it does

- Compiles as you type and shows the PDF beside the source.
- Lists errors with line numbers. Click one to go to the line.
- Opens a `.tex` file, and downloads the `.tex` or the PDF.
- Saves your work in the browser, so a refresh does not lose it.
- Shows a sample PDF at once. LaTeX downloads only on the first edit.

## Limits

- One `.tex` file only: no images, `.cls` files or `\input` files.
- Only the TeX Live basic pack and the CV packages below are included. The app
  names any package that is missing.
- Links in the preview cannot be clicked. They work in the downloaded PDF.
- Tested in Chrome only.

## Run it

```bash
npm install
npm run assets   # downloads about 500 MB of engine files to public/core
npm run dev
npm test         # error parser
npm run packages # rebuild public/cv-packages.json from CTAN
```

To add a package, put its CTAN name in `scripts/build-packages.mjs` and run
`npm run packages`. After you change `src/sample.tex`, update
`public/sample-cv.pdf` with "Download PDF" in the app.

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
The first edit then downloads about 80 MB (gzip): 66 MB of packages and 13 MB
of engine. Later visits use the browser cache.

## Deploy

Each push to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`).
The workflow downloads the engine files, so they are not in this repo.

## License

AGPL-3.0-or-later, because the engine (`texlyre-busytex`) uses AGPL-3.0.
