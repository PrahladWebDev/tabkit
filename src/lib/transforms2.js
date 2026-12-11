// Extra text-in / text-out tools. Merged into `transforms` by transforms.js.
import Papa from 'papaparse'
import yaml from 'js-yaml'
import { marked } from 'marked'
import TurndownService from 'turndown'
import { format as sqlFormat } from 'sql-formatter'

const lines = (s) => s.split(/\r?\n/)
const unparse = (d, c = {}) => Papa.unparse(d, { newline: '\n', ...c })
const uniq = (a) => [...new Set(a)]
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const num = (key, label, def) => ({ key, label, type: 'number', default: String(def) })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const unesc = (s) => s.replace(/\\(n|t|r|\\)/g, (m, c) => ({ n: '\n', t: '\t', r: '\r', '\\': '\\' }[c]))
const pascal = (s) => (s.match(/[A-Za-z0-9]+/g) || ['Item']).map((x) => x[0].toUpperCase() + x.slice(1)).join('')

// ---------- helpers: hashing / encoding ----------
function md5(str) {
  const bytes = new TextEncoder().encode(str)
  const rotl = (x, c) => (x << c) | (x >>> (32 - c))
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0)
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
  const len = bytes.length
  const padded = new Uint8Array(((len + 8) >> 6 << 6) + 64)
  padded.set(bytes); padded[len] = 0x80
  const dv = new DataView(padded.buffer)
  dv.setUint32(padded.length - 8, (len * 8) >>> 0, true)
  dv.setUint32(padded.length - 4, Math.floor((len * 8) / 2 ** 32), true)
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476
  for (let off = 0; off < padded.length; off += 64) {
    const M = Array.from({ length: 16 }, (_, i) => dv.getUint32(off + i * 4, true))
    let A = a0, B = b0, C = c0, D = d0
    for (let i = 0; i < 64; i++) {
      let F, g
      if (i < 16) { F = (B & C) | (~B & D); g = i }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16 }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16 }
      else { F = C ^ (B | ~D); g = (7 * i) % 16 }
      F = (F + A + K[i] + M[g]) >>> 0
      A = D; D = C; C = B
      B = (B + rotl(F, S[(i >> 4) * 4 + (i % 4)])) >>> 0
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0
  }
  const out = new DataView(new ArrayBuffer(16))
  ;[a0, b0, c0, d0].forEach((v, i) => out.setUint32(i * 4, v, true))
  return [...new Uint8Array(out.buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc32 = (s) => { let c = 0xffffffff; for (const b of new TextEncoder().encode(s)) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ((c ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0') }
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const b32enc = (s) => { let bits = '', out = ''; new TextEncoder().encode(s).forEach((b) => (bits += b.toString(2).padStart(8, '0'))); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out + '='.repeat((8 - (out.length % 8)) % 8) }
const b32dec = (s) => { let bits = ''; for (const c of s.toUpperCase().replace(/=+$/, '').replace(/\s/g, '')) { const i = B32.indexOf(c); if (i < 0) throw new Error(`“${c}” is not a Base32 character.`); bits += i.toString(2).padStart(5, '0') } const bytes = []; for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2)); return new TextDecoder().decode(Uint8Array.from(bytes)) }

// ---------- helpers: words / roman / morse ----------
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const below100 = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''))
const below1000 = (n) => (n >= 100 ? ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + below100(n % 100) : '') : below100(n))
function toWords(n, indian) {
  if (n === 0) return 'zero'
  const neg = n < 0; n = Math.abs(n)
  const parts = []
  if (indian) {
    const sc = [[1e7, 'crore'], [1e5, 'lakh'], [1e3, 'thousand']]
    for (const [v, name] of sc) { if (n >= v) { const q = Math.floor(n / v); parts.push((q >= 100 && v === 1e7 ? toWords(q, true) : below100(q)) + ' ' + name); n %= v } }
    if (n) parts.push(below1000(n))
  } else {
    const sc = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]
    for (const [v, name] of sc) { if (n >= v) { parts.push(below1000(Math.floor(n / v)) + ' ' + name); n %= v } }
    if (n) parts.push(below1000(n))
  }
  return (neg ? 'minus ' : '') + parts.join(' ')
}
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
const toRoman = (n) => { if (!Number.isInteger(n) || n < 1 || n > 3999) throw new Error(`${n} is outside 1–3999.`); let r = ''; for (const [v, s] of ROMAN) while (n >= v) { r += s; n -= v } return r }
const fromRoman = (s) => { const t = s.toUpperCase(); if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(t) || !t) throw new Error(`“${s}” is not a valid Roman numeral.`); let n = 0, i = 0; for (const [v, r] of ROMAN) while (t.startsWith(r, i)) { n += v; i += r.length } return n }
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '@': '.--.-.' }
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))

