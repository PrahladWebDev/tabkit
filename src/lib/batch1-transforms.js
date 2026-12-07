// Batch 1: extra text-in / text-out tools. Merged into `more` by transforms2.js.
import Papa from 'papaparse'
import yaml from 'js-yaml'

const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const num = (key, label, def) => ({ key, label, type: 'number', default: String(def) })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const wordsOf = (s) => s.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const cell = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))
const rows = (s) => {
  const j = JSON.parse(s)
  const arr = Array.isArray(j) ? j : [j]
  if (!arr.length) throw new Error('The JSON array is empty.')
  const head = []
  arr.forEach((o) => Object.keys(o && typeof o === 'object' ? o : { value: o }).forEach((k) => { if (!head.includes(k)) head.push(k) }))
  return { head, body: arr.map((o) => head.map((k) => cell((o && typeof o === 'object' ? o : { value: o })[k]))) }
}
const syll = (w) => {
  w = w.toLowerCase().replace(/[^a-z]/g, '')
  if (!w) return 0
  if (w.length <= 3) return 1
  w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '')
  const m = w.match(/[aeiouy]{1,2}/g)
  return Math.max(1, m ? m.length : 1)
}
const STOP = new Set('a an and are as at be but by for from had has have he her his i if in into is it its me my no not of on or our she so than that the their them then there these they this to was we were what when which who will with you your'.split(' '))
const FLIP = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', 1: '⇂', 2: 'ᄅ', 3: 'Ɛ', 4: 'ㄣ', 5: 'ϛ', 6: '9', 7: 'ㄥ', 8: '8', 9: '6', 0: '0', '.': '˙', ',': "'", "'": ',', '"': '„', '!': '¡', '?': '¿', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', _: '‾' }
const LEET = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7', b: '8', g: '9', l: '1' }

function infer(v) {
  if (v === null) return { type: 'null' }
  if (Array.isArray(v)) {
    if (!v.length) return { type: 'array', items: {} }
    const kinds = [...new Set(v.map((x) => JSON.stringify(infer(x))))]
    return { type: 'array', items: kinds.length === 1 ? JSON.parse(kinds[0]) : { anyOf: kinds.map((k) => JSON.parse(k)) } }
  }
  if (typeof v === 'object') {
    const keys = Object.keys(v)
    return { type: 'object', properties: Object.fromEntries(keys.map((k) => [k, infer(v[k])])), required: keys }
  }
  if (typeof v === 'number') return { type: Number.isInteger(v) ? 'integer' : 'number' }
  return { type: typeof v }
}

