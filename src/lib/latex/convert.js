import DOMPurify from 'dompurify'
import TurndownService from 'turndown'

// Rough conversion for the Word, HTML, Markdown and text exports. The PDF comes from the real engine instead.
export function toHtml(src) {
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
export const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Georgia,serif;max-width:46rem;margin:2rem auto;line-height:1.6}table{border-collapse:collapse}</style></head><body>${body}</body></html>`


// Pulls \input and \include files into one source.
export function flatten(files, main, depth = 0) {
  const dir = main.includes('/') ? main.slice(0, main.lastIndexOf('/') + 1) : ''
  return String(files[main] ?? '').replace(/^([^%\n]*?)\\(?:input|include|subfile)\{([^}]+)\}/gm, (all, pre, n) => {
    const p = [dir + n, `${dir}${n}.tex`, n, `${n}.tex`].find((x) => typeof files[x] === 'string')
    return p && depth < 8 ? pre + flatten(files, p, depth + 1) : all
  })
}
export const EXPORTS = {
  Word: (html) => [page(html), 'doc', 'application/msword'],
  HTML: (html) => [page(html), 'html', 'text/html'],
  Markdown: (html) => [new TurndownService({ headingStyle: 'atx' }).turndown(html), 'md', 'text/markdown'],
  'Plain text': (html) => [new DOMParser().parseFromString(html, 'text/html').body.textContent, 'txt', 'text/plain'],
}
export function countWords(src) {
  let s = src.replace(/(^|[^\\])%.*$/gm, '$1')
  if (s.includes('\\begin{document}')) s = s.split('\\begin{document}')[1].split('\\end{document}')[0]
  const math = (s.match(/\\begin\{(equation|align|gather|multline)\*?\}|\$\$|\\\[/g) || []).length
  s = s.replace(/\\begin\{(equation|align|gather|multline|tikzpicture|lstlisting|verbatim)\*?\}[\s\S]*?\\end\{\1\*?\}/g, ' ').replace(/\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\]|\$[^$]*\$|\\\([\s\S]*?\\\)/g, ' ')
    .replace(/\\(?:begin|end|label|ref|eqref|cref|autoref|cite\w*|usepackage|bibliography\w*|includegraphics|input|include|vspace|hspace|url)\*?(?:\[[^\]]*\])*\{[^}]*\}/g, ' ').replace(/\\[A-Za-z]+\*?(?:\[[^\]]*\])?/g, ' ').replace(/[{}~\\&]/g, ' ')
  const words = s.match(/[\p{L}\p{N}\p{M}][\p{L}\p{N}\p{M}'’-]*/gu) || []
  return { words: words.length, chars: words.join('').length, math }
}
