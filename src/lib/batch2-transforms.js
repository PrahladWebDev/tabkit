// Batch 2: extra text-in / text-out tools. Merged into `more` by transforms2.js.
import Papa from 'papaparse'

const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const num = (key, label, def) => ({ key, label, type: 'number', default: String(def) })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const uniq = (a) => [...new Set(a)]
const WORD = /[\p{L}\p{N}'’-]+/gu
const wordsOf = (s) => s.match(WORD) || []

const SMALL = new Set('a an and as at but by for in nor of on or per the to up via vs'.split(' '))
const STOP = new Set('a about above after again all am an and any are as at be because been before being below between both but by can did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its me more most my no nor not of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours'.split(' '))

const ACR_SKIP = new Set('a an and at by for in of on or the to'.split(' '))
const cap = (w) => w.replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (m, p, c) => p + c.toUpperCase())

// ---------- ciphers / alphabets ----------
const NATO = { a: 'Alfa', b: 'Bravo', c: 'Charlie', d: 'Delta', e: 'Echo', f: 'Foxtrot', g: 'Golf', h: 'Hotel', i: 'India', j: 'Juliett', k: 'Kilo', l: 'Lima', m: 'Mike', n: 'November', o: 'Oscar', p: 'Papa', q: 'Quebec', r: 'Romeo', s: 'Sierra', t: 'Tango', u: 'Uniform', v: 'Victor', w: 'Whiskey', x: 'X-ray', y: 'Yankee', z: 'Zulu', 0: 'Zero', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine' }

const BR_L = { a: '⠁', b: '⠃', c: '⠉', d: '⠙', e: '⠑', f: '⠋', g: '⠛', h: '⠓', i: '⠊', j: '⠚', k: '⠅', l: '⠇', m: '⠍', n: '⠝', o: '⠕', p: '⠏', q: '⠟', r: '⠗', s: '⠎', t: '⠞', u: '⠥', v: '⠧', w: '⠺', x: '⠭', y: '⠽', z: '⠵' }
const BR_P = { ',': '⠂', ';': '⠆', ':': '⠒', '.': '⠲', '!': '⠖', '?': '⠦', "'": '⠄', '-': '⠤', '(': '⠶', ')': '⠶', '"': '⠶' }
const BR_REV = { ...Object.fromEntries(Object.entries(BR_L).map(([k, v]) => [v, k])), '⠂': ',', '⠆': ';', '⠒': ':', '⠲': '.', '⠖': '!', '⠦': '?', '⠄': "'", '⠤': '-', '⠶': '"' }
const DIG = 'jabcdefghi' // a=1 ... i=9, j=0

function toBraille(s) {
  let out = '', numMode = false
  for (const ch of s) {
    const lo = ch.toLowerCase()
    if (/[0-9]/.test(ch)) { if (!numMode) { out += '⠼'; numMode = true } out += BR_L[DIG[+ch]]; continue }
    numMode = false
    if (BR_L[lo]) out += (ch !== lo ? '⠠' : '') + BR_L[lo]
    else if (BR_P[ch]) out += BR_P[ch]
    else out += ch
  }
  return out
}
function fromBraille(s) {
  let out = '', capNext = false, numMode = false
  for (const ch of s) {
    if (ch === '⠠') { capNext = true; continue }
    if (ch === '⠼') { numMode = true; continue }
    if (ch === '\u2800') { out += ' '; numMode = false; continue }
    const l = BR_REV[ch]
    if (l === undefined) { out += ch; numMode = false; continue }
    if (numMode && /[a-j]/.test(l)) { out += DIG.indexOf(l); continue }
    numMode = false
    out += capNext ? l.toUpperCase() : l
    capNext = false
  }
  return out
}

const shiftLetter = (ch, n) => {
  const c = ch.charCodeAt(0), base = c >= 97 ? 97 : 65
  return String.fromCharCode(((c - base + n) % 26 + 26) % 26 + base)
}

// ---------- colours ----------
const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
function hslToHex(h, s, l) {
  s /= 100; l /= 100
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return '#' + [f(0), f(8), f(4)].map((x) => hex2(x * 255)).join('')
}
function normColor(c) {
  c = c.trim()
  if (c[0] === '#') {
    let h = c.slice(1).toLowerCase()
    if (h.length <= 4) h = [...h].map((x) => x + x).join('')
    return '#' + h
  }
  const n = (c.match(/-?\d*\.?\d+/g) || []).map(Number)
  if (/^rgb/i.test(c)) return '#' + n.slice(0, 3).map((x) => hex2(/%/.test(c) ? x * 2.55 : x)).join('') + (n[3] !== undefined && n[3] < 1 ? hex2(n[3] * 255) : '')
  return hslToHex(n[0], n[1], n[2]) + (n[3] !== undefined && n[3] < 1 ? hex2(n[3] * 255) : '')
}

// ---------- numbers ----------
const groupInt = (int, style) => (style === 'indian' ? int.replace(/(\d)(?=(\d\d)*\d{3}$)/g, '$1,') : int.replace(/\B(?=(\d{3})+(?!\d))/g, ','))

// ---------- domains ----------
const TLDS = new Set('com org net io dev app co in info edu gov uk us ca au de fr jp cn ru br me ai xyz tech online site store shop blog biz tv cc ly gg it es nl se no ch pl'.split(' '))

export const batch2 = {
  'title-case': {
    inLabel: 'Text', outLabel: 'Converted text', sample: 'the quick brown fox: a tale of speed and the art of jumping over lazy dogs',
    options: [sel('style', 'Style', [['title', 'Title Case (small words stay lowercase)'], ['capital', 'Capitalize Every Word'], ['sentence', 'Sentence case']])],
    run: (s, o) => lines(s).map((l) => {
      if (o.style === 'sentence') return l.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, p, c) => p + c.toUpperCase()).replace(/\bi\b(?=['’\s.,!?;:]|$)/g, 'I')
      const parts = l.split(/(\s+)/), idx = parts.map((p, i) => (/\S/.test(p) ? i : -1)).filter((i) => i >= 0)
      return parts.map((p, i) => {
        if (!/\S/.test(p)) return p
        if (/^[A-Z0-9]{2,}$/.test(p)) return p
        const lw = p.toLowerCase(), pos = idx.indexOf(i)
        if (o.style === 'capital') return cap(lw)
        const after = pos > 0 && /[:?!.]$/.test(parts[idx[pos - 1]])
        if (pos !== 0 && pos !== idx.length - 1 && !after && SMALL.has(lw)) return lw
        return cap(lw)
      }).join('')
    }).join('\n'),
  },

  'remove-stop-words': {
    inLabel: 'Text', outLabel: 'Without stop words', sample: 'This is a simple example of how the tool removes the most common words from a sentence.',
    options: [txt('extra', 'Extra words to remove', '', 'comma separated')],
    run: (s, o) => {
      const extra = new Set(o.extra.toLowerCase().split(/[,\s]+/).filter(Boolean))
      return s.replace(/[\p{L}']+/gu, (w) => (STOP.has(w.toLowerCase()) || extra.has(w.toLowerCase()) ? '' : w))
        .replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+([,.;:!?])/g, '$1').replace(/^[ \t]+|[ \t]+$/gm, '')
    },
  },

  'duplicate-word-finder': {
    inLabel: 'Text', outLabel: 'Result', sample: 'This sentence has has a repeated word.\nAnd and another one here in the the middle.',
    options: [sel('mode', 'Action', [['find', 'Find repeated words'], ['fix', 'Remove the repeats']])],
    run: (s, o) => {
      const re = /(?<![\p{L}\p{N}'’])([\p{L}\p{N}'’]+)(?:\s+\1(?![\p{L}\p{N}'’]))+/giu
      if (o.mode === 'fix') return s.replace(re, '$1')
      const found = []
      lines(s).forEach((l, i) => { for (const m of l.matchAll(re)) found.push(`Line ${i + 1}: “${m[0].replace(/\s+/g, ' ')}”`) })
      return found.length ? [`${found.length} repeated ${found.length === 1 ? 'word' : 'words'} found`, '', ...found].join('\n') : 'No repeated words found.'
    },
  },

  'sort-words': {
    inLabel: 'Text', outLabel: 'Sorted words', sample: 'banana apple cherry date elderberry fig',
    options: [sel('order', 'Order', [['az', 'A to Z'], ['za', 'Z to A'], ['len', 'Shortest first'], ['lenr', 'Longest first']]), sel('sep', 'Output', [['\n', 'One per line'], [' ', 'Space separated'], [', ', 'Comma separated']]), sel('dup', 'Remove duplicates', [['no', 'No'], ['yes', 'Yes']])],
    run: (s, o) => {
      let w = wordsOf(s)
      if (o.dup === 'yes') w = uniq(w.map((x) => x.toLowerCase()))
      const cmp = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })
      w.sort(o.order === 'za' ? (a, b) => cmp(b, a) : o.order === 'len' ? (a, b) => a.length - b.length || cmp(a, b) : o.order === 'lenr' ? (a, b) => b.length - a.length || cmp(a, b) : cmp)
      return w.join(o.sep)
    },
  },

  'unique-words': {
    inLabel: 'Text', outLabel: 'Unique words', sample: 'to be or not to be that is the question',
    options: [sel('case', 'Ignore capital letters', [['yes', 'Yes'], ['no', 'No']]), sel('order', 'Order', [['first', 'As they first appear'], ['az', 'A to Z']]), sel('sep', 'Output', [['\n', 'One per line'], [' ', 'Space separated'], [', ', 'Comma separated']])],
    run: (s, o) => {
      let w = wordsOf(s)
      if (o.case === 'yes') w = w.map((x) => x.toLowerCase())
      w = uniq(w)
      if (o.order === 'az') w.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
      return w.join(o.sep)
    },
  },

  'remove-numbers': {
    inLabel: 'Text', outLabel: 'Text without numbers', sample: 'Order 66 shipped on 12/05 for $1,299.50 (15% off).',
    options: [sel('mode', 'Remove', [['numbers', 'Whole numbers (with commas, decimals, %)'], ['digits', 'Only the digit characters']])],
    run: (s, o) => (o.mode === 'digits' ? s.replace(/\d/g, '') : s.replace(/[-+]?\d[\d,]*(?:\.\d+)?%?/g, '')).replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/gm, ''),
  },

  'format-numbers': {
    inLabel: 'Text with numbers', outLabel: 'Formatted', sample: 'Revenue was 1234567.5 last year and 98765432 this year. Founded in 1998.',
    options: [sel('style', 'Grouping', [['intl', '1,234,567'], ['indian', '12,34,567'], ['none', 'Remove separators']]), sel('dec', 'Decimals', [['keep', 'Keep as typed'], ['0', '0'], ['2', '2']]), num('min', 'Skip numbers with fewer digits than', 5)],
    run: (s, o) => s.replace(/(?<![\w.])-?\d[\d,]*(?:\.\d+)?(?![\w])/g, (m) => {
      const neg = m[0] === '-', raw = m.replace(/^-/, '').replace(/,/g, '')
      let [int, frac = ''] = raw.split('.')
      if (int.length < (+o.min || 0) && !/,/.test(m)) return m
      if (o.dec !== 'keep') {
        const v = (+raw).toFixed(+o.dec); [int, frac = ''] = v.split('.')
      }
      const g = o.style === 'none' ? int : groupInt(int, o.style)
      return (neg ? '-' : '') + g + (frac ? '.' + frac : '')
    }),
  },

  'acronym-generator': {
    inLabel: 'Phrases (one per line)', outLabel: 'Acronyms', sample: 'National Aeronautics and Space Administration\nPortable Document Format\nas soon as possible',
    options: [sel('skip', 'Skip small words (of, and, the…)', [['yes', 'Yes'], ['no', 'No']]), sel('fmt', 'Show', [['a', 'Acronym only'], ['b', 'Acronym — phrase']])],
    run: (s, o) => lines(s).filter((l) => l.trim()).map((l) => {
      let w = wordsOf(l).filter((x) => /\p{L}/u.test(x))
      if (o.skip === 'yes') { const k = w.filter((x) => !ACR_SKIP.has(x.toLowerCase())); if (k.length) w = k }
      const a = w.map((x) => x.match(/\p{L}/u)[0].toUpperCase()).join('')
      return o.fmt === 'b' ? `${a} — ${l.trim()}` : a
    }).join('\n'),
  },

  'nato-phonetic': {
    inLabel: 'Text', outLabel: 'Phonetic spelling', sample: 'Tabkit 2026',
    run: (s) => lines(s).map((l) => l.split(/\s+/).filter(Boolean).map((w) => [...w].map((c) => NATO[c.toLowerCase()] || c).join(' ')).join('  /  ')).join('\n'),
  },

  'braille-translator': {
    inLabel: 'Text', outLabel: 'Result', sample: 'Hello World 2026',
    options: [sel('dir', 'Direction', [['to', 'Text to Braille'], ['from', 'Braille to text']])],
    run: (s, o) => (o.dir === 'from' ? fromBraille(s) : toBraille(s)),
  },

  'atbash-cipher': {
    inLabel: 'Text', outLabel: 'Atbash text', sample: 'Hello, World!',
    run: (s) => s.replace(/[a-z]/gi, (c) => String.fromCharCode((c <= 'Z' ? 155 : 219) - c.charCodeAt(0))),
  },

  'vigenere-cipher': {
    inLabel: 'Text', outLabel: 'Result', sample: 'Attack at dawn',
    options: [txt('key', 'Key (letters)', 'LEMON'), sel('mode', 'Mode', [['enc', 'Encrypt'], ['dec', 'Decrypt']])],
    run: (s, o) => {
      const k = (o.key.match(/[a-z]/gi) || []).map((c) => c.toLowerCase().charCodeAt(0) - 97)
      if (!k.length) throw new Error('Enter a key made of letters.')
      let i = 0
      return s.replace(/[a-z]/gi, (c) => shiftLetter(c, (o.mode === 'dec' ? -1 : 1) * k[i++ % k.length]))
    },
  },

  'tsv-to-json': {
    inLabel: 'TSV (tab separated, with a header row)', outLabel: 'JSON', ext: 'json', sample: 'name\tqty\tprice\nPen\t12\t1.5\nBook\t3\t9.99',
    options: [sel('types', 'Detect numbers and booleans', [['yes', 'Yes'], ['no', 'No, keep everything as text']])],
    run: (s, o) => {
      const r = Papa.parse(s.trim(), { header: true, delimiter: '\t', skipEmptyLines: true, dynamicTyping: o.types === 'yes' })
      if (!r.data.length) throw new Error('No rows found. Make sure columns are separated by tabs.')
      return JSON.stringify(r.data, null, 2)
    },
  },

  'csv-delimiter-converter': {
    inLabel: 'Delimited text', outLabel: 'Converted', ext: 'csv', sample: 'name;city;qty\nAda;Delhi;12\nLin;Pune;8',
    options: [sel('from', 'Input uses', [['auto', 'Detect automatically'], [',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']]), sel('to', 'Convert to', [[',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']]), sel('q', 'Quote every field', [['no', 'Only when needed'], ['yes', 'Always']])],
    handles: ['csv'],
    run: (s, o) => {
      const r = Papa.parse(s.trim(), { delimiter: o.from === 'auto' ? '' : o.from, skipEmptyLines: true })
      if (!r.data.length) throw new Error('Nothing to convert.')
      return Papa.unparse(r.data, { delimiter: o.to, newline: '\n', quotes: o.q === 'yes' })
    },
  },

  'extract-domains': {
    inLabel: 'Text or URLs', outLabel: 'Domains', sample: 'See https://www.example.com/a?b=1 and http://blog.tabkit.in/post, or visit github.com/PrahladWebDev.',
    options: [sel('www', 'Remove www.', [['yes', 'Yes'], ['no', 'No']]), sel('u', 'Unique only', [['yes', 'Yes'], ['no', 'No']])],
    run: (s, o) => {
      const re = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s"'<>)]*)?/gi
      let out = []
      for (const m of s.matchAll(re)) {
        const t = m[0], proto = /^https?:\/\//i.test(t)
        let host
        try { host = new URL(proto ? t : 'http://' + t).hostname.toLowerCase() } catch { continue }
        if (!proto && !TLDS.has(host.split('.').pop())) continue
        if (!proto && s[m.index - 1] === '@') continue
        out.push(o.www === 'yes' ? host.replace(/^www\./, '') : host)
      }
      if (o.u === 'yes') out = uniq(out)
      if (!out.length) throw new Error('No domains found.')
      return out.join('\n')
    },
  },

  'extract-colors': {
    inLabel: 'CSS, HTML or any text', outLabel: 'Colors found', sample: '.a { color: #FF5733; background: rgb(14, 165, 233); border-color: hsl(262, 83%, 58%); }\n.b { fill: #fff; }',
    options: [sel('fmt', 'Show as', [['hex', 'HEX (converted)'], ['asis', 'As written']]), sel('cnt', 'Show how many times', [['no', 'No'], ['yes', 'Yes']])],
    run: (s, o) => {
      const found = s.match(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi) || []
      if (!found.length) throw new Error('No colors found.')
      const map = new Map()
      for (const c of found) { const k = o.fmt === 'hex' ? normColor(c) : c.replace(/\s+/g, ' '); map.set(k, (map.get(k) || 0) + 1) }
      return [...map].map(([k, n]) => (o.cnt === 'yes' ? `${k}   × ${n}` : k)).join('\n')
    },
  },

  'email-validator': {
    inLabel: 'Email addresses', outLabel: 'Results', sample: 'ada@example.com\nnot-an-email\nlin@@site.org\nmo@domain\nraj.k+news@mail.co.in',
    options: [sel('show', 'Show', [['all', 'All, with a reason'], ['valid', 'Only valid'], ['invalid', 'Only invalid']])],
    run: (s, o) => {
      const list = s.split(/[\s,;]+/).filter(Boolean)
      const check = (e) => {
        if (e.length > 254) return 'Too long'
        const at = e.split('@')
        if (at.length < 2) return 'Missing @'
        if (at.length > 2) return 'More than one @'
        const [l, d] = at
        if (!l) return 'Nothing before @'
        if (l.length > 64) return 'Name part is too long'
        if (/^\.|\.$|\.\./.test(l)) return 'Dots in the wrong place before @'
        if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(l)) return 'Invalid characters before @'
        if (!d) return 'Nothing after @'
        if (!d.includes('.')) return 'Domain needs a dot, like example.com'
        if (!/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(d) || /(^|\.)-|-(\.|$)/.test(d)) return 'Invalid domain'
        if (d.split('.').pop().length < 2) return 'Domain ending is too short'
        return ''
      }
      const rows = list.map((e) => ({ e, why: check(e) }))
      const good = rows.filter((r) => !r.why).length
      const body = rows.filter((r) => (o.show === 'valid' ? !r.why : o.show === 'invalid' ? r.why : true)).map((r) => (r.why ? `✘  ${r.e}   ${r.why}` : `✔  ${r.e}`))
      return [`${good} valid, ${rows.length - good} invalid`, '', ...body].join('\n')
    },
  },

  'mac-address-formatter': {
    inLabel: 'MAC addresses (one per line)', outLabel: 'Formatted', sample: '00:1A:2B:3C:4D:5E\n00-1a-2b-3c-4d-5f\n001a.2b3c.4d60\n001A2B3C4D61',
    options: [sel('fmt', 'Format', [[':', '00:1A:2B:3C:4D:5E'], ['-', '00-1A-2B-3C-4D-5E'], ['.', '001A.2B3C.4D5E (Cisco)'], ['', '001A2B3C4D5E']]), sel('case', 'Letters', [['up', 'UPPERCASE'], ['low', 'lowercase']])],
    run: (s, o) => lines(s).filter((l) => l.trim()).map((l) => {
      const h = l.replace(/[:\-.\s]/g, '')
      if (!/^[0-9a-f]{12}$/i.test(h)) return `Invalid: ${l.trim()}`
      const v = o.case === 'up' ? h.toUpperCase() : h.toLowerCase()
      return o.fmt === '.' ? v.match(/.{4}/g).join('.') : v.match(/.{2}/g).join(o.fmt)
    }).join('\n'),
  },
}
