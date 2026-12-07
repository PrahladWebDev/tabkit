import { useEffect, useMemo, useRef, useState } from 'react'
import DOMPurify from 'dompurify'
import TurndownService from 'turndown'
import { Btn } from '../components/UI.jsx'
import { downloadBlob } from '../lib/utils.js'

const START = String.raw`\title{My Document}
\author{Your Name}
\maketitle

\section{Introduction}
Write on the left. This is \textbf{bold}, this is \emph{italic}.

\section{Mathematics}
$$ E = mc^2 $$

\begin{itemize}
\item First point
\item Second point
\end{itemize}

\begin{tabular}{ll}
Name & Value \\
Alpha & 1 \\
\end{tabular}
`
const KEY = 'tabkit-latex'
const SNIPS = [['Bold', '\\textbf{text}'], ['Italic', '\\emph{text}'], ['Section', '\\section{Title}'], ['List', '\\begin{itemize}\n\\item One\n\\end{itemize}'], ['Equation', '$$ a^2+b^2=c^2 $$'], ['Table', '\\begin{tabular}{ll}\nA & B \\\\\n\\end{tabular}']]

// Lightweight preview converter: common commands only, not a TeX engine.
function toHtml(src) {
  const meta = (k) => src.match(new RegExp(`\\\\${k}\\{([^}]*)\\}`))?.[1] || ''
  const esc = (s) => s.replace(/&(?!amp;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  let s = src.replace(/(^|[^\\])%.*$/gm, '$1')
  if (s.includes('\\begin{document}')) s = s.split('\\begin{document}')[1].split('\\end{document}')[0]
  s = s.replace(/\\(title|author|date)\{[^}]*\}/g, '').replace(/&/g, '\u0001').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  s = s.replace(/\\maketitle/, () => `<h1>${esc(meta('title'))}</h1><p><i>${esc(meta('author'))}</i></p>`)
    .replace(/\\begin\{tabular\}\{[^}]*\}([\s\S]*?)\\end\{tabular\}/g, (_, b) => `<table border="1" cellpadding="6">${b.replace(/\\(hline|toprule|midrule|bottomrule)/g, '').split('\\\\').filter((r) => r.trim()).map((r) => `<tr>${r.split('\u0001').map((c) => `<td>${c.trim()}</td>`).join('')}</tr>`).join('')}</table>`)
    .replace(/\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]/g, (_, a, b) => `<pre>${(a || b).trim()}</pre>`)
    .replace(/\$([^$\n]+)\$/g, '<code>$1</code>')
    .replace(/\\(sub)?(sub)?section\*?\{([^}]*)\}/g, (_, a, b, t) => { const n = 2 + !!a + !!b; return `<h${n}>${t}</h${n}>` })
    .replace(/\\textbf\{([^}]*)\}/g, '<b>$1</b>').replace(/\\(emph|textit)\{([^}]*)\}/g, '<i>$2</i>').replace(/\\texttt\{([^}]*)\}/g, '<code>$1</code>')
    .replace(/\\begin\{itemize\}/g, '<ul>').replace(/\\end\{itemize\}/g, '</ul>').replace(/\\begin\{enumerate\}/g, '<ol>').replace(/\\end\{enumerate\}/g, '</ol>')
    .replace(/\\item\s*(.*)/g, '<li>$1</li>')
    .replace(/\\(documentclass|usepackage)(\[[^\]]*\])?\{[^}]*\}/g, '').replace(/\\(begin|end)\{[^}]*\}/g, '')
    .replace(/\\([%_#&$])/g, '$1').replace(/\\\\/g, '<br>').replace(/\u0001/g, '&amp;')
  return DOMPurify.sanitize(s.split(/\n\s*\n/).map((p) => (/^\s*<(h\d|ul|ol|table|pre|p)/.test(p) ? p : `<p>${p}</p>`)).join('\n'))
}
const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Georgia,serif;max-width:46rem;margin:2rem auto;line-height:1.6}table{border-collapse:collapse}</style></head><body>${body}</body></html>`

export default function LatexEditor() {
  const [tex, setTex] = useState(() => { try { return localStorage.getItem(KEY) ?? START } catch { return START } })
  const ref = useRef(null)
  useEffect(() => { try { localStorage.setItem(KEY, tex) } catch { /* storage unavailable */ } }, [tex])
  const html = useMemo(() => toHtml(tex), [tex])
  const outline = [...tex.matchAll(/\\(?:sub)*section\*?\{([^}]*)\}/g)]
  const insert = (t) => { const el = ref.current; el.setRangeText(t, el.selectionStart, el.selectionEnd, 'end'); setTex(el.value); el.focus() }
  const jump = (i) => { const el = ref.current; el.focus(); el.setSelectionRange(i, i); el.scrollTop = (tex.slice(0, i).split('\n').length - 1) * 22 }
  const save = (data, ext, type) => downloadBlob(new Blob([data], { type }), `document.${ext}`)
  const print = () => { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.onload = () => { f.contentWindow.print(); setTimeout(() => f.remove(), 60000) }; f.srcdoc = page(html); document.body.appendChild(f) }
  const EXPORTS = [
    ['PDF (print)', print],
    ['Word .doc', () => save(page(html), 'doc', 'application/msword')],
    ['HTML', () => save(page(html), 'html', 'text/html')],
    ['Markdown', () => save(new TurndownService({ headingStyle: 'atx' }).turndown(html), 'md', 'text/markdown')],
    ['Plain text', () => save(new DOMParser().parseFromString(html, 'text/html').body.textContent, 'txt', 'text/plain')],
    ['LaTeX .tex', () => save(tex, 'tex', 'application/x-tex')],
  ]
  const open = async (e) => { const f = e.target.files[0]; if (f) setTex(await f.text()); e.target.value = '' }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {SNIPS.map(([n, t]) => <Btn key={n} size="sm" onClick={() => insert(t)}>{n}</Btn>)}
        <label className="ml-auto cursor-pointer text-sm underline">Open .tex<input type="file" accept=".tex,.txt" hidden onChange={open} /></label>
      </div>
      {outline.length > 0 && <nav aria-label="Outline" className="flex gap-2 overflow-x-auto">{outline.map((m) => <button key={m.index} onClick={() => jump(m.index)} className="cursor-pointer whitespace-nowrap rounded-full bg-soft px-3 py-1 text-[13px]">{m[1]}</button>)}</nav>}
      <div className="grid gap-4 lg:grid-cols-2">
        <textarea ref={ref} value={tex} onChange={(e) => setTex(e.target.value)} spellCheck={false} aria-label="LaTeX source" className="h-[34rem] resize-y rounded-xl border border-line bg-surface p-4 font-mono text-sm leading-[22px]" />
        <div className="h-[34rem] overflow-auto rounded-xl bg-soft p-4"><article className="prose-lite min-h-full bg-white p-8 font-serif text-black shadow-md" dangerouslySetInnerHTML={{ __html: html }} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3"><span className="mr-2 text-sm font-semibold">Export as</span>{EXPORTS.map(([n, fn]) => <Btn key={n} size="sm" onClick={fn}>{n}</Btn>)}</div>
      <p className="text-[13px] text-muted">The preview covers common commands. Math shows as source, and packages and TikZ are not compiled.</p>
    </div>
  )
}