// ---------- helpers: fancy text ----------
const range = (up, low, dig, ex = {}) => (ch) => {
  if (ex[ch]) return ex[ch]
  const c = ch.codePointAt(0)
  if (c >= 65 && c <= 90) return String.fromCodePoint(up + c - 65)
  if (c >= 97 && c <= 122) return String.fromCodePoint(low + c - 97)
  if (dig && c >= 48 && c <= 57) return String.fromCodePoint(dig + c - 48)
  return ch
}
const FANCY = {
  bold: range(0x1d400, 0x1d41a, 0x1d7ce),
  italic: range(0x1d434, 0x1d44e, 0, { h: 'ℎ' }),
  boldItalic: range(0x1d468, 0x1d482),
  script: range(0x1d49c, 0x1d4b6, 0, { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' }),
  sans: range(0x1d5a0, 0x1d5ba, 0x1d7e2),
  sansBold: range(0x1d5d4, 0x1d5ee, 0x1d7ec),
  mono: range(0x1d670, 0x1d68a, 0x1d7f6),
  double: range(0x1d538, 0x1d552, 0x1d7d8, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }),
  circled: (ch) => { const c = ch.codePointAt(0); if (c >= 65 && c <= 90) return String.fromCodePoint(0x24b6 + c - 65); if (c >= 97 && c <= 122) return String.fromCodePoint(0x24d0 + c - 97); if (c >= 49 && c <= 57) return String.fromCodePoint(0x2460 + c - 49); if (c === 48) return '⓪'; return ch },
  fullwidth: (ch) => { const c = ch.codePointAt(0); return c > 32 && c < 127 ? String.fromCodePoint(c + 0xfee0) : c === 32 ? '\u3000' : ch },
  smallcaps: (ch) => ('abcdefghijklmnopqrstuvwxyz'.indexOf(ch.toLowerCase()) >= 0 ? 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ'['abcdefghijklmnopqrstuvwxyz'.indexOf(ch.toLowerCase())] : ch),
}
const FLIP = Object.fromEntries([...'abcdefghijklmnopqrstuvwxyz'].map((c, i) => [c, 'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'[i]]).concat([['.', '˙'], [',', "'"], ["'", ','], ['?', '¿'], ['!', '¡'], ['(', ')'], [')', '('], ['[', ']'], [']', '['], ['<', '>'], ['>', '<'], ['_', '‾']]))
const fancyMap = (s, fn) => [...s].map(fn).join('')

// ---------- helpers: JSON / XML ----------
function mergeObjs(arr) { // merge array-of-objects into one example with optional keys marked
  const keys = new Set(arr.flatMap((o) => Object.keys(o)))
  const res = {}
  keys.forEach((k) => { const present = arr.filter((o) => k in o); res[k] = present[0][k]; if (present.length < arr.length) res[k + '\u0000opt'] = true })
  return res
}
const flatten = (o, p = '', out = {}) => {
  if (o !== null && typeof o === 'object') {
    const e = Array.isArray(o) ? o.map((v, i) => [i, v]) : Object.entries(o)
    if (!e.length) out[p] = Array.isArray(o) ? [] : {}
    e.forEach(([k, v]) => flatten(v, p ? `${p}.${k}` : String(k), out))
  } else out[p] = o
  return out
}
const unflatten = (o) => {
  const root = {}
  for (const [path, v] of Object.entries(o)) {
    const ks = path.split('.'); let cur = root
    ks.forEach((k, i) => {
      if (i === ks.length - 1) cur[k] = v
      else { if (cur[k] === undefined) cur[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; cur = cur[k] }
    })
  }
  return root
}
const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v)
const parseXml = (s) => { const d = new DOMParser().parseFromString(s, 'application/xml'); const e = d.querySelector('parsererror'); if (e) throw new Error(e.textContent.split('\n')[0].slice(0, 160)); return d }
function prettyXml(node, depth = 0) {
  const pad = '  '.repeat(depth)
  if (node.nodeType === 3) { const t = node.textContent.trim(); return t ? pad + t.replace(/&/g, '&amp;').replace(/</g, '&lt;') : '' }
  if (node.nodeType === 4) return `${pad}<![CDATA[${node.textContent}]]>`
  if (node.nodeType === 8) return `${pad}<!--${node.textContent}-->`
  if (node.nodeType !== 1) return ''
  const attrs = [...node.attributes].map((a) => ` ${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('')
  const kids = [...node.childNodes].filter((c) => !(c.nodeType === 3 && !c.textContent.trim()))
  if (!kids.length) return `${pad}<${node.nodeName}${attrs}/>`
  if (kids.length === 1 && kids[0].nodeType === 3) return `${pad}<${node.nodeName}${attrs}>${kids[0].textContent.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</${node.nodeName}>`
  return `${pad}<${node.nodeName}${attrs}>\n${kids.map((c) => prettyXml(c, depth + 1)).filter(Boolean).join('\n')}\n${pad}</${node.nodeName}>`
}
function xmlToObj(el) {
  const o = {}
  if (el.attributes.length) o['@attributes'] = Object.fromEntries([...el.attributes].map((a) => [a.name, a.value]))
  const kids = [...el.childNodes]
  const textOnly = kids.every((c) => c.nodeType === 3 || c.nodeType === 4)
  if (textOnly && !el.attributes.length) return el.textContent.trim()
  kids.forEach((c) => {
    if (c.nodeType === 1) { const v = xmlToObj(c); if (c.nodeName in o) { if (!Array.isArray(o[c.nodeName])) o[c.nodeName] = [o[c.nodeName]]; o[c.nodeName].push(v) } else o[c.nodeName] = v }
    else if ((c.nodeType === 3 || c.nodeType === 4) && c.textContent.trim()) o['#text'] = ((o['#text'] || '') + c.textContent).trim()
  })
  return o
}
const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function objToXml(name, v, depth = 0) {
  const pad = '  '.repeat(depth)
  const tag = String(name).replace(/[^\w.-]/g, '_').replace(/^(\d)/, '_$1')
  if (Array.isArray(v)) return v.map((x) => objToXml(tag, x, depth)).join('\n')
  if (v === null || typeof v !== 'object') return `${pad}<${tag}>${xmlEsc(v ?? '')}</${tag}>`
  const attrs = v['@attributes'] ? Object.entries(v['@attributes']).map(([k, x]) => ` ${k}="${xmlEsc(x).replace(/"/g, '&quot;')}"`).join('') : ''
  const kids = Object.entries(v).filter(([k]) => k !== '@attributes' && k !== '#text')
  const text = v['#text'] !== undefined ? xmlEsc(v['#text']) : ''
  if (!kids.length) return `${pad}<${tag}${attrs}>${text}</${tag}>`
  return `${pad}<${tag}${attrs}>${text ? '\n' + pad + '  ' + text : ''}\n${kids.map(([k, x]) => objToXml(k, x, depth + 1)).join('\n')}\n${pad}</${tag}>`
}
function jsonPath(data, path) {
  const toks = []
  path.trim().replace(/^\$\.?/, '').replace(/\[(\*|\d+|'[^']*'|"[^"]*")\]|([^.[\]]+)/g, (m, b, d) => { toks.push(b !== undefined ? b.replace(/^['"]|['"]$/g, '') : d); return '' })
  let cur = [data]
  for (const t of toks) {
    const next = []
    for (const c of cur) {
      if (c === null || typeof c !== 'object') continue
      if (t === '*') next.push(...(Array.isArray(c) ? c : Object.values(c)))
      else if (t in c) next.push(c[t])
    }
    cur = next
  }
  return cur
}

