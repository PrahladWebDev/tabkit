// Batch 6: extra text-in / text-out tools. Merged into `more` by transforms2.js.
const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const num = (key, label, def) => ({ key, label, type: 'number', default: String(def) })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const parse = (s) => { try { return JSON.parse(s) } catch (e) { throw new Error(`That is not valid JSON. ${e.message}`) } }

const wordsOf = (k) => String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean)
const pascal = (k) => { let n = wordsOf(k).map((w) => w[0].toUpperCase() + w.slice(1)).join(''); if (!n) n = 'Item'; return /^\d/.test(n) ? 'N' + n : n }
const ident = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k))

const ISO = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/
const OID = /^[0-9a-f]{24}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const URLRE = /^https?:\/\/\S+$/i
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Merge an array of objects into one sample, remembering which keys are missing or null somewhere.
function mergeObjs(arr) {
  const sample = {}, count = {}, nulls = new Set()
  arr.forEach((o) => Object.entries(o).forEach(([k, v]) => {
    count[k] = (count[k] || 0) + 1
    if (v === null) nulls.add(k)
    else if (sample[k] === undefined || sample[k] === null) sample[k] = v
    else if (isObj(sample[k]) && isObj(v)) sample[k] = mergeObjs([sample[k], v]).sample
  }))
  Object.keys(count).forEach((k) => { if (sample[k] === undefined) sample[k] = null })
  const optional = new Set(Object.keys(count).filter((k) => count[k] < arr.length))
  return { sample, optional, nulls }
}

// ---------- JSON to Mongoose ----------
function mongooseBody(obj, ind, o, info) {
  const pad = '  '.repeat(ind)
  const skip = (k) => k === '_id' || k === '__v' || (o.ts === 'yes' && (k === 'createdAt' || k === 'updatedAt'))
  const rows = Object.entries(obj).filter(([k]) => !skip(k)).map(([k, v]) => {
    const opt = !!info?.optional.has(k) || !!info?.nulls.has(k)
    return `${pad}${ident(k)}: ${mongooseField(v, ind, o, opt)},`
  })
  return rows.join('\n')
}
function leaf(type, o, opt) {
  return `{ type: ${type}${o.req === 'yes' && !opt ? ', required: true' : ''} }`
}
function primType(v) {
  if (typeof v === 'string') return ISO.test(v) ? 'Date' : OID.test(v) ? 'mongoose.Schema.Types.ObjectId' : 'String'
  if (typeof v === 'number') return 'Number'
  if (typeof v === 'boolean') return 'Boolean'
  return 'mongoose.Schema.Types.Mixed'
}
function mongooseField(v, ind, o, opt) {
  const pad = '  '.repeat(ind)
  if (v === null || v === undefined) return leaf('mongoose.Schema.Types.Mixed', o, true)
  if (Array.isArray(v)) {
    if (!v.length) return '[mongoose.Schema.Types.Mixed]'
    if (v.every(isObj)) {
      const m = mergeObjs(v)
      return `[{\n${mongooseBody(m.sample, ind + 1, o, m)}\n${pad}}]`
    }
    const kinds = new Set(v.map((x) => (x !== null && typeof x === 'object' ? 'x' : primType(x))))
    return `[${kinds.size === 1 && !kinds.has('x') ? [...kinds][0] : 'mongoose.Schema.Types.Mixed'}]`
  }
  if (isObj(v)) return `{\n${mongooseBody(v, ind + 1, o)}\n${pad}}`
  return leaf(primType(v), o, opt)
}
function toMongoose(root, o) {
  let obj = root, info
  if (Array.isArray(root)) {
    if (!root.length || !root.every(isObj)) throw new Error('Give a JSON object, or an array of objects.')
    const m = mergeObjs(root); obj = m.sample; info = m
  }
  if (!isObj(obj)) throw new Error('Give a JSON object, or an array of objects.')
  const name = pascal(o.name.trim() || 'Item'), ts = o.ts === 'yes'
  const body = mongooseBody(obj, ts ? 2 : 1, o, info)
  const head = o.mod === 'cjs' ? "const mongoose = require('mongoose')" : "import mongoose from 'mongoose'"
  const tail = o.mod === 'cjs' ? `module.exports = mongoose.model('${name}', ${name}Schema)` : `export default mongoose.model('${name}', ${name}Schema)`
  const schema = ts
    ? `const ${name}Schema = new mongoose.Schema(\n  {\n${body}\n  },\n  { timestamps: true }\n)`
    : `const ${name}Schema = new mongoose.Schema({\n${body}\n})`
  return `${head}\n\n${schema}\n\n${tail}`
}