function parseUA(ua) {
  const m = (re) => (ua.match(re) || [])[1]
  let browser = 'Unknown', ver
  if ((ver = m(/Edg(?:e|A|iOS)?\/([\d.]+)/))) browser = 'Microsoft Edge'
  else if ((ver = m(/OPR\/([\d.]+)/))) browser = 'Opera'
  else if ((ver = m(/SamsungBrowser\/([\d.]+)/))) browser = 'Samsung Internet'
  else if ((ver = m(/(?:Chrome|CriOS)\/([\d.]+)/))) browser = 'Chrome'
  else if ((ver = m(/(?:Firefox|FxiOS)\/([\d.]+)/))) browser = 'Firefox'
  else if (/Safari\//.test(ua) && (ver = m(/Version\/([\d.]+)/))) browser = 'Safari'
  else if ((ver = m(/(?:MSIE |rv:)([\d.]+)/)) && /Trident|MSIE/.test(ua)) browser = 'Internet Explorer'
  let os = 'Unknown', osv
  if ((osv = m(/Windows NT ([\d.]+)/))) { os = 'Windows'; osv = { '10.0': '10 / 11', '6.3': '8.1', '6.2': '8', '6.1': '7' }[osv] || osv }
  else if ((osv = m(/Android ([\d.]+)/))) os = 'Android'
  else if ((osv = m(/(?:iPhone|CPU) OS ([\d_]+)/))) { os = 'iOS'; osv = osv.replace(/_/g, '.') }
  else if ((osv = m(/Mac OS X ([\d_.]+)/))) { os = 'macOS'; osv = osv.replace(/_/g, '.') }
  else if (/CrOS/.test(ua)) os = 'ChromeOS'
  else if (/Linux/.test(ua)) os = 'Linux'
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /Mobi|iPhone|Android/.test(ua) ? 'Mobile' : 'Desktop'
  const engine = /Trident/.test(ua) ? 'Trident' : /Gecko\/\d/.test(ua) && !/like Gecko/.test(ua) ? 'Gecko' : /AppleWebKit/.test(ua) ? (/Chrome|Edg|OPR/.test(ua) ? 'Blink' : 'WebKit') : 'Unknown'
  const bot = /bot|crawl|spider|slurp|bing|facebookexternalhit/i.test(ua)
  return [`Browser: ${browser}${ver ? ' ' + ver : ''}`, `OS: ${os}${osv ? ' ' + osv : ''}`, `Device: ${device}`, `Engine: ${engine}`, `Bot or crawler: ${bot ? 'Yes' : 'No'}`].join('\n')
}

export const batch1 = {
  'readability-score': {
    inLabel: 'Text', outLabel: 'Readability', sample: 'Short sentences help. They make writing easy to follow. Long, winding sentences with many clauses and unusual vocabulary tend to be much harder for most readers to understand.',
    run: (s) => {
      const w = s.match(/[A-Za-z']+/g) || [], sen = Math.max(1, (s.match(/[^.!?]+[.!?]+(\s|$)/g) || []).length || 1)
      if (!w.length) throw new Error('Add some English text.')
      const sy = w.reduce((a, x) => a + syll(x), 0)
      const fre = 206.835 - 1.015 * (w.length / sen) - 84.6 * (sy / w.length)
      const fk = 0.39 * (w.length / sen) + 11.8 * (sy / w.length) - 15.59
      const band = fre >= 90 ? 'Very easy (about 5th grade)' : fre >= 80 ? 'Easy' : fre >= 70 ? 'Fairly easy' : fre >= 60 ? 'Plain English (8th–9th grade)' : fre >= 50 ? 'Fairly difficult' : fre >= 30 ? 'Difficult (college)' : 'Very difficult'
      return [`Flesch reading ease: ${fre.toFixed(1)}  (${band})`, `Flesch–Kincaid grade level: ${Math.max(0, fk).toFixed(1)}`, '', `Words: ${w.length}`, `Sentences: ${sen}`, `Syllables: ${sy}`, `Average words per sentence: ${(w.length / sen).toFixed(1)}`, `Average syllables per word: ${(sy / w.length).toFixed(2)}`].join('\n')
    },
  },
  'reading-time': {
    inLabel: 'Text', outLabel: 'Estimate', sample: 'Paste an article or blog post here and see how long it takes to read.',
    options: [num('wpm', 'Reading speed (words/min)', 238)],
    run: (s, o) => {
      const n = (s.match(/\S+/g) || []).length, wpm = Math.max(50, +o.wpm || 238)
      const fmt = (m) => (m < 1 ? `${Math.max(1, Math.round(m * 60))} sec` : `${Math.floor(m)} min ${Math.round((m % 1) * 60)} sec`)
      return [`Words: ${n}`, `Reading time (${wpm} wpm): ${fmt(n / wpm)}`, `Speaking time (130 wpm): ${fmt(n / 130)}`, `Skimming time (600 wpm): ${fmt(n / 600)}`].join('\n')
    },
  },
  'keyword-density': {
    inLabel: 'Text', outLabel: 'Top keywords', sample: 'Fast tools for fast work. Tools that run in the browser keep your files private, and private tools build trust.',
    options: [sel('stop', 'Ignore common words', [['yes', 'Yes'], ['no', 'No']]), num('min', 'Minimum letters', 3), sel('n', 'Phrase length', [['1', 'Single words'], ['2', '2-word phrases'], ['3', '3-word phrases']])],
    run: (s, o) => {
      const all = wordsOf(s), n = +o.n, min = +o.min || 1, map = new Map()
      for (let i = 0; i <= all.length - n; i++) {
        const g = all.slice(i, i + n)
        if (o.stop === 'yes' && (n === 1 ? STOP.has(g[0]) : STOP.has(g[0]) || STOP.has(g[n - 1]))) continue
        if (g.some((x) => x.length < min)) continue
        const k = g.join(' '); map.set(k, (map.get(k) || 0) + 1)
      }
      const top = [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 30)
      if (!top.length) throw new Error('No keywords found. Try lowering the minimum letters.')
      return [`Total words: ${all.length}`, '', ...top.map(([k, c]) => `${k.padEnd(24)} ${String(c).padStart(4)}   ${((c / all.length) * 100).toFixed(2)}%`)].join('\n')
    },
  },
  'upside-down-text': { inLabel: 'Text', outLabel: 'Upside-down text', sample: 'Hello, world!', run: (s) => Array.from(s.toLowerCase()).map((c) => FLIP[c] || c).reverse().join('') },
  'leet-speak': {
    inLabel: 'Text', outLabel: 'L33t', sample: 'Elite hackers write like this',
    options: [sel('lvl', 'Strength', [['1', 'Light (a e i o)'], ['2', 'Medium'], ['3', 'Heavy']], '2')],
    run: (s, o) => { const keys = { 1: 'aeio', 2: 'aeiost', 3: 'aeiostblg' }[o.lvl]; return Array.from(s).map((c) => (keys.includes(c.toLowerCase()) ? LEET[c.toLowerCase()] : c)).join('') },
  },
  'zalgo-text': {
    inLabel: 'Text', outLabel: 'Zalgo', sample: 'The text that cannot be unseen',
    options: [num('amt', 'Chaos (1-10)', 4)],
    run: (s, o) => {
      const n = Math.min(10, Math.max(1, +o.amt || 4)), r = () => String.fromCharCode(0x300 + Math.floor(Math.random() * 112))
      return Array.from(s).map((c) => (/\s/.test(c) ? c : c + Array.from({ length: n }, r).join(''))).join('')
    },
  },
  'pig-latin': {
    inLabel: 'English', outLabel: 'Pig Latin', sample: 'The quick brown fox jumps over the lazy dog',
    run: (s) => s.replace(/[A-Za-z]+/g, (w) => {
      const lower = w.toLowerCase(), m = lower.match(/^([^aeiou]+)(.*)$/)
      let r = !m || !m[1] ? lower + 'way' : m[2] + m[1] + 'ay'
      if (m && m[1] && /^qu/.test(lower)) r = lower.slice(2) + 'quay'
      return w[0] === w[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r
    }),
  },
  'bionic-reading': {
    inLabel: 'Text', outLabel: 'Markdown (bold word starts)', ext: 'md', sample: 'Bionic reading bolds the first half of each word so your eyes glide across the line.',
    run: (s) => s.replace(/[\p{L}\p{N}]+/gu, (w) => { const k = Math.ceil(w.length / 2); return `**${w.slice(0, k)}**${w.slice(k)}` }),
  },
  'json-to-markdown-table': {
    inLabel: 'JSON array', outLabel: 'Markdown table', ext: 'md', sample: '[{"name":"Ada","role":"Engineer"},{"name":"Lin","role":"Designer"}]',
    run: (s) => { const { head, body } = rows(s); const e = (x) => x.replace(/\|/g, '\\|').replace(/\n/g, ' '); return [`| ${head.map(e).join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...body.map((r) => `| ${r.map(e).join(' | ')} |`)].join('\n') },
  },
  'json-to-html-table': {
    inLabel: 'JSON array', outLabel: 'HTML table', ext: 'html', sample: '[{"name":"Ada","role":"Engineer"},{"name":"Lin","role":"Designer"}]',
    run: (s) => { const { head, body } = rows(s); return `<table>\n  <thead>\n    <tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>\n  </thead>\n  <tbody>\n${body.map((r) => `    <tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n')}\n  </tbody>\n</table>` },
  },
  'csv-find-replace': {
    inLabel: 'CSV', outLabel: 'Updated CSV', ext: 'csv', sample: 'name,city\nAda,Paris\nLin,Paris\nMo,Oslo',
    options: [txt('find', 'Find', 'Paris'), txt('rep', 'Replace with', 'Lyon'), txt('col', 'Only in column (blank = all)', '', 'name or number'), sel('mode', 'Match', [['text', 'Plain text'], ['regex', 'Regular expression']]), sel('cs', 'Case', [['i', 'Ignore case'], ['', 'Match case']])],
    run: (s, o) => {
      if (!o.find) throw new Error('Enter the text to find.')
      const r = Papa.parse(s.trim(), { header: true, skipEmptyLines: true }), f = r.meta.fields
      const col = o.col ? (f.includes(o.col) ? o.col : f[+o.col - 1]) : null
      if (o.col && !col) throw new Error(`Column “${o.col}” not found.`)
      const re = new RegExp(o.mode === 'regex' ? o.find : o.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + o.cs)
      const data = r.data.map((row) => Object.fromEntries(f.map((k) => [k, !col || col === k ? String(row[k] ?? '').replace(re, o.rep) : row[k]])))
      return Papa.unparse({ fields: f, data: data.map((d) => f.map((k) => d[k])) }, { newline: '\n' })
    },
  },
  'csv-filter': {
    inLabel: 'CSV', outLabel: 'Matching rows', ext: 'csv', sample: 'name,city,qty\nAda,Paris,12\nLin,Oslo,8\nMo,Paris,21',
    options: [txt('col', 'Column', 'city', 'name or number'), sel('op', 'Condition', [['contains', 'contains'], ['eq', 'equals'], ['neq', 'does not equal'], ['starts', 'starts with'], ['gt', 'greater than'], ['lt', 'less than'], ['empty', 'is empty'], ['filled', 'is not empty']]), txt('val', 'Value', 'Paris')],
    run: (s, o) => {
      const r = Papa.parse(s.trim(), { header: true, skipEmptyLines: true }), f = r.meta.fields
      const c = f.includes(o.col) ? o.col : f[+o.col - 1]
      if (!c) throw new Error(`Column “${o.col}” not found.`)
      const v = String(o.val).toLowerCase()
      const ok = (x) => { x = String(x ?? ''); const l = x.toLowerCase(); switch (o.op) { case 'contains': return l.includes(v); case 'eq': return l === v; case 'neq': return l !== v; case 'starts': return l.startsWith(v); case 'gt': return +x > +o.val; case 'lt': return +x < +o.val; case 'empty': return !x.trim(); default: return !!x.trim() } }
      return Papa.unparse({ fields: f, data: r.data.filter((row) => ok(row[c])).map((row) => f.map((k) => row[k])) }, { newline: '\n' })
    },
  },
  'yaml-validator': {
    inLabel: 'YAML', outLabel: 'Result', sample: 'name: Tabkit\ntools:\n  - json\n  - pdf\nlocal: true',
    run: (s) => {
      const docs = []
      yaml.loadAll(s, (d) => docs.push(d))
      const d = docs[0], kind = Array.isArray(d) ? `list with ${d.length} items` : d && typeof d === 'object' ? `mapping with ${Object.keys(d).length} top-level keys` : typeof d
      return [`✓ Valid YAML`, `Documents: ${docs.length}`, `First document: ${kind}`, ...(d && typeof d === 'object' && !Array.isArray(d) ? [`Keys: ${Object.keys(d).join(', ')}`] : [])].join('\n')
    },
  },
  'json-schema-generator': {
    inLabel: 'JSON sample', outLabel: 'JSON Schema (draft-07)', ext: 'json', sample: '{"id":1,"name":"Ada","tags":["a","b"],"profile":{"age":36,"active":true}}',
    run: (s) => JSON.stringify({ $schema: 'http://json-schema.org/draft-07/schema#', ...infer(JSON.parse(s)) }, null, 2),
  },
  'user-agent-parser': {
    inLabel: 'User-Agent string', outLabel: 'Parsed', sample: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    run: (s) => parseUA(s.trim()),
  },
}
