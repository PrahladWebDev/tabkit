const HINTS = [
  [/Undefined control sequence/, 'LaTeX does not know this command. Check the spelling, or add the package that defines it.'],
  [/Missing \$ inserted/, 'A math symbol such as _ or ^ is outside math mode. Wrap it in $…$, or write \\_ for a plain underscore.'],
  [/File [`'].+\.(sty|cls)' not found/, 'This package is not in the built-in set. Upload the .sty or .cls file to the project to use it.'],
  [/File [`'].+' not found|Unable to load picture/, 'Check that the file is in the project and the name matches exactly, including capital letters.'],
  [/Environment .+ undefined/, 'This environment is not defined. Check the spelling, or add the package that provides it.'],
  [/\\begin\{.+\}.*ended by \\end|Extra \}|Too many \}/, 'The \\begin and \\end pairs, or the { } braces, do not match.'],
  [/Missing \} inserted|Runaway argument|File ended while scanning|Paragraph ended before/, 'A closing } is missing somewhere before this line.'],
  [/Misplaced alignment tab|Extra alignment tab/, 'A table row has too many & columns, or a plain & should be written as \\&.'],
  [/Missing number|Illegal unit/, 'A length or number is expected here, for example 5cm or 12pt.'],
  [/Unicode character/, 'This font has no such character. Switch the compiler to XeLaTeX and pick a font that has it.'],
  [/fontspec.*(XeTeX|LuaTeX)|requires either XeTeX/i, 'Switch the compiler to XeLaTeX.'],
  [/shell.escape/i, 'Packages that run outside programs, like minted, cannot work in a browser. Try listings instead.'],
  [/Missing \\begin\{document\}/, 'There is text before \\begin{document}.'],
]
const hint = (m) => HINTS.find(([re]) => re.test(m))?.[1]
const clean = (f, dir) => {
  const p = f.replace(/^\/work\//, '').replace(/^\.\//, '')
  return f.startsWith('/work/') || !dir ? p : `${dir}/${p}`
}

export function parseLog(log, bib, dir = '') {
  const out = [], seen = new Set(), L = log.split('\n'), stack = []
  const push = (x) => { const k = `${x.level}${x.file}${x.line}${x.msg}`; if (!seen.has(k)) { seen.add(k); out.push({ ...x, hint: x.level === 'error' ? hint(x.msg) : undefined }) } }
  const here = () => { for (let i = stack.length - 1; i >= 0; i--) if (stack[i] && !stack[i].startsWith('/texlive')) return clean(stack[i], dir); return '' }
  for (let i = 0; i < L.length; i++) {
    const l = L[i]
    let m = l.match(/^(\/?[^:()]+\.\w+):(\d+): (.+)$/)
    if (m || (l.startsWith('! ') && !/==> Fatal/.test(l))) {
      let msg = m ? m[3] : l.slice(2), line = m ? +m[2] : 0
      if (/==> Fatal|Emergency stop/.test(msg)) { if (!out.some((x) => x.level === 'error')) push({ level: 'error', file: m && !m[1].startsWith('/texlive') ? clean(m[1], dir) : here(), line, msg: 'LaTeX stopped early and made no PDF.' }); continue }
      let ctx = ''
      for (let j = i + 1; j < Math.min(i + 14, L.length); j++) { const c = L[j].match(/^l\.(\d+) ?(.*)/); if (c) { line ||= +c[1]; ctx = c[2].trim(); break } }
      if (/Undefined control sequence/.test(msg)) { const cmd = (ctx.match(/\\[A-Za-z@]+\*?$|\\.$/) || [])[0]; if (cmd) msg = `Undefined control sequence ${cmd}` }
      const inPkg = m && m[1].startsWith('/texlive')
      push({ level: 'error', file: m && !inPkg ? clean(m[1], dir) : here(), line: inPkg ? 0 : line, msg: msg.replace(/^(LaTeX|Package \S+) Error: /, (x) => (x.startsWith('LaTeX') ? '' : x)), ctx: inPkg ? '' : ctx })
      continue
    }
    m = l.match(/^((?:LaTeX|Package|Class)(?: \S+)? Warning|LaTeX Font Warning): (.*)/)
    if (m) {
      let msg = m[2]
      while (L[i + 1] && !/\.\s*$/.test(msg) && L[i + 1].trim()) msg += ` ${L[++i].replace(/^\([\w.-]+\)\s*/, '').trim()}`
      const line = +(msg.match(/on input line (\d+)/) || [])[1] || 0
      if (!/Rerun|rerun|Label\(s\) may/.test(msg)) push({ level: 'warning', file: here(), line, msg: msg.replace(/ on input line \d+\.?/, '') })
      continue
    }
    m = l.match(/^(Over|Under)full \\([hv])box \(([^)]*)\).*?(?:lines? (\d+))?(?:--\d+)?$/)
    if (m) { push({ level: 'info', file: here(), line: +m[4] || 0, msg: m[1] === 'Over' ? `${m[2] === 'h' ? 'Text runs past the margin' : 'Content runs past the page'} (${m[3]})` : `Loose spacing (${m[3]})` }); continue }
    for (const t of l.matchAll(/\((\/?[\w.~/ -]+?\.\w+)(?=[\s()]|$)|\(|\)/g)) t[0] === ')' ? stack.pop() : stack.push(t[1] || '')
  }
  for (const l of (bib || '').split('\n')) {
    const m = l.match(/^Warning--(.*)/)
    if (m) push({ level: 'warning', file: '', line: 0, msg: `Bibliography: ${m[1]}` })
    else if (/^I (couldn't|found no)/.test(l) && !/found no \\citation/.test(l)) push({ level: 'warning', file: '', line: 0, msg: `Bibliography: ${l}` })
    else if (/---line \d+ of file/.test(l)) { const b = l.match(/^(.*?)---?line (\d+) of file (.+)$/); if (b) push({ level: 'error', file: clean(b[3].trim(), dir), line: +b[2], msg: `Bibliography: ${b[1]}` }) }
  }
  const rank = { error: 0, warning: 1, info: 2 }
  return out.sort((a, b) => rank[a.level] - rank[b.level])
}

/* ---------- SyncTeX: links places in the PDF with lines in the source ---------- */
const SP = 72 / 72.27 / 65536 // scaled points to PDF points
export function parseSync(text, dir = '') {
  if (!text) return null
  const names = {}, pages = []
  let page = null, boxes = []
  const body = text.indexOf('\nContent:'), head = text.slice(0, body)
  const num = (k, d) => +(head.match(new RegExp(`^${k}:(-?\\d+)`, 'm')) || [])[1] || d
  const unit = num('Unit', 1) * (num('Magnification', 1000) / 1000) * SP, ox = num('X Offset', 0) * SP, oy = num('Y Offset', 0) * SP
  for (const l of text.split('\n')) {
    const c = l[0]
    if (c === 'I') { const m = l.match(/^Input:(\d+):(.*)/); if (m && !m[2].startsWith('/texlive')) names[m[1]] = clean(m[2].replace('/./', '/'), dir) }
    else if (c === '{') { page = []; pages[+l.slice(1) - 1] = page; boxes = [] }
    else if (c === '}') page = null
    else if (page && c === ']' || c === ')') boxes.pop()
    else if (page && '[(hvxkg$r'.includes(c)) {
      const m = l.match(/^.(\d+),(\d+)(?:,-?\d+)?:(-?\d+),(-?\d+)(?::(-?\d+),(-?\d+),(-?\d+))?/)
      if (!m) { if (c === '[' || c === '(') boxes.push(null); continue }
      const n = { kind: c, file: names[m[1]], line: +m[2], x: m[3] * unit + ox, y: m[4] * unit + oy, w: (m[5] || 0) * unit, h: (m[6] || 0) * unit, d: (m[7] || 0) * unit, row: boxes.findLast((b) => b?.kind === '(') }
      page.push(n)
      if (c === '[' || c === '(') boxes.push(n)
    }
  }
  return pages
}
export function toPdf(sync, file, line) {
  let best = null
  sync?.forEach((nodes, p) => nodes?.forEach((n) => {
    if (n.file !== file || n.kind === '[' || n.kind === 'v') return
    const off = n.line >= line ? n.line - line : (line - n.line) * 1.5
    if (!best || off < best.off) best = { off, page: p + 1, n }
  }))
  if (!best) return null
  const r = best.n.row || best.n
  return { page: best.page, x: r.x, y: r.y - r.h, w: Math.max(r.w, 20), h: Math.max(r.h + r.d, 8) }
}
export function toSource(sync, page, x, y) {
  let best = null
  for (const n of sync?.[page - 1] || []) {
    if (!n.file || '[('.includes(n.kind)) continue
    const r = n.row || n
    const dy = y < r.y - r.h ? r.y - r.h - y : y > r.y + r.d ? y - r.y - r.d : 0
    const dx = x < n.x ? n.x - x : x > n.x + n.w ? x - n.x - n.w : 0
    const s = dy * 1000 + dx
    if (!best || s < best.s) best = { s, n }
  }
  return best && { file: best.n.file, line: best.n.line }
}