// ---------- JSON to Zod ----------
function zodStr(s, o) {
  if (o.formats !== 'yes') return 'z.string()'
  if (EMAIL.test(s)) return 'z.string().email()'
  if (URLRE.test(s)) return 'z.string().url()'
  if (UUID.test(s)) return 'z.string().uuid()'
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(s)) return 'z.string().datetime()'
  return 'z.string()'
}
function zodOf(v, o, ind) {
  if (v === null || v === undefined) return 'z.null()'
  if (typeof v === 'string') return zodStr(v, o)
  if (typeof v === 'boolean') return 'z.boolean()'
  if (typeof v === 'number') return o.int === 'yes' && Number.isInteger(v) ? 'z.number().int()' : 'z.number()'
  if (Array.isArray(v)) {
    if (!v.length) return 'z.array(z.unknown())'
    if (v.every(isObj)) { const m = mergeObjs(v); return `z.array(${zodObj(m.sample, o, ind, m)})` }
    const exprs = [...new Set(v.map((x) => (x === null ? 'z.null()' : zodOf(x, o, ind))))]
    const hasNull = exprs.includes('z.null()'), rest = exprs.filter((e) => e !== 'z.null()')
    const base = rest.length === 0 ? 'z.null()' : rest.length === 1 ? rest[0] : `z.union([${rest.join(', ')}])`
    return `z.array(${hasNull && rest.length ? base + '.nullable()' : base})`
  }
  return zodObj(v, o, ind)
}
function zodObj(obj, o, ind, info) {
  const pad = '  '.repeat(ind + 1)
  const rows = Object.entries(obj).map(([k, v]) => {
    let e = zodOf(v, o, ind + 1)
    if (info?.nulls.has(k) && v !== null) e += '.nullable()'
    if (info?.optional.has(k)) e += '.optional()'
    return `${pad}${ident(k)}: ${e},`
  })
  return rows.length ? `z.object({\n${rows.join('\n')}\n${'  '.repeat(ind)}})` : 'z.object({})'
}
function toZod(root, o) {
  const name = pascal(o.name.trim() || 'Item')
  const expr = zodOf(root, o, 0)
  const out = [`import { z } from 'zod'`, '', `export const ${name}Schema = ${expr}`]
  if (o.ts === 'yes') out.push('', `export type ${name} = z.infer<typeof ${name}Schema>`)
  return out.join('\n')
}

