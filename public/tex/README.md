# LaTeX engine files

Used by the LaTeX Editor. Visitors download them on first use and the browser caches them.

| File | What it holds | When it loads |
|---|---|---|
| `engine.bin`, `busytex.js` | pdfTeX, XeTeX, BibTeX, makeindex as WebAssembly | always |
| `core.bin` | base LaTeX, common packages, Latin Modern fonts | always |
| `tikz.bin` | TikZ, pgfplots, circuitikz, forest and other drawing packages | when a document needs it |
| `extra.bin` | about 2,000 more package files, biblatex, IEEE, ACM, Elsevier, Springer LNCS classes | when needed |
| `fonts.bin`, `icons.bin` | Libertine, newtx, newpx, Fourier and others; Font Awesome | when needed |
| `xetex.bin` | XeLaTeX format, OpenType fonts, Lohit Devanagari | when XeLaTeX is picked |
| `index.json` | which pack each package is in | always |
| `worker.js` | our code that runs it all. After editing it, raise `VERSION` in `src/lib/latex/engine.js` | always |

The `.bin` files are gzip. Do not edit them by hand.

## Sources and licenses
- Engine: [busytex](https://github.com/busytex/busytex), MIT for its scripts, with TeX Live 2023 programs under their own licenses (GPL-2.0-or-later for pdfTeX, MIT-style for XeTeX, and others). Source: https://github.com/busytex/busytex and https://github.com/TeX-Live/texlive-source
- Packages and fonts: TeX Live 2023 as packaged by Debian and Ubuntu, all free software (mostly LPPL, also GPL and OFL). Each package keeps its own license. Source: https://ctan.org
- Changes made here: `biblatex.sty` always uses BibTeX, because Biber cannot run in a browser; one function in `biblatex.bst` is faster; `pdftex.map` draws EC fonts with Latin Modern; `busytex.js` restores its stack after each run.