// ---------- helpers: css / html ----------
const cssMin = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([{}:;,>+~])\s*/g, '$1').replace(/;}/g, '}').trim()
function cssBeautify(s) {
  const m = cssMin(s).replace(/([^;{}\s])\}/g, '$1;}').replace(/([^{};]+)\{/g, '$1 {')
  let out = '', depth = 0
  for (let i = 0; i < m.length; i++) {
    const ch = m[i]
    if (ch === '{') { out += '{\n'; depth++; out += '  '.repeat(depth) }
    else if (ch === '}') { out = out.replace(/\s+$/, '') + '\n'; depth = Math.max(0, depth - 1); out += '  '.repeat(depth) + '}\n' + '  '.repeat(depth) }
    else if (ch === ';') { out += ';\n' + '  '.repeat(depth) }
    else if (ch === ':' && depth > 0 && m[i + 1] !== ' ') out += ': '
    else out += ch
  }
  return out.replace(/\n\s*\n/g, '\n').replace(/\s+$/, '') + '\n'
}
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr', '!doctype'])
function htmlProtect(s) {
  const keep = []
  const out = s.replace(/<(pre|textarea|script|style)\b[\s\S]*?<\/\1>/gi, (m) => { keep.push(m); return `\u0001${keep.length - 1}\u0001` })
  return [out, (t) => t.replace(/\u0001(\d+)\u0001/g, (m, i) => keep[+i])]
}
const htmlMin = (s) => { const [t, back] = htmlProtect(s); return back(t.replace(/<!--(?!\[if)[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim()) }
function htmlBeautify(s) {
  const [t, back] = htmlProtect(s)
  const toks = (t.replace(/\s+/g, ' ').match(/<[^>]+>|[^<]+/g) || []).filter((x) => x.trim())
  const nameOf = (tok) => (tok.match(/^<\/?\s*([^\s>/]+)/)?.[1] || '').toLowerCase()
  let d = 0; const out = []
  for (let i = 0; i < toks.length; i++) {
    const tok = toks[i], pad = '  '.repeat(d)
    if (tok[0] !== '<') { out.push(pad + tok.trim()); continue }
    const name = nameOf(tok)
    if (tok.startsWith('</')) { d = Math.max(0, d - 1); out.push('  '.repeat(d) + tok); continue }
    if (tok.startsWith('<!') || tok.endsWith('/>') || VOID.has(name)) { out.push(pad + tok); continue }
    const next = toks[i + 1], after = toks[i + 2]
    if (next && next[0] !== '<' && after && after.startsWith('</') && nameOf(after) === name) { out.push(pad + tok + next.trim() + after); i += 2; continue }
    out.push(pad + tok); d++
  }
  return back(out.join('\n'))
}

// ---------- the tools ----------
export const more = {
  // ===== Text =====
  'remove-line-breaks': {
    inLabel: 'Text', outLabel: 'One line', sample: 'This is line one.\nThis is line two.\n\nAnd a new paragraph.',
    options: [sel('with', 'Replace breaks with', [['space', 'A space'], ['none', 'Nothing'], ['comma', 'A comma and space']]), sel('keep', 'Paragraphs', [['no', 'Merge everything'], ['yes', 'Keep blank-line paragraphs']])],
    run: (s, o) => { const j = { space: ' ', none: '', comma: ', ' }[o.with]; const f = (x) => lines(x).map((l) => l.trim()).filter(Boolean).join(j); return o.keep === 'yes' ? s.split(/\n\s*\n/).map(f).join('\n\n') : f(s) },
  },
  'add-line-numbers': {
    inLabel: 'Text', outLabel: 'Numbered', sample: 'alpha\nbeta\ngamma',
    options: [num('start', 'Start at', 1), txt('sep', 'After number', '. ')],
    run: (s, o) => lines(s).map((l, i) => `${i + (+o.start || 0)}${o.sep}${l}`).join('\n'),
  },
  'prefix-suffix-lines': {
    inLabel: 'Lines', outLabel: 'Result', sample: 'apple\nbanana\ncherry',
    options: [txt('pre', 'Add before each line', '"'), txt('suf', 'Add after each line', '",')],
    run: (s, o) => lines(s).map((l) => (l ? o.pre + l + o.suf : l)).join('\n'),
  },
  'join-lines': {
    inLabel: 'Lines', outLabel: 'Joined', sample: 'red\ngreen\nblue',
    options: [txt('sep', 'Separator', ', ', 'use \\n for a new line, \\t for tab')],
    run: (s, o) => lines(s).filter((l) => l.trim()).join(unesc(o.sep)),
  },
  'split-text': {
    inLabel: 'Text', outLabel: 'One per line', sample: 'red, green, blue, yellow',
    options: [txt('sep', 'Split on', ',', 'a character or text'), sel('trim', 'Trim each item', [['yes', 'Yes'], ['no', 'No']])],
    run: (s, o) => s.split(unesc(o.sep) || ',').map((x) => (o.trim === 'yes' ? x.trim() : x)).join('\n'),
  },
  'text-repeater': {
    inLabel: 'Text', outLabel: 'Repeated', sample: 'Hello',
    options: [num('n', 'Times', 5), txt('sep', 'Between copies', '\\n')],
    run: (s, o) => { const n = Math.min(Math.max(+o.n || 1, 1), 10000); return Array(n).fill(s).join(unesc(o.sep)) },
  },
  'reverse-text': { inLabel: 'Text', outLabel: 'Reversed', sample: 'Tabkit runs in your tab', run: (s) => [...s].reverse().join('') },
  'reverse-words': { inLabel: 'Text', outLabel: 'Reversed words', sample: 'one two three four', run: (s) => lines(s).map((l) => l.split(/\s+/).reverse().join(' ')).join('\n') },
  'shuffle-lines': { inLabel: 'Lines', outLabel: 'Shuffled', sample: '1\n2\n3\n4\n5\n6', run: (s) => { const a = lines(s); for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]] } return a.join('\n') } },
  'wrap-text': {
    inLabel: 'Text', outLabel: 'Wrapped', sample: 'The quick brown fox jumps over the lazy dog and keeps running through the long green field.',
    options: [num('w', 'Max line width', 40)],
    run: (s, o) => { const w = Math.max(5, +o.w || 40); return s.split(/\n/).map((p) => { const out = []; let cur = ''; p.split(/\s+/).filter(Boolean).forEach((word) => { if ((cur + ' ' + word).trim().length > w && cur) { out.push(cur); cur = word } else cur = (cur + ' ' + word).trim() }); out.push(cur); return out.join('\n') }).join('\n') },
  },
  'strip-html': { inLabel: 'HTML', outLabel: 'Plain text', sample: '<h1>Title</h1><p>Hello <b>world</b> &amp; friends</p>', run: (s) => { const d = new DOMParser().parseFromString(s.replace(/<(br|\/p|\/div|\/h\d|\/li)\s*\/?>/gi, '$&\n'), 'text/html'); d.querySelectorAll('script,style').forEach((n) => n.remove()); return d.body.textContent.replace(/\n{3,}/g, '\n\n').trim() } },
  'remove-accents': { inLabel: 'Text', outLabel: 'Without accents', sample: 'Crème brûlée à São Paulo, Zürich, Łódź', run: (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/ß/g, 'ss').replace(/đ/g, 'd') },
  'remove-punctuation': { inLabel: 'Text', outLabel: 'Without punctuation', sample: 'Hello, world! It\'s "great" — isn\'t it?', run: (s) => s.replace(/[^\p{L}\p{N}\s]/gu, '') },
  'normalize-quotes': { inLabel: 'Text', outLabel: 'Straight quotes', sample: '“Smart” quotes — and ‘single’ ones… too', run: (s) => s.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/…/g, '...').replace(/[–—]/g, '-') },
  'tabs-spaces': {
    inLabel: 'Text', outLabel: 'Converted', sample: 'if (x) {\n\treturn 1\n}',
    options: [sel('mode', 'Convert', [['t2s', 'Tabs to spaces'], ['s2t', 'Spaces to tabs']]), num('n', 'Spaces per tab', 2)],
    run: (s, o) => { const n = Math.max(1, +o.n || 2); return o.mode === 't2s' ? s.replace(/\t/g, ' '.repeat(n)) : s.replace(new RegExp(`^((?: {${n}})+)`, 'gm'), (m) => '\t'.repeat(m.length / n)) },
  },
  'trim-lines': { inLabel: 'Text', outLabel: 'Trimmed', sample: '  indented   \n\ttabbed\t\n  both  ', run: (s) => lines(s).map((l) => l.trim()).join('\n') },
  'word-frequency': {
    inLabel: 'Text', outLabel: 'Word  count', sample: 'the cat and the hat and the bat',
    options: [sel('ci', 'Case', [['yes', 'Ignore case'], ['no', 'Case-sensitive']]), num('min', 'Minimum length', 1)],
    run: (s, o) => { const f = {}; (s.match(/[\p{L}\p{N}'’]+/gu) || []).forEach((w) => { const k = o.ci === 'yes' ? w.toLowerCase() : w; if (k.length >= (+o.min || 1)) f[k] = (f[k] || 0) + 1 }); return Object.entries(f).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([w, n]) => `${w}\t${n}`).join('\n') },
  },
  'letter-frequency': { inLabel: 'Text', outLabel: 'Letter  count  share', sample: 'Mississippi river', run: (s) => { const f = {}; let t = 0; for (const c of s.toLowerCase()) if (/\p{L}/u.test(c)) { f[c] = (f[c] || 0) + 1; t++ } return Object.entries(f).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}\t${n}\t${((n / t) * 100).toFixed(1)}%`).join('\n') } },
  'number-stats': {
    inLabel: 'Numbers', outLabel: 'Statistics', sample: '12, 7.5, 30\n18 22 9',
    run: (s) => { const n = (s.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi) || []).map(Number); if (!n.length) throw new Error('No numbers found.'); const sum = n.reduce((a, b) => a + b, 0); const sorted = [...n].sort((a, b) => a - b); const mid = sorted.length >> 1; const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2; const mean = sum / n.length; const sd = Math.sqrt(n.reduce((a, b) => a + (b - mean) ** 2, 0) / n.length); const r = (x) => +x.toFixed(6); return [`Count: ${n.length}`, `Sum: ${r(sum)}`, `Average: ${r(mean)}`, `Median: ${r(median)}`, `Min: ${sorted[0]}`, `Max: ${sorted[sorted.length - 1]}`, `Std deviation (population): ${r(sd)}`].join('\n') },
  },
  'sort-numbers': { inLabel: 'Numbers', outLabel: 'Sorted', sample: '10\n2\n33\n-4\n7.5', options: [sel('o', 'Order', [['asc', 'Smallest first'], ['desc', 'Largest first']])], run: (s, o) => lines(s).map((l) => l.trim()).filter(Boolean).map((l) => { if (Number.isNaN(+l)) throw new Error(`“${l}” is not a number.`); return l }).sort((a, b) => (o.o === 'asc' ? a - b : b - a)).join('\n') },
  'extract-hashtags': { inLabel: 'Text', outLabel: 'Hashtags', sample: 'Loving the #sunset at #Goa with #friends! #sunset', run: (s) => uniq(s.match(/#[\p{L}\p{N}_]+/gu) || []).join('\n') },
  'extract-mentions': { inLabel: 'Text', outLabel: '@mentions', sample: 'Thanks @ada and @grace_h for the review (cc @ada)', run: (s) => uniq(s.match(/@[\p{L}\p{N}_.]+/gu) || []).join('\n') },
  'extract-numbers': { inLabel: 'Text', outLabel: 'Numbers', sample: 'Order 1234 cost $56.78 for 3 items', run: (s) => (s.match(/-?\d[\d,]*(?:\.\d+)?/g) || []).join('\n') },
  'extract-ip-addresses': { inLabel: 'Text', outLabel: 'IPv4 addresses', sample: 'Server 192.168.1.10 talked to 10.0.0.5 and 8.8.8.8', run: (s) => uniq((s.match(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g) || [])).join('\n') },
  'fancy-text': {
    inLabel: 'Text', outLabel: 'Styled text', sample: 'Hello World 2026',
    options: [sel('style', 'Style', [['bold', '𝐁𝐨𝐥𝐝'], ['italic', '𝐼𝑡𝑎𝑙𝑖𝑐'], ['boldItalic', '𝑩𝒐𝒍𝒅 𝑰𝒕𝒂𝒍𝒊𝒄'], ['script', '𝒮𝒸𝓇𝒾𝓅𝓉'], ['double', '𝔻𝕠𝕦𝕓𝕝𝕖-𝕤𝕥𝕣𝕦𝕔𝕜'], ['sans', '𝖲𝖺𝗇𝗌'], ['sansBold', '𝗦𝗮𝗻𝘀 𝗕𝗼𝗹𝗱'], ['mono', '𝙼𝚘𝚗𝚘𝚜𝚙𝚊𝚌𝚎'], ['circled', 'Ⓒⓘⓡⓒⓛⓔⓓ'], ['fullwidth', 'Ｆｕｌｌｗｉｄｔｈ'], ['smallcaps', 'ꜱᴍᴀʟʟ ᴄᴀᴘꜱ'], ['upside', 'uʍop ǝpısdn'], ['strike', 'S̶t̶r̶i̶k̶e̶'], ['underline', 'U̲n̲d̲e̲r̲l̲i̲n̲e̲']])],
    run: (s, o) => { if (o.style === 'upside') return [...s].map((c) => FLIP[c.toLowerCase()] || c).reverse().join(''); if (o.style === 'strike') return [...s].map((c) => (c.trim() ? c + '\u0336' : c)).join(''); if (o.style === 'underline') return [...s].map((c) => (c.trim() ? c + '\u0332' : c)).join(''); return fancyMap(s, FANCY[o.style]) },
  },
  'morse-code': {
    inLabel: 'Text or Morse', outLabel: 'Result', sample: 'SOS HELP',
    options: [sel('mode', 'Direction', [['enc', 'Text → Morse'], ['dec', 'Morse → text']])],
    run: (s, o) => o.mode === 'enc'
      ? lines(s).map((l) => [...l.toLowerCase()].map((c) => (c === ' ' ? '/' : MORSE[c] || '?')).join(' ')).join('\n')
      : lines(s).map((l) => l.trim().split(/\s*\/\s*|\s{3,}/).map((w) => w.split(/\s+/).map((c) => MORSE_REV[c] ?? '?').join('')).join(' ')).join('\n').toUpperCase(),
  },
  'rot13': { inLabel: 'Text', outLabel: 'ROT13', sample: 'Hello, World!', run: (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode((c <= 'Z' ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)) },
  'caesar-cipher': {
    inLabel: 'Text', outLabel: 'Result', sample: 'Attack at dawn',
    options: [num('shift', 'Shift', 3), sel('dir', 'Direction', [['enc', 'Encrypt'], ['dec', 'Decrypt']])],
    run: (s, o) => { const k = (((o.dir === 'dec' ? -1 : 1) * (+o.shift || 0)) % 26 + 26) % 26; return s.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + k) % 26) + b) }) },
  },
  'text-to-hex': {
    inLabel: 'Text or hex', outLabel: 'Result', sample: 'Hello 👋',
    options: [sel('mode', 'Direction', [['enc', 'Text → hex'], ['dec', 'Hex → text']])],
    run: (s, o) => o.mode === 'enc' ? [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join(' ') : new TextDecoder().decode(Uint8Array.from((s.replace(/0x/gi, '').match(/[0-9a-f]{2}/gi) || []).map((h) => parseInt(h, 16)))),
  },
  'text-to-binary': {
    inLabel: 'Text or binary', outLabel: 'Result', sample: 'Hi!',
    options: [sel('mode', 'Direction', [['enc', 'Text → binary'], ['dec', 'Binary → text']])],
    run: (s, o) => o.mode === 'enc' ? [...new TextEncoder().encode(s)].map((b) => b.toString(2).padStart(8, '0')).join(' ') : new TextDecoder().decode(Uint8Array.from((s.replace(/[^01]/g, '').match(/.{1,8}/g) || []).map((b) => parseInt(b, 2)))),
  },
  'base32': {
    inLabel: 'Text or Base32', outLabel: 'Result', sample: 'Hello, Tabkit',
    options: [sel('mode', 'Direction', [['enc', 'Encode'], ['dec', 'Decode']])],
    run: (s, o) => (o.mode === 'enc' ? b32enc(s) : b32dec(s)),
  },
  'string-escape': {
    inLabel: 'Text', outLabel: 'Result', sample: 'Line 1\n"quoted"\ttabbed \\ backslash',
    options: [sel('mode', 'Direction', [['esc', 'Escape (as JSON string)'], ['unesc', 'Unescape']])],
    run: (s, o) => (o.mode === 'esc' ? JSON.stringify(s).slice(1, -1) : JSON.parse(`"${s.replace(/^"|"$/g, '').replace(/(?<!\\)"/g, '\\"')}"`)),
  },
  'unicode-escape': {
    inLabel: 'Text or escapes', outLabel: 'Result', sample: 'Café ☕ 😀',
    options: [sel('mode', 'Direction', [['enc', 'Text → \\uXXXX'], ['dec', '\\uXXXX → text']])],
    run: (s, o) => o.mode === 'enc' ? [...s].map((c) => { const p = c.codePointAt(0); return p < 128 ? c : p > 0xffff ? `\\u{${p.toString(16)}}` : `\\u${p.toString(16).padStart(4, '0')}` }).join('') : s.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})/gi, (m, a, b) => String.fromCodePoint(parseInt(a || b, 16))),
  },
  'number-to-words': {
    inLabel: 'Numbers (one per line)', outLabel: 'In words', sample: '42\n1999\n1250000\n-7',
    options: [sel('sys', 'Numbering', [['intl', 'International (million)'], ['indian', 'Indian (lakh, crore)']])],
    run: (s, o) => lines(s).filter((l) => l.trim()).map((l) => { const n = Number(l.replace(/[,\s]/g, '')); if (!Number.isInteger(n) || Math.abs(n) > 9e15) throw new Error(`“${l}” must be a whole number up to 9 quadrillion.`); return toWords(n, o.sys === 'indian') }).join('\n'),
  },
  'roman-numerals': {
    inLabel: 'Numbers or numerals', outLabel: 'Result', sample: '2026\nMCMXC\n49',
    run: (s) => lines(s).filter((l) => l.trim()).map((l) => (/^\d+$/.test(l.trim()) ? toRoman(+l.trim()) : String(fromRoman(l.trim())))).join('\n'),
  },
  'palindrome-checker': { inLabel: 'Words or phrases (one per line)', outLabel: 'Result', sample: 'Madam\nA man, a plan, a canal: Panama\nTabkit', run: (s) => lines(s).filter((l) => l.trim()).map((l) => { const c = [...l.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')]; return `${c.join('') === c.reverse().join('') ? '✓ palindrome' : '✗ not a palindrome'}  —  ${l}` }).join('\n') },
  'text-to-html-list': {
    inLabel: 'Lines', outLabel: 'HTML', ext: 'html', sample: 'Apples\nBananas\nCherries',
    options: [sel('t', 'List type', [['ul', 'Bulleted <ul>'], ['ol', 'Numbered <ol>']])],
    run: (s, o) => `<${o.t}>\n${lines(s).filter((l) => l.trim()).map((l) => `  <li>${l.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</li>`).join('\n')}\n</${o.t}>`,
  },
  'whitespace-visualizer': { inLabel: 'Text', outLabel: 'Visible whitespace', sample: 'Tab\there  two spaces\nnext line\u00a0nbsp', run: (s) => s.replace(/ /g, '·').replace(/\t/g, '→\t').replace(/\u00a0/g, '°').replace(/\r?\n/g, '¶\n') },
  'remove-invisible-chars': { inLabel: 'Text', outLabel: 'Cleaned', sample: 'zero\u200bwidth\u200c and\ufeff bom\u00a0nbsp', run: (s) => s.replace(/[\u200b-\u200f\u2060\ufeff\u202a-\u202e]/g, '').replace(/\u00a0/g, ' ') },
  'markdown-to-text': { inLabel: 'Markdown', outLabel: 'Plain text', sample: '# Title\n\nSome **bold** and a [link](https://example.com).\n\n- one\n- two', run: (s) => { const h = marked.parse(s, { async: false }).replace(/<\/(p|h[1-6]|pre|blockquote)>/g, '$&\n\n').replace(/<\/li>/g, '$&\n'); const d = new DOMParser().parseFromString(h, 'text/html'); return d.body.textContent.replace(/\n{3,}/g, '\n\n').trim() } },

  // ===== Social =====
  'caption-formatter': {
    inLabel: 'Caption', outLabel: 'Formatted caption', sample: 'First line of the caption\n\nSecond paragraph here\n\n#travel #photo',
    options: [sel('gap', 'Blank lines', [['braille', 'Keep with an invisible character'], ['dot', 'Keep with a dot (·)']]), sel('tags', 'Hashtags', [['keep', 'Leave as written'], ['bottom', 'Move to the end'], ['space', 'Space 5 dots apart']])],
    run: (s, o) => { let t = s; if (o.tags !== 'keep') { const tags = uniq(t.match(/#[\p{L}\p{N}_]+/gu) || []); t = t.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim(); if (tags.length) t += '\n\n' + tags.join(' ') } const filler = o.gap === 'dot' ? '·' : '\u2800'; return lines(t).map((l) => (l.trim() ? l : filler)).join('\n') },
  },
  'hashtag-generator': {
    inLabel: 'Keywords or a phrase (one per line)', outLabel: 'Hashtags', sample: 'summer road trip\nstreet food\nmountain sunrise',
    options: [sel('style', 'Style', [['pascal', '#CamelCase (easier to read)'], ['lower', '#lowercase']])],
    run: (s, o) => lines(s).filter((l) => l.trim()).map((l) => { const w = l.match(/[\p{L}\p{N}]+/gu) || []; return '#' + (o.style === 'pascal' ? w.map((x) => x[0].toUpperCase() + x.slice(1)).join('') : w.join('').toLowerCase()) }).join(' '),
  },
  'thread-splitter': {
    inLabel: 'Long text', outLabel: 'Thread (posts separated by ---)', sample: 'Paste a long post here and it will be split at sentence boundaries into numbered posts that fit the limit. '.repeat(6),
    options: [num('limit', 'Characters per post', 280), sel('num', 'Numbering', [['yes', 'Add 1/n'], ['no', 'No numbers']])],
    run: (s, o) => {
      const lim = Math.max(40, +o.limit || 280), res = o.num === 'yes' ? 7 : 0
      const sentences = s.replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]*\s*/g) || []
      const chunks = []; let cur = ''
      const push = () => { if (cur.trim()) chunks.push(cur.trim()); cur = '' }
      sentences.forEach((sn) => { if (sn.length > lim - res) { push(); sn.split(' ').forEach((w) => { if ((cur + ' ' + w).trim().length > lim - res) push(); cur = (cur + ' ' + w).trim() }); return } if ((cur + sn).trim().length > lim - res) push(); cur += sn })
      push()
      return chunks.map((c, i) => (o.num === 'yes' ? `${c} ${i + 1}/${chunks.length}` : c)).join('\n---\n')
    },
  },
  'emoji-remover': { inLabel: 'Text', outLabel: 'Without emoji', sample: 'Launch day 🚀🔥 let\'s go 😀!', run: (s) => s.replace(/[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\u200d\ufe0f]/gu, '').replace(/ {2,}/g, ' ').trim() },

  // ===== Security =====
  'text-redactor': {
    inLabel: 'Text', outLabel: 'Redacted', sample: 'Contact Ada at ada@example.com or +91 98765 43210. Card 4111 1111 1111 1111, IP 10.0.0.12.',
    options: [sel('what', 'Redact', [['all', 'Emails, phones, cards and IPs'], ['email', 'Emails only'], ['phone', 'Phone numbers only'], ['card', 'Card numbers only']]), sel('style', 'Replace with', [['tag', '[REDACTED]'], ['block', '████']])],
    run: (s, o) => { const r = (m) => (o.style === 'block' ? '█'.repeat(Math.max(4, m.length)) : '[REDACTED]'); const rules = { email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, card: /\b(?:\d[ -]?){13,19}\b/g, phone: /(?<!\w)\+?\d[\d\s().-]{8,}\d(?!\w)/g, ip: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g }; const use = o.what === 'all' ? ['email', 'card', 'ip', 'phone'] : [o.what]; return use.reduce((t, k) => t.replace(rules[k], r), s) },
  },
  'md5-generator': { inLabel: 'Text (one hash per line)', outLabel: 'MD5', sample: 'hello world', run: (s) => lines(s).map(md5).join('\n') },
  'crc32-checksum': { inLabel: 'Text (one checksum per line)', outLabel: 'CRC-32', sample: 'hello world', run: (s) => lines(s).map(crc32).join('\n') },

  // ===== Developer =====
  'json-validator': {
    inLabel: 'JSON', outLabel: 'Result', sample: '{"name":"Tabkit","tools":[1,2,3],"nested":{"ok":true}}',
    run: (s) => { const d = JSON.parse(s); let keys = 0, depth = 0; const walk = (v, dp) => { depth = Math.max(depth, dp); if (v && typeof v === 'object') Object.values(v).forEach((x) => { keys++; walk(x, dp + 1) }) }; walk(d, 1); return `✓ Valid JSON\nType: ${Array.isArray(d) ? 'array' : d === null ? 'null' : typeof d}\nSize: ${new TextEncoder().encode(s).length} bytes\nValues: ${keys}\nMax depth: ${depth}` },
  },
  'json-sort-keys': { inLabel: 'JSON', outLabel: 'Sorted JSON', ext: 'json', sample: '{"b":1,"a":{"z":1,"c":2}}', run: (s) => JSON.stringify(sortKeys(JSON.parse(s)), null, 2) },
  'json-flatten': {
    inLabel: 'JSON', outLabel: 'Result', ext: 'json', sample: '{"user":{"name":"Ada","tags":["a","b"]}}',
    options: [sel('mode', 'Direction', [['flat', 'Flatten to dot paths'], ['unflat', 'Unflatten dot paths']])],
    run: (s, o) => JSON.stringify(o.mode === 'flat' ? flatten(JSON.parse(s)) : unflatten(JSON.parse(s)), null, 2),
  },
  'json-path': {
    inLabel: 'JSON', outLabel: 'Matches', ext: 'json', sample: '{"users":[{"name":"Ada","age":36},{"name":"Lin","age":29}]}',
    options: [txt('path', 'Path', 'users[*].name', 'e.g. $.users[0].name or users[*].age')],
    run: (s, o) => { const r = jsonPath(JSON.parse(s), o.path || ''); return JSON.stringify(r.length === 1 ? r[0] : r, null, 2) },
  },
  'json-to-typescript': {
    inLabel: 'JSON', outLabel: 'TypeScript', ext: 'ts', sample: '{"id":1,"name":"Ada","admin":false,"tags":["a"],"address":{"city":"Paris","zip":null}}',
    options: [txt('root', 'Root type name', 'Root')],
    run: (s, o) => {
      let d = JSON.parse(s)
      const rootName = o.root || 'Root'
      const out = []
      const prep = (v) => (Array.isArray(v) && v.length && v.every((x) => x && typeof x === 'object' && !Array.isArray(x)) ? [mergeObjs(v)] : v)
      const typeOf = (v, name) => {
        if (v === null) return 'null'
        if (Array.isArray(v)) { const p = prep(v); if (!p.length) return 'unknown[]'; const ts = uniq(p.map((x) => typeOf(x, name.replace(/s$/i, '') || name))); return (ts.length > 1 ? `(${ts.join(' | ')})` : ts[0]) + '[]' }
        if (typeof v === 'object') {
          const n = pascal(name)
          const body = Object.keys(v).filter((k) => !k.endsWith('\u0000opt')).map((k) => `  ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${v[k + '\u0000opt'] ? '?' : ''}: ${typeOf(v[k], k)};`).join('\n')
          out.push(`interface ${n} {\n${body}\n}`); return n
        }
        return typeof v
      }
      const t = typeOf(Array.isArray(d) && d.length && d.every((x) => x && typeof x === 'object') ? prep(d)[0] : d, rootName)
      const all = out.reverse().join('\n\n')
      return Array.isArray(d) ? `${all}\n\ntype ${pascal(rootName)}List = ${pascal(rootName)}[];` : all || `type ${pascal(rootName)} = ${t};`
    },
  },
  'json-to-xml': { inLabel: 'JSON', outLabel: 'XML', ext: 'xml', sample: '{"user":{"@attributes":{"id":"7"},"name":"Ada","langs":["en","fr"]}}', options: [txt('root', 'Root element', 'root')], run: (s, o) => { const d = JSON.parse(s); const keys = d && typeof d === 'object' && !Array.isArray(d) ? Object.keys(d) : []; return `<?xml version="1.0" encoding="UTF-8"?>\n` + (keys.length === 1 && !d['@attributes'] ? objToXml(keys[0], d[keys[0]]) : objToXml(o.root || 'root', d)) } },
  'xml-to-json': { inLabel: 'XML', outLabel: 'JSON', ext: 'json', sample: '<user id="7"><name>Ada</name><lang>en</lang><lang>fr</lang></user>', run: (s) => { const d = parseXml(s); const r = d.documentElement; return JSON.stringify({ [r.nodeName]: xmlToObj(r) }, null, 2) } },
  'xml-formatter': { inLabel: 'XML', outLabel: 'Formatted XML', ext: 'xml', sample: '<root><item id="1"><name>One</name></item><item id="2"/></root>', run: (s) => { const d = parseXml(s); return (s.trim().startsWith('<?xml') ? s.trim().match(/^<\?xml[^>]*\?>/)[0] + '\n' : '') + prettyXml(d.documentElement) } },
  'json-to-querystring': { inLabel: 'JSON object', outLabel: 'Query string', sample: '{"q":"tabkit tools","page":2,"tags":["a","b"],"filter":{"type":"pdf"}}', run: (s) => { const p = new URLSearchParams(); const add = (k, v) => { if (v !== null && typeof v === 'object') Object.entries(v).forEach(([a, b]) => add(Array.isArray(v) ? `${k}[]` : `${k}[${a}]`, b)); else p.append(k, v ?? '') }; Object.entries(JSON.parse(s)).forEach(([k, v]) => add(k, v)); return p.toString() } },
  'querystring-to-json': { inLabel: 'Query string or URL', outLabel: 'JSON', ext: 'json', sample: 'https://example.com/search?q=tabkit&tag=a&tag=b&page=2', run: (s) => { const q = s.includes('?') ? s.slice(s.indexOf('?') + 1).split('#')[0] : s.replace(/^\?/, ''); const o = {}; new URLSearchParams(q).forEach((v, k) => { if (k in o) o[k] = [].concat(o[k], v); else o[k] = v }); return JSON.stringify(o, null, 2) } },
  'env-json': {
    inLabel: '.env or JSON', outLabel: 'Result', sample: 'API_URL=https://api.example.com\nDEBUG=true\n# comment\nNAME="Tabkit app"',
    options: [sel('mode', 'Direction', [['e2j', '.env → JSON'], ['j2e', 'JSON → .env']])],
    run: (s, o) => o.mode === 'e2j' ? JSON.stringify(Object.fromEntries(lines(s).map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l.includes('=')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).replace(/^export\s+/, '').trim(), l.slice(i + 1).trim().replace(/^(["'])(.*)\1$/, '$2')] })), null, 2) : Object.entries(JSON.parse(s)).map(([k, v]) => `${k}=${/[\s#"']/.test(String(v)) ? JSON.stringify(String(v)) : v}`).join('\n'),
  },
  'yaml-formatter': { inLabel: 'YAML', outLabel: 'Formatted YAML', ext: 'yaml', sample: 'name:   Tabkit\ntools: [json,   pdf]\nnested: {a: 1,  b: 2}', options: [sel('indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces']])], run: (s, o) => yaml.dump(yaml.load(s), { indent: +o.indent, lineWidth: 100, noRefs: true }) },
  'sql-minifier': { inLabel: 'SQL', outLabel: 'Minified', ext: 'sql', sample: 'SELECT id,\n       name\n  FROM users -- who\n WHERE active = 1;', run: (s) => s.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').replace(/\s*([(),=<>])\s*/g, '$1').trim() },
  'css-minifier': { inLabel: 'CSS', outLabel: 'Minified', ext: 'css', sample: '/* card */\n.card {\n  color: #fff;\n  margin: 0 auto;\n}\n', run: cssMin },
  'css-beautifier': { inLabel: 'CSS', outLabel: 'Formatted', ext: 'css', sample: '.a{color:red;margin:0}.b>.c{padding:4px 8px}', run: cssBeautify },
  'html-minifier': { inLabel: 'HTML', outLabel: 'Minified', ext: 'html', sample: '<div>\n  <!-- note -->\n  <p>  Hello   world  </p>\n</div>', run: htmlMin },
  'html-beautifier': { inLabel: 'HTML', outLabel: 'Formatted', ext: 'html', sample: '<div><h1>Title</h1><p>Hello <b>world</b></p><ul><li>One</li><li>Two</li></ul></div>', run: htmlBeautify },
  'html-to-markdown': { inLabel: 'HTML', outLabel: 'Markdown', ext: 'md', sample: '<h1>Title</h1><p>Hello <strong>world</strong> and <a href="https://example.com">a link</a>.</p><ul><li>One</li><li>Two</li></ul>', run: (s) => new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' }).turndown(s) },
  'markdown-to-html': { inLabel: 'Markdown', outLabel: 'HTML', ext: 'html', sample: '# Title\n\nSome **bold** text and a [link](https://example.com).\n\n- one\n- two', run: (s) => marked.parse(s, { async: false }) },
  'html-to-jsx': { inLabel: 'HTML', outLabel: 'JSX', ext: 'jsx', sample: '<div class="card" style="color: red; margin-top: 4px"><label for="a">Name</label><input id="a" type="text" tabindex="1"><br></div>', run: (s) => s.replace(/\bclass=/g, 'className=').replace(/\bfor=/g, 'htmlFor=').replace(/\btabindex=/g, 'tabIndex=').replace(/\bstyle="([^"]*)"/g, (m, css) => `style={{ ${css.split(';').filter((x) => x.trim()).map((d) => { const [k, ...v] = d.split(':'); return `${k.trim().replace(/-(\w)/g, (a, c) => c.toUpperCase())}: ${JSON.stringify(v.join(':').trim())}` }).join(', ')} }}`).replace(/<(br|hr|img|input|meta|link)([^>]*?)(?<!\/)>/gi, '<$1$2 />').replace(/<!--([\s\S]*?)-->/g, '{/*$1*/}') },
  'url-parser': {
    inLabel: 'URL', outLabel: 'Parts', ext: 'json', sample: 'https://user:pw@example.com:8080/path/to/page.html?q=tabkit&tag=a&tag=b#section',
    run: (s) => { const u = new URL(s.trim()); const params = {}; u.searchParams.forEach((v, k) => { params[k] = k in params ? [].concat(params[k], v) : v }); return JSON.stringify({ href: u.href, protocol: u.protocol, username: u.username, password: u.password, host: u.host, hostname: u.hostname, port: u.port, pathname: u.pathname, search: u.search, hash: u.hash, origin: u.origin, params }, null, 2) },
  },
  'ip-converter': {
    inLabel: 'IPv4 address or integer', outLabel: 'Conversions', sample: '192.168.1.10',
    run: (s) => { const t = s.trim(); if (t.includes('.')) { const p = t.split('.').map(Number); if (p.length !== 4 || p.some((x) => !(x >= 0 && x <= 255) || !Number.isInteger(x))) throw new Error('Not a valid IPv4 address.'); const n = p.reduce((a, b) => a * 256 + b, 0); return `Dotted: ${t}\nInteger: ${n}\nHex: 0x${n.toString(16).padStart(8, '0')}\nBinary: ${p.map((x) => x.toString(2).padStart(8, '0')).join('.')}` } const n = /^0x/i.test(t) ? parseInt(t, 16) : Number(t); if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) throw new Error('Enter an IPv4 address or an integer from 0 to 4294967295.'); const p = [24, 16, 8, 0].map((sh) => (n >>> sh) & 255); return `Dotted: ${p.join('.')}\nInteger: ${n}\nHex: 0x${n.toString(16).padStart(8, '0')}\nBinary: ${p.map((x) => x.toString(2).padStart(8, '0')).join('.')}` },
  },
  'csv-to-sql': {
    inLabel: 'CSV (first row = column names)', outLabel: 'SQL INSERT', ext: 'sql', sample: 'id,name,city\n1,Ada,Paris\n2,Lin,Oslo',
    options: [txt('table', 'Table name', 'my_table'), sel('lang', 'Dialect', [['sql', 'Standard'], ['mysql', 'MySQL (backticks)'], ['postgresql', 'PostgreSQL (quotes)']])],
    run: (s, o) => { const r = Papa.parse(s.trim(), { header: true, skipEmptyLines: true }); if (!r.data.length) throw new Error('No rows found.'); const q = (id) => (o.lang === 'mysql' ? `\`${id}\`` : o.lang === 'postgresql' ? `"${id}"` : id); const cols = r.meta.fields; const v = (x) => (x === '' || x == null ? 'NULL' : /^-?\d+(\.\d+)?$/.test(x) ? x : `'${String(x).replace(/'/g, "''")}'`); return `INSERT INTO ${q(o.table || 'my_table')} (${cols.map(q).join(', ')}) VALUES\n${r.data.map((row) => `  (${cols.map((c) => v(row[c])).join(', ')})`).join(',\n')};` },
  },

  // ===== Data =====
  'csv-to-tsv': { inLabel: 'CSV', outLabel: 'TSV', ext: 'tsv', sample: 'name,city\nAda,Paris\n"Lin, J.",Oslo', run: (s) => unparse(Papa.parse(s.trim()).data, { delimiter: '\t' }) },
  'tsv-to-csv': { inLabel: 'TSV', outLabel: 'CSV', ext: 'csv', sample: 'name\tcity\nAda\tParis\nLin\tOslo', run: (s) => unparse(Papa.parse(s.trim(), { delimiter: '\t' }).data) },
  'csv-to-markdown': { inLabel: 'CSV', outLabel: 'Markdown table', ext: 'md', sample: 'name,city,qty\nAda,Paris,12\nLin,Oslo,8', run: (s) => { const d = Papa.parse(s.trim(), { skipEmptyLines: true }).data; if (!d.length) throw new Error('No rows found.'); const w = Math.max(...d.map((r) => r.length)); const row = (r) => `| ${Array.from({ length: w }, (_, i) => String(r[i] ?? '').replace(/\|/g, '\\|')).join(' | ')} |`; return [row(d[0]), `| ${Array(w).fill('---').join(' | ')} |`, ...d.slice(1).map(row)].join('\n') } },
  'csv-to-html-table': { inLabel: 'CSV', outLabel: 'HTML table', ext: 'html', sample: 'name,city\nAda,Paris\nLin,Oslo', run: (s) => { const d = Papa.parse(s.trim(), { skipEmptyLines: true }).data; const e = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;'); return `<table>\n  <thead>\n    <tr>${d[0].map((c) => `<th>${e(c)}</th>`).join('')}</tr>\n  </thead>\n  <tbody>\n${d.slice(1).map((r) => `    <tr>${r.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`).join('\n')}\n  </tbody>\n</table>` } },
  'csv-transpose': { inLabel: 'CSV', outLabel: 'Transposed CSV', ext: 'csv', sample: 'a,b,c\n1,2,3\n4,5,6', run: (s) => { const d = Papa.parse(s.trim(), { skipEmptyLines: true }).data; const w = Math.max(...d.map((r) => r.length)); return unparse(Array.from({ length: w }, (_, i) => d.map((r) => r[i] ?? ''))) } },
  'csv-remove-duplicates': { inLabel: 'CSV', outLabel: 'Unique rows', ext: 'csv', sample: 'a,b\n1,2\n1,2\n3,4', run: (s) => { const d = Papa.parse(s.trim(), { skipEmptyLines: true }).data; const seen = new Set(); return unparse(d.filter((r, i) => { const k = JSON.stringify(r); if (i && seen.has(k)) return false; seen.add(k); return true })) } },
  'csv-column-extract': {
    inLabel: 'CSV', outLabel: 'Selected columns', ext: 'csv', sample: 'id,name,city,qty\n1,Ada,Paris,12\n2,Lin,Oslo,8',
    options: [txt('cols', 'Columns (names or numbers)', 'name, qty', 'e.g. name, 3')],
    run: (s, o) => { const r = Papa.parse(s.trim(), { header: true, skipEmptyLines: true }); const f = r.meta.fields; const want = o.cols.split(',').map((x) => x.trim()).filter(Boolean).map((c) => (f.includes(c) ? c : f[+c - 1])); if (!want.length || want.some((c) => !c)) throw new Error('A column was not found. Available: ' + f.join(', ')); return unparse(r.data.map((row) => Object.fromEntries(want.map((c) => [c, row[c]])))) },
  },
  'csv-sort': {
    inLabel: 'CSV', outLabel: 'Sorted CSV', ext: 'csv', sample: 'name,qty\nAda,12\nLin,8\nMo,21',
    options: [txt('col', 'Sort by column', 'qty', 'name or number'), sel('dir', 'Order', [['asc', 'Ascending'], ['desc', 'Descending']])],
    run: (s, o) => { const r = Papa.parse(s.trim(), { header: true, skipEmptyLines: true, dynamicTyping: true }); const f = r.meta.fields; const c = f.includes(o.col) ? o.col : f[+o.col - 1]; if (!c) throw new Error('Column not found. Available: ' + f.join(', ')); const k = o.dir === 'asc' ? 1 : -1; return unparse(r.data.sort((a, b) => (typeof a[c] === 'number' && typeof b[c] === 'number' ? (a[c] - b[c]) * k : String(a[c] ?? '').localeCompare(String(b[c] ?? '')) * k))) },
  },
}

more['average-calculator'] = { ...more['number-stats'], outLabel: 'Statistics' }

import { batch1 } from './batch1-transforms.js'
Object.assign(more, batch1)

import { batch2 } from './batch2-transforms.js'
Object.assign(more, batch2)

import { batch3 } from './batch3-transforms.js'
Object.assign(more, batch3)

import { batch4 } from './batch4-transforms.js'
Object.assign(more, batch4)

import { batch5 } from './batch5-transforms.js'
Object.assign(more, batch5)

import { batch6 } from './batch6-transforms.js'
Object.assign(more, batch6)

import { batch7 } from './batch7-transforms.js'
Object.assign(more, batch7)

import { batch8 } from './batch8-transforms.js'
Object.assign(more, batch8)

import { batch9 } from './batch9-transforms.js'
Object.assign(more, batch9)