// ---------- .env to .env.example ----------
const SAFE_KEY = /(^|_)(NODE_ENV|ENV|PORT|HOST|HOSTNAME|LOG_LEVEL|TZ|DEBUG|REGION|TIMEOUT|NAME)$/i
function envExample(s, o) {
  const re = /^(\s*(?:export\s+)?)([A-Za-z_][A-Za-z0-9_.-]*)(\s*=\s*)(.*)$/
  let n = 0
  const out = lines(s).map((l) => {
    const m = l.match(re)
    if (!m) return l
    n++
    const [, pre, key, eq, rest] = m
    const quoted = /^["']/.test(rest.trim())
    const cm = !quoted ? rest.match(/\s+(#.*)$/) : null
    const comment = cm ? `  ${cm[1]}` : ''
    const raw = (cm ? rest.slice(0, cm.index) : rest).trim()
    const val = o.mode === 'keep' && SAFE_KEY.test(key) ? raw : o.mode === 'hint' ? `your_${key.toLowerCase()}_here` : ''
    return `${pre}${key}${eq.trim()}${val}${comment}`
  })
  if (!n) throw new Error('No KEY=value lines found. Paste the contents of your .env file.')
  return out.join('\n')
}

// ---------- CSS px <-> rem ----------
const NUM = '(-?(?:\\d+\\.?\\d*|\\.\\d+))'
function cssUnits(s, o) {
  const base = +o.base
  if (!(base > 0)) throw new Error('Base font size must be more than zero.')
  const d = Math.min(6, Math.max(0, Math.floor(+o.dec)))
  const dec = Number.isFinite(d) ? d : 4
  const before = '(^|[^\\w.#$@-])'
  if (o.dir === 'rem') {
    return s.replace(new RegExp(before + NUM + 'rem\\b', 'g'), (m, pre, n) => { const x = parseFloat(n); return pre + (x === 0 ? '0' : `${+(x * base).toFixed(dec)}px`) })
  }
  return s.replace(new RegExp(before + NUM + 'px\\b', 'g'), (m, pre, n) => {
    const x = parseFloat(n)
    if (x === 0) return pre + '0'
    if (o.keep1 === 'yes' && Math.abs(x) <= 1) return m
    return pre + `${+(x / base).toFixed(dec)}rem`
  })
}

// ---------- color list converter ----------
const c255 = (x) => Math.min(255, Math.max(0, Math.round(x)))
function parseColor(t) {
  t = t.trim().replace(/[;,]$/, '')
  let m
  if ((m = t.match(/^(?:#([0-9a-f]{3,4})|#?([0-9a-f]{6}|[0-9a-f]{8}))$/i))) {
    let h = m[1] || m[2]
    if (h.length <= 4) h = [...h].map((c) => c + c).join('')
    const n = h.match(/../g).map((x) => parseInt(x, 16))
    return { r: n[0], g: n[1], b: n[2], a: n[3] === undefined ? 1 : n[3] / 255 }
  }
  if ((m = t.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i))) {
    const ch = (x) => (x.endsWith('%') ? c255(parseFloat(x) * 2.55) : c255(parseFloat(x)))
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
    return { r: ch(m[1]), g: ch(m[2]), b: ch(m[3]), a: Math.min(1, Math.max(0, a)) }
  }
  if ((m = t.match(/^hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i))) {
    const h = (((parseFloat(m[1]) % 360) + 360) % 360) / 360, s = Math.min(1, parseFloat(m[2]) / 100), l = Math.min(1, parseFloat(m[3]) / 100)
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q
    const f = (tt) => { tt = (tt + 1) % 1; return tt < 1 / 6 ? p + (q - p) * 6 * tt : tt < 1 / 2 ? q : tt < 2 / 3 ? p + (q - p) * (2 / 3 - tt) * 6 : p }
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
    return { r: c255(f(h + 1 / 3) * 255), g: c255(f(h) * 255), b: c255(f(h - 1 / 3) * 255), a: Math.min(1, Math.max(0, a)) }
  }
  return null
}
const fmtColor = (c, f, upper) => {
  const a = +c.a.toFixed(2)
  if (f === 'rgb') return a < 1 ? `rgba(${c.r}, ${c.g}, ${c.b}, ${a})` : `rgb(${c.r}, ${c.g}, ${c.b})`
  if (f === 'hsl') {
    const r = c.r / 255, g = c.g / 255, b = c.b / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2
    let h = 0, s = 0
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1))
      h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
      h *= 60
    }
    const H = Math.round(h), S = Math.round(s * 100), L = Math.round(l * 100)
    return a < 1 ? `hsla(${H}, ${S}%, ${L}%, ${a})` : `hsl(${H}, ${S}%, ${L}%)`
  }
  const hx = (x) => x.toString(16).padStart(2, '0')
  const h = `#${hx(c.r)}${hx(c.g)}${hx(c.b)}${c.a < 1 ? hx(Math.round(c.a * 255)) : ''}`
  return upper ? h.toUpperCase() : h
}

// ---------- list compare ----------
function compareLists(s, o) {
  const at = lines(s).findIndex((l) => /^\s*-{3,}\s*$/.test(l))
  if (at < 0) throw new Error('Put a line with --- between list A and list B.')
  const all = lines(s)
  const clean = (arr) => arr.map((x) => x.trim()).filter(Boolean)
  const A = clean(all.slice(0, at)), B = clean(all.slice(at + 1))
  if (!A.length && !B.length) throw new Error('Add items to both lists.')
  const key = (x) => (o.ci === 'yes' ? x.toLowerCase() : x)
  const uniq = (arr) => { const seen = new Set(), r = []; arr.forEach((x) => { const k = key(x); if (!seen.has(k)) { seen.add(k); r.push(x) } }); return r }
  const ua = uniq(A), ub = uniq(B), sa = new Set(ua.map(key)), sb = new Set(ub.map(key))
  const onlyA = ua.filter((x) => !sb.has(key(x))), onlyB = ub.filter((x) => !sa.has(key(x))), both = ua.filter((x) => sb.has(key(x)))
  const block = (t, arr) => `${t} (${arr.length})\n${arr.join('\n') || '–'}`
  if (o.mode === 'a') return onlyA.join('\n')
  if (o.mode === 'b') return onlyB.join('\n')
  if (o.mode === 'both') return both.join('\n')
  if (o.mode === 'union') return uniq([...ua, ...ub]).join('\n')
  return [block('Only in A', onlyA), block('Only in B', onlyB), block('In both', both)].join('\n\n')
}

// ---------- package.json to install commands ----------
function pkgCommands(s, o) {
  const p = parse(s)
  if (!isObj(p)) throw new Error('Paste the contents of a package.json file.')
  const verb = { npm: ['npm install', 'npm install -D'], yarn: ['yarn add', 'yarn add -D'], pnpm: ['pnpm add', 'pnpm add -D'], bun: ['bun add', 'bun add -d'] }[o.pm]
  const spec = (n, v) => {
    if (o.ver !== 'keep' || typeof v !== 'string') return n
    const t = `${n}@${v}`
    return /^[\w@./:-]+$/.test(t) ? t : `'${t.replace(/'/g, "'\\''")}'`
  }
  const dep = Object.entries(p.dependencies || {}).map(([n, v]) => spec(n, v)), dev = Object.entries(p.devDependencies || {}).map(([n, v]) => spec(n, v))
  if (!dep.length && !dev.length) throw new Error('No dependencies or devDependencies found in that JSON.')
  const out = []
  if (dep.length) out.push(`${verb[0]} ${dep.join(' ')}`)
  if (dev.length) out.push(`${verb[1]} ${dev.join(' ')}`)
  return out.join('\n\n')
}

// ---------- HTTP headers ----------
function parseHeaders(s) {
  const list = []
  for (const raw of lines(s)) {
    if (!raw.trim()) continue
    if (/^\s/.test(raw) && list.length) { list[list.length - 1][1] += ' ' + raw.trim(); continue }
    if (/^(HTTP\/\d|[A-Z]+\s+\S+\s+HTTP\/)/.test(raw.trim())) continue
    const m = raw.match(/^(:?[^:\s][^:]*?)\s*:\s*(.*)$/)
    if (m) list.push([m[1].trim(), m[2].trim()])
  }
  return list
}
function headersConvert(s, o) {
  const list = parseHeaders(s)
  if (!list.length) throw new Error('No headers found. Use one "Name: value" per line.')
  const name = (n) => (o.case === 'lower' ? n.toLowerCase() : n)
  if (o.out === 'curl') return list.map(([n, v]) => `-H '${`${name(n)}: ${v}`.replace(/'/g, "'\\''")}'`).join(' \\\n  ')
  const obj = {}
  for (const [n0, v] of list) {
    const n = name(n0), k = Object.keys(obj).find((x) => x.toLowerCase() === n.toLowerCase()) || n
    if (obj[k] === undefined) obj[k] = v
    else if (k.toLowerCase() === 'set-cookie') obj[k] = [].concat(obj[k], v)
    else obj[k] = `${Array.isArray(obj[k]) ? obj[k].join(', ') : obj[k]}, ${v}`
  }
  if (o.out === 'fetch') return `headers: ${JSON.stringify(obj, null, 2)}`
  return JSON.stringify(obj, null, 2)
}

const SAMPLE_JSON = '{"_id":"507f1f77bcf86cd799439011","name":"Ada","email":"ada@example.com","age":36,"score":4.5,"active":true,"createdAt":"2025-03-01T10:00:00Z","tags":["a","b"],"address":{"city":"Delhi","zip":"110001"},"orders":[{"id":1,"total":99.5,"note":null},{"id":2,"total":10}]}'

export const batch6 = {
  'json-to-mongoose-schema': {
    inLabel: 'JSON sample', outLabel: 'Mongoose model', ext: 'js', sample: SAMPLE_JSON,
    options: [txt('name', 'Model name', 'User'), sel('mod', 'Module style', [['esm', 'import / export'], ['cjs', 'require / module.exports']]), sel('ts', 'Add timestamps', [['yes', 'Yes'], ['no', 'No']]), sel('req', 'Mark fields required', [['no', 'No'], ['yes', 'Yes']])],
    run: (s, o) => toMongoose(parse(s), o),
  },

  'json-to-zod-schema': {
    inLabel: 'JSON sample', outLabel: 'Zod schema', ext: 'ts', sample: SAMPLE_JSON,
    options: [txt('name', 'Schema name', 'User'), sel('formats', 'Detect email, URL, UUID, date', [['yes', 'Yes'], ['no', 'No']]), sel('int', 'Whole numbers as .int()', [['yes', 'Yes'], ['no', 'No']]), sel('ts', 'Add TypeScript type', [['yes', 'Yes'], ['no', 'No']])],
    run: (s, o) => toZod(parse(s), o),
  },

  'env-to-example': {
    inLabel: '.env file', outLabel: '.env.example', ext: 'example', sample: '# Server\nNODE_ENV=production\nPORT=5000\nMONGO_URI=mongodb://admin:s3cret@localhost:27017/app\nJWT_SECRET=8f2c9d0a7b1e4c53   # keep this private\nexport REDIS_URL="redis://:pass@127.0.0.1:6379"\n',
    options: [sel('mode', 'Values', [['blank', 'Blank (KEY=)'], ['hint', 'Placeholder (your_key_here)'], ['keep', 'Keep safe ones (PORT, NODE_ENV…)']])],
    run: envExample,
  },

  'css-px-to-rem': {
    inLabel: 'CSS', outLabel: 'Converted CSS', ext: 'css', sample: '.card {\n  padding: 24px 16px;\n  margin-top: -8px;\n  border: 1px solid #ddd;\n  font-size: 14px;\n  width: calc(100% - 32px);\n}',
    options: [sel('dir', 'Direction', [['px', 'px → rem'], ['rem', 'rem → px']]), num('base', 'Base font size (px)', 16), num('dec', 'Decimal places', 4), sel('keep1', 'Keep 1px as is', [['yes', 'Yes (borders)'], ['no', 'No']])],
    run: cssUnits,
  },

  'color-list-converter': {
    inLabel: 'Colors (one per line)', outLabel: 'Converted', sample: '#ff6b35\n#0af\nrgb(43, 75, 255)\nhsl(160, 80%, 35%)\nrgba(0, 0, 0, 0.5)',
    options: [sel('fmt', 'Convert to', [['hex', 'HEX'], ['rgb', 'RGB'], ['hsl', 'HSL'], ['vars', 'CSS variables'], ['array', 'JavaScript array']]), sel('case', 'HEX letters', [['lower', 'lowercase'], ['upper', 'UPPERCASE']])],
    run: (s, o) => {
      const items = lines(s).map((l) => l.trim()).filter(Boolean)
      if (!items.length) throw new Error('Add at least one color.')
      const up = o.case === 'upper', f = o.fmt === 'vars' || o.fmt === 'array' ? 'hex' : o.fmt
      const conv = items.map((t) => { const c = parseColor(t); return { t, v: c ? fmtColor(c, f, up) : null } })
      if (o.fmt === 'vars') return `:root {\n${conv.map((x, i) => (x.v ? `  --color-${i + 1}: ${x.v};` : `  /* not recognised: ${x.t} */`)).join('\n')}\n}`
      if (o.fmt === 'array') return `const colors = [\n${conv.filter((x) => x.v).map((x) => `  '${x.v}',`).join('\n')}\n]`
      return conv.map((x) => x.v ?? `${x.t}   ← not recognised`).join('\n')
    },
  },

  'lines-json-array': {
    inLabel: 'Lines, or a JSON array', outLabel: 'Result', ext: 'json', sample: 'apple\nbanana\n42\ncherry',
    options: [sel('dir', 'Direction', [['to', 'Lines → JSON array'], ['from', 'JSON array → lines']]), sel('num', 'Numbers', [['auto', 'Keep numbers as numbers'], ['str', 'Everything as text']]), sel('style', 'Output style', [['pretty', 'One item per line'], ['compact', 'Single line']])],
    run: (s, o) => {
      if (o.dir === 'from') {
        const a = parse(s)
        if (!Array.isArray(a)) throw new Error('Paste a JSON array, like ["a", "b"].')
        return a.map((x) => (x !== null && typeof x === 'object' ? JSON.stringify(x) : String(x))).join('\n')
      }
      const items = lines(s).map((l) => l.trim()).filter(Boolean).map((l) => (o.num === 'auto' && /^-?\d+(\.\d+)?$/.test(l) ? Number(l) : l))
      if (!items.length) throw new Error('Add at least one line.')
      return o.style === 'compact' ? JSON.stringify(items) : JSON.stringify(items, null, 2)
    },
  },

  'list-compare': {
    inLabel: 'List A, a --- line, then list B', outLabel: 'Comparison', sample: 'apple\nbanana\ncherry\ndate\n---\nbanana\ncherry\nelderberry\nfig',
    options: [sel('mode', 'Show', [['summary', 'Everything, in sections'], ['a', 'Only in A'], ['b', 'Only in B'], ['both', 'In both lists'], ['union', 'All items, no repeats']]), sel('ci', 'Ignore capital letters', [['no', 'No'], ['yes', 'Yes']])],
    run: compareLists,
  },

  'regex-escape': {
    inLabel: 'Text', outLabel: 'Result', sample: 'Price: $5.00 (approx.) [see a|b] 1+1=2?',
    options: [sel('mode', 'Action', [['esc', 'Escape for a regex'], ['unesc', 'Remove the escapes']]), sel('per', 'Handle each line on its own', [['no', 'No, whole text'], ['yes', 'Yes']])],
    run: (s, o) => {
      const f = (x) => (o.mode === 'unesc' ? x.replace(/\\([.*+?^${}()|[\]\\/-])/g, '$1') : x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      return o.per === 'yes' ? lines(s).map(f).join('\n') : f(s)
    },
  },

  'package-json-install-commands': {
    inLabel: 'package.json', outLabel: 'Install commands', ext: 'sh', sample: '{\n  "dependencies": { "express": "^4.19.2", "mongoose": "~8.4.0" },\n  "devDependencies": { "nodemon": "^3.1.0", "vite": ">=5 <6" }\n}',
    options: [sel('pm', 'Package manager', [['npm', 'npm'], ['yarn', 'Yarn'], ['pnpm', 'pnpm'], ['bun', 'Bun']]), sel('ver', 'Versions', [['latest', 'Latest of each'], ['keep', 'Keep the ranges']])],
    run: pkgCommands,
  },

  'http-headers-converter': {
    inLabel: 'Raw HTTP headers', outLabel: 'Result', ext: 'txt', sample: 'HTTP/1.1 200 OK\nContent-Type: application/json; charset=utf-8\nCache-Control: no-store\nSet-Cookie: a=1; Path=/\nSet-Cookie: b=2; Path=/\nAuthorization: Bearer abc.def.ghi',
    options: [sel('out', 'Convert to', [['json', 'JSON object'], ['curl', 'curl -H flags'], ['fetch', 'fetch headers']]), sel('case', 'Header names', [['keep', 'Keep as written'], ['lower', 'lowercase']])],
    run: headersConvert,
  },
}
