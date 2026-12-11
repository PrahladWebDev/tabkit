// Batch 8: more text-in / text-out tools. Merged into `more` by transforms2.js.
const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const num = (key, label, def) => ({ key, label, type: 'number', default: String(def) })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const parse = (s) => { try { return JSON.parse(s) } catch (e) { throw new Error(`That is not valid JSON. ${e.message}`) } }
const wordsOf = (k) => String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean)
const pascal = (k) => { const n = wordsOf(k).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Item'; return /^\d/.test(n) ? 'N' + n : n }
const camel = (k) => { const p = pascal(k); return p[0].toLowerCase() + p.slice(1) }

// ---------- TOML ----------
function parseToml(src) {
  let i = 0
  const n = src.length
  const err = (m) => { throw new Error(`Line ${src.slice(0, i).split('\n').length}: ${m}`) }
  const ws = () => { while (i < n && (src[i] === ' ' || src[i] === '\t')) i++ }
  const skipAll = () => { for (;;) { const c = src[i]; if (c === ' ' || c === '\t' || c === '\r' || c === '\n') i++; else if (c === '#') { while (i < n && src[i] !== '\n') i++ } else break } }
  const esc = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' }
  function str() {
    const q = src[i], multi = src.startsWith(q + q + q, i)
    if (multi) {
      i += 3
      if (src[i] === '\r') i++
      if (src[i] === '\n') i++
      let out = ''
      for (;;) {
        if (i >= n) err('A multi-line string was never closed.')
        if (src.startsWith(q + q + q, i)) { let extra = 0; while (src[i + 3 + extra] === q && extra < 2) extra++; out += q.repeat(extra); i += 3 + extra; return out }
        if (q === '"' && src[i] === '\\') {
          const c = src[i + 1]
          if (c === '\n' || c === '\r' || c === ' ' || c === '\t') { i++; while (/\s/.test(src[i] || '')) i++; continue }
          out += readEsc(); continue
        }
        out += src[i++]
      }
    }
    i++
    let out = ''
    while (i < n && src[i] !== q) {
      if (src[i] === '\n') err('A string cannot span lines. Use triple quotes for that.')
      if (q === '"' && src[i] === '\\') out += readEsc(); else out += src[i++]
    }
    if (src[i] !== q) err('A string was never closed.')
    i++
    return out
  }
  function readEsc() {
    const c = src[i + 1]
    if (c === 'u' || c === 'U') { const len = c === 'u' ? 4 : 8, h = src.slice(i + 2, i + 2 + len); if (!/^[0-9a-fA-F]+$/.test(h) || h.length < len) err('Bad \\u escape.'); i += 2 + len; return String.fromCodePoint(parseInt(h, 16)) }
    if (esc[c] === undefined) err(`Unknown escape \\${c}.`)
    i += 2
    return esc[c]
  }
  function keyPart() {
    ws()
    if (src[i] === '"' || src[i] === "'") return str()
    const m = /^[A-Za-z0-9_-]+/.exec(src.slice(i, i + 200))
    if (!m) err('Expected a key name.')
    i += m[0].length
    return m[0]
  }
  function key() { const p = [keyPart()]; ws(); while (src[i] === '.') { i++; p.push(keyPart()); ws() } return p }
  function value() {
    ws()
    const c = src[i]
    if (c === '"' || c === "'") return str()
    if (c === '[') {
      i++
      const arr = []
      for (;;) { skipAll(); if (src[i] === ']') { i++; return arr } arr.push(value()); skipAll(); if (src[i] === ',') { i++; continue } if (src[i] === ']') { i++; return arr } err('Expected a comma or ] in the array.') }
    }
    if (c === '{') {
      i++
      const o = {}
      ws()
      if (src[i] === '}') { i++; return o }
      for (;;) {
        ws(); const k = key(); ws()
        if (src[i] !== '=') err('Expected = after the key.')
        i++
        put(o, k, value())
        ws()
        if (src[i] === ',') { i++; continue }
        if (src[i] === '}') { i++; return o }
        err('Expected a comma or } in the inline table.')
      }
    }
    const rest = src.slice(i, i + 64)
    let m = rest.match(/^\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?)?/) || rest.match(/^\d{2}:\d{2}:\d{2}(?:\.\d+)?/)
    if (m) { i += m[0].length; return m[0] }
    m = /^[^\s,\]}#]+/.exec(rest)
    if (!m) err('Expected a value.')
    i += m[0].length
    const t = m[0].replace(/_/g, '')
    if (t === 'true') return true
    if (t === 'false') return false
    if (/^[+-]?(inf|nan)$/.test(t)) return t
    if (/^[+-]?(0|[1-9]\d*)$/.test(t)) return Number(t)
    if (/^0x[0-9a-f]+$/i.test(t)) return parseInt(t, 16)
    if (/^0o[0-7]+$/.test(t)) return parseInt(t.slice(2), 8)
    if (/^0b[01]+$/.test(t)) return parseInt(t.slice(2), 2)
    if (/^[+-]?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(t)) return Number(t)
    i -= m[0].length
    err(`“${m[0]}” is not a valid value. Strings need quotes.`)
  }
  function descend(base, keys) {
    for (const k of keys) {
      if (base[k] === undefined) base[k] = {}
      let nx = base[k]
      if (Array.isArray(nx)) nx = nx[nx.length - 1]
      if (!isObj(nx)) err(`“${k}” is already set to something that is not a table.`)
      base = nx
    }
    return base
  }
  function put(target, keys, v) {
    const t = descend(target, keys.slice(0, -1)), k = keys[keys.length - 1]
    if (Object.prototype.hasOwnProperty.call(t, k)) err(`The key “${k}” is set twice.`)
    t[k] = v
  }
  const root = {}
  let cur = root
  for (;;) {
    skipAll()
    if (i >= n) break
    if (src[i] === '[') {
      const arr = src[i + 1] === '['
      i += arr ? 2 : 1
      const k = key(); ws()
      if (src.slice(i, i + (arr ? 2 : 1)) !== (arr ? ']]' : ']')) err('Expected the table header to end with ].')
      i += arr ? 2 : 1
      if (arr) {
        const parent = descend(root, k.slice(0, -1)), last = k[k.length - 1]
        if (parent[last] === undefined) parent[last] = []
        if (!Array.isArray(parent[last])) err(`“${last}” is already a table, not a list of tables.`)
        const o = {}
        parent[last].push(o)
        cur = o
      } else cur = descend(root, k)
    } else {
      const k = key(); ws()
      if (src[i] !== '=') err('Expected = after the key.')
      i++
      put(cur, k, value())
    }
    ws()
    if (src[i] === '#') { while (i < n && src[i] !== '\n') i++ }
    if (i < n && src[i] !== '\n' && src[i] !== '\r') err('Unexpected text after the value.')
  }
  return root
}

// ---------- INI / properties ----------
const autoType = (v) => (/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v === 'null' ? null : v)
function setNested(obj, path, val) {
  let o = obj
  for (let i = 0; i < path.length - 1; i++) { if (!isObj(o[path[i]])) o[path[i]] = {}; o = o[path[i]] }
  o[path[path.length - 1]] = val
}
function iniToJson(s, o) {
  const root = {}
  let cur = root
  for (const raw of lines(s)) {
    const l = raw.trim()
    if (!l || l[0] === ';' || l[0] === '#') continue
    const sec = l.match(/^\[(.+)\]$/)
    if (sec) { const name = sec[1].trim(), p = o.nest === 'yes' ? name.split('.') : [name]; let t = root; for (const k of p) { if (!isObj(t[k])) t[k] = {}; t = t[k] } cur = t; continue }
    const m = l.match(/^([^=:]+?)\s*[=:]\s*(.*)$/)
    if (!m) continue
    let v = m[2].replace(/\s+[;#].*$/, '').trim()
    if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1)
    else if (o.types === 'auto') v = autoType(v)
    if (o.nest === 'yes') setNested(cur, m[1].trim().split('.'), v); else cur[m[1].trim()] = v
  }
  return root
}
function propsToJson(s, o) {
  const root = {}
  const src = lines(s)
  for (let i = 0; i < src.length; i++) {
    let l = src[i].replace(/^\s+/, '')
    if (!l || l[0] === '#' || l[0] === '!') continue
    while (/(?:^|[^\\])(?:\\\\)*\\$/.test(l) && i + 1 < src.length) l = l.slice(0, -1) + src[++i].replace(/^\s+/, '')
    const m = l.match(/^((?:\\.|[^=:\s\\])+)\s*[=:\s]\s*(.*)$/) || [null, l, '']
    const un = (x) => x.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\(.)/g, '$1')
    const k = un(m[1]); let v = un(m[2].trim())
    if (o.types === 'auto') v = autoType(v)
    if (o.nest === 'yes') setNested(root, k.split('.').map((p) => p.replace(/\[(\d+)\]$/, '')), v); else root[k] = v
  }
  return root
}
function flat(o, pre = '') {
  const out = []
  for (const [k, v] of Object.entries(o)) {
    const key = pre ? `${pre}.${k}` : k
    if (isObj(v)) out.push(...flat(v, key))
    else if (Array.isArray(v)) v.forEach((x, i) => (isObj(x) ? out.push(...flat(x, `${key}[${i}]`)) : out.push([`${key}[${i}]`, x])))
    else out.push([key, v])
  }
  return out
}
function iniOrProps(s, o) {
  if (o.dir === 'json') {
    const obj = o.fmt === 'ini' ? iniToJson(s, o) : propsToJson(s, o)
    return JSON.stringify(obj, null, 2)
  }
  const data = parse(s)
  if (!isObj(data)) throw new Error('Give a JSON object, like {"name": "app"}.')
  const val = (v) => (v === null ? '' : String(v))
  if (o.fmt === 'props') return flat(data).map(([k, v]) => `${k}=${val(v).replace(/\\/g, '\\\\').replace(/\n/g, '\\n')}`).join('\n')
  const top = Object.entries(data).filter(([, v]) => !isObj(v)), secs = Object.entries(data).filter(([, v]) => isObj(v))
  const out = top.map(([k, v]) => `${k} = ${val(Array.isArray(v) ? JSON.stringify(v) : v)}`)
  secs.forEach(([k, v]) => { out.push('', `[${k}]`, ...flat(v).map(([kk, vv]) => `${kk} = ${val(vv)}`)) })
  return out.join('\n').trim()
}

// ---------- JSON to C# / Java ----------
const ISO = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/
function mergeObjs(arr) {
  const sample = {}, count = {}, nulls = new Set()
  arr.forEach((o) => Object.entries(o).forEach(([k, v]) => {
    count[k] = (count[k] || 0) + 1
    if (v === null) nulls.add(k)
    else if (sample[k] === undefined || sample[k] === null) sample[k] = v
    else if (isObj(sample[k]) && isObj(v)) sample[k] = mergeObjs([sample[k], v]).sample
    else if (typeof v === 'number' && typeof sample[k] === 'number' && !Number.isInteger(v)) sample[k] = v
  }))
  Object.keys(count).forEach((k) => { if (sample[k] === undefined) sample[k] = null })
  return { sample, optional: new Set(Object.keys(count).filter((k) => count[k] < arr.length)), nulls }
}
const singular = (w) => (/ies$/i.test(w) ? w.replace(/ies$/i, 'y') : /(ss|us)$/i.test(w) ? w : w.replace(/s$/i, ''))
function infer(rootName, root) {
  const classes = [], used = new Set()
  const uniq = (base) => { let n = base, i = 2; while (used.has(n)) n = base + i++; used.add(n); return n }
  const typeOf = (v, hint) => {
    if (v === null || v === undefined) return { k: 'any' }
    if (typeof v === 'string') return ISO.test(v) ? { k: 'date', sub: /^\d{4}-\d{2}-\d{2}$/.test(v) ? 'day' : /(Z|[+-]\d{2}:?\d{2})$/.test(v) ? 'instant' : 'local' } : { k: 'string' }
    if (typeof v === 'boolean') return { k: 'bool' }
    if (typeof v === 'number') return { k: Number.isInteger(v) ? (Math.abs(v) > 2147483647 ? 'long' : 'int') : 'double' }
    if (Array.isArray(v)) {
      if (!v.length) return { k: 'list', of: { k: 'any' } }
      if (v.every(isObj)) { const m = mergeObjs(v); return { k: 'list', of: classOf(singular(hint), m.sample, m) } }
      const ts = v.map((x) => typeOf(x, hint)), f = ts[0]
      return { k: 'list', of: ts.every((t) => t.k === f.k) ? f : ts.every((t) => ['int', 'long', 'double'].includes(t.k)) ? { k: 'double' } : { k: 'any' } }
    }
    return classOf(hint, v)
  }
  const classOf = (hint, obj, info) => {
    const c = { name: uniq(pascal(hint)), fields: [] }
    classes.push(c)
    c.fields = Object.entries(obj).map(([key, v]) => ({ key, type: typeOf(v, key), optional: info ? info.optional.has(key) || info.nulls.has(key) : v === null }))
    return { k: 'class', name: c.name }
  }
  let obj = root, info
  if (Array.isArray(root)) { if (!root.length || !root.every(isObj)) throw new Error('Give a JSON object, or an array of objects.'); info = mergeObjs(root); obj = info.sample }
  if (!isObj(obj)) throw new Error('Give a JSON object, or an array of objects.')
  classOf(rootName, obj, info)
  return classes
}
function csharp(root, o) {
  const classes = infer(o.name.trim() || 'Root', root)
  const attr = o.attr === 'yes', rec = o.style === 'record', nullable = o.nullable === 'yes'
  const T = (t, opt) => {
    let s = { string: 'string', int: 'int', long: 'long', double: 'double', bool: 'bool', date: 'DateTime', any: 'object' }[t.k]
    if (t.k === 'list') s = `List<${T(t.of, false)}>`
    if (t.k === 'class') s = t.name
    return opt && nullable ? s + '?' : s
  }
  const body = classes.map((c) => {
    const f = c.fields.map((x) => {
      let pn = pascal(x.key)
      if (pn === c.name) pn += 'Value'
      return { ...x, pn, ty: T(x.type, x.optional), need: attr && pn !== x.key }
    })
    if (rec) return `public record ${c.name}(\n${f.map((x) => `    ${x.need ? `[property: JsonPropertyName(${JSON.stringify(x.key)})] ` : ''}${x.ty} ${x.pn}`).join(',\n')}\n);`
    return `public class ${c.name}\n{\n${f.map((x) => {
      const init = x.optional && nullable ? '' : x.type.k === 'string' ? ' = string.Empty;' : x.type.k === 'list' || x.type.k === 'class' ? ' = new();' : ''
      return `${x.need ? `    [JsonPropertyName(${JSON.stringify(x.key)})]\n` : ''}    public ${x.ty} ${x.pn} { get; set; }${init}`
    }).join('\n\n')}\n}`
  })
  const usings = ['using System;', 'using System.Collections.Generic;', ...(attr ? ['using System.Text.Json.Serialization;'] : [])]
  return `${usings.join('\n')}\n\n${body.join('\n\n')}`
}
function java(root, o) {
  const classes = infer(o.name.trim() || 'Root', root)
  const style = o.style, imports = new Set()
  const box = { int: 'Integer', long: 'Long', double: 'Double', bool: 'Boolean' }
  const prim = { int: 'int', long: 'long', double: 'double', bool: 'boolean' }
  const T = (t, opt, inList) => {
    if (t.k === 'list') { imports.add('java.util.List'); return `List<${T(t.of, true, true)}>` }
    if (t.k === 'class') return t.name
    if (t.k === 'date') { const n = { day: 'LocalDate', instant: 'Instant', local: 'LocalDateTime' }[t.sub]; imports.add(`java.time.${n}`); return n }
    if (t.k === 'string') return 'String'
    if (t.k === 'any') return 'Object'
    return opt || inList ? box[t.k] : prim[t.k]
  }
  const jp = o.json === 'yes'
  const parts = classes.map((c, idx) => {
    const vis = idx === 0 ? 'public ' : ''
    const f = c.fields.map((x) => ({ ...x, fn: camel(x.key), ty: T(x.type, x.optional) })).map((x) => ({ ...x, fn: /^(class|int|long|double|boolean|new|default|package|public|private|static|final|void|return|if|else|for|while|switch|case|try|catch|this|super|import|enum|interface|abstract|char|byte|short|float|do|break|continue|throw|throws|null|true|false)$/.test(x.fn) ? x.fn + 'Value' : x.fn }))
    const ann = (x) => { if (jp && x.fn !== x.key) { imports.add('com.fasterxml.jackson.annotation.JsonProperty'); return `@JsonProperty(${JSON.stringify(x.key)}) ` } return '' }
    if (style === 'record') return `${vis}record ${c.name}(\n${f.map((x) => `    ${ann(x)}${x.ty} ${x.fn}`).join(',\n')}\n) {}`
    if (style === 'lombok') { imports.add('lombok.Data'); return `@Data\n${vis}class ${c.name} {\n${f.map((x) => `    ${ann(x)}private ${x.ty} ${x.fn};`).join('\n')}\n}` }
    const acc = f.map((x) => { const cap = x.fn[0].toUpperCase() + x.fn.slice(1), g = x.ty === 'boolean' ? `is${cap}` : `get${cap}`; return `    public ${x.ty} ${g}() {\n        return ${x.fn};\n    }\n\n    public void set${cap}(${x.ty} ${x.fn}) {\n        this.${x.fn} = ${x.fn};\n    }` })
    return `${vis}class ${c.name} {\n${f.map((x) => `    ${ann(x)}private ${x.ty} ${x.fn};`).join('\n')}\n\n${acc.join('\n\n')}\n}`
  })
  const head = [...(o.pkg.trim() ? [`package ${o.pkg.trim()};`, ''] : []), ...[...imports].sort().map((i) => `import ${i};`)]
  return `${head.join('\n')}${imports.size ? '\n\n' : head.length ? '' : ''}${parts.join('\n\n')}${classes.length > 1 ? '\n\n// Java allows one public class per file. Move the others into their own files if you prefer.' : ''}`.trim()
}

// ---------- recipe scaler ----------
const UF = { '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅕': 0.2, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 }
const FR = [[0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'], [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [7 / 8, '⅞'], [1, '']]
function fmtQty(x, nice) {
  if (x >= 10) return String(Math.round(x))
  const whole = Math.floor(x), frac = x - whole
  let best = FR[0], d = 9
  for (const f of FR) { const dd = Math.abs(frac - f[0]); if (dd < d) { d = dd; best = f } }
  if (d <= 0.03 && nice === 'fractions') {
    if (best[0] === 1) return String(whole + 1)
    return `${whole || ''}${whole && best[1] ? ' ' : ''}${best[1]}` || '0'
  }
  return String(+x.toFixed(2))
}
const QTY = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\s*[½⅓⅔¼¾⅕⅛⅜⅝⅞]|\\d+\\/\\d+|\\d*\\.\\d+|\\d+|[½⅓⅔¼¾⅕⅛⅜⅝⅞])'
const qtyVal = (t) => {
  t = t.trim()
  let m
  if ((m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + +m[2] / +m[3]
  if ((m = t.match(/^(\d+)\s*([½⅓⅔¼¾⅕⅛⅜⅝⅞])$/))) return +m[1] + UF[m[2]]
  if ((m = t.match(/^(\d+)\/(\d+)$/))) return +m[1] / +m[2]
  if (UF[t] !== undefined) return UF[t]
  return parseFloat(t)
}
function scaleRecipe(s, o) {
  const from = +o.from, to = +o.to
  if (!(from > 0) || !(to > 0)) throw new Error('Both servings numbers must be above zero.')
  const f = to / from
  const re = new RegExp(`^(\\s*(?:[-*•]\\s*)?)(${QTY})(?:(\\s*(?:-|–|to)\\s*)(${QTY}))?(?=\\s|$|[a-zA-Z(])`)
  let scaled = 0
  const out = lines(s).map((l) => {
    const m = l.match(re)
    if (!m) return l
    const a = qtyVal(m[2]), b = m[4] ? qtyVal(m[4]) : null
    if (!(a >= 0) || (b !== null && !(b >= 0))) return l
    scaled++
    return m[1] + fmtQty(a * f, o.style) + (b !== null ? m[3] + fmtQty(b * f, o.style) : '') + l.slice(m[0].length)
  })
  if (!scaled) throw new Error('No amounts found. Start each line with a number, like 1 1/2 cups flour.')
  return out.join('\n')
}

// ---------- duplicate JSON keys ----------
function findDupKeys(s) {
  let i = 0, line = 1
  const dups = []
  const fail = (m) => { throw new Error(`Line ${line}: ${m}`) }
  const ws = () => { while (i < s.length && /\s/.test(s[i])) { if (s[i] === '\n') line++; i++ } }
  const str = () => {
    let j = i + 1
    while (j < s.length && s[j] !== '"') { if (s[j] === '\n') fail('A string is not closed.'); j += s[j] === '\\' ? 2 : 1 }
    if (j >= s.length) fail('A string is not closed.')
    const raw = s.slice(i, j + 1); i = j + 1
    try { return JSON.parse(raw) } catch { return fail('A string has a bad escape.') }
  }
  const val = (path) => {
    ws()
    const c = s[i]
    if (c === '{') {
      i++; ws()
      if (s[i] === '}') { i++; return }
      const seen = new Map()
      for (;;) {
        ws()
        if (s[i] !== '"') fail('Expected a key in quotes.')
        const kl = line, k = str()
        ws()
        if (s[i] !== ':') fail('Expected : after the key.')
        i++
        if (seen.has(k)) dups.push({ k, path, line: kl, first: seen.get(k) }); else seen.set(k, kl)
        val(path + (/^[A-Za-z_]\w*$/.test(k) ? `.${k}` : `[${JSON.stringify(k)}]`))
        ws()
        if (s[i] === ',') { i++; continue }
        if (s[i] === '}') { i++; return }
        fail('Expected a comma or } here.')
      }
    } else if (c === '[') {
      i++; ws()
      if (s[i] === ']') { i++; return }
      let idx = 0
      for (;;) { val(`${path}[${idx++}]`); ws(); if (s[i] === ',') { i++; continue } if (s[i] === ']') { i++; return } fail('Expected a comma or ] here.') }
    } else if (c === '"') str()
    else {
      const m = /^(-?\d+(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(s.slice(i, i + 40))
      if (!m) fail('Expected a value here.')
      i += m[0].length
    }
  }
  val('$')
  ws()
  if (i < s.length) fail('There is extra text after the JSON.')
  return dups
}

// ---------- CSV to YAML ----------
function parseCsv(text, d) {
  const rows = []
  let row = [], f = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true
    else if (c === d) { row.push(f); f = '' }
    else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = '' }
    else f += c
  }
  if (f !== '' || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row) }
  return rows.filter((r) => r.some((x) => x.trim() !== ''))
}
const yamlStr = (v) => (v === '' || /^(true|false|null|yes|no|on|off|~|y|n)$/i.test(v) || /^[-+]?(\d[\d_]*\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(v) || /^[\s]|[\s]$|^[-?:,[\]{}#&*!|>'"%@`]|: |:$| #|[\n\t]/.test(v) ? JSON.stringify(v) : v)
function csvToYaml(s, o) {
  const first = lines(s)[0] || ''
  const d = o.delim === 'auto' ? ([',', ';', '\t', '|'].map((c) => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0]) : o.delim === 'tab' ? '\t' : o.delim
  const rows = parseCsv(s, d)
  if (rows.length < 2) throw new Error('Add a header row and at least one data row.')
  const head = rows[0].map((h) => h.trim())
  if (head.some((h) => !h)) throw new Error('Every column needs a header name in the first row.')
  const val = (v) => {
    if (o.types === 'text') return yamlStr(v)
    const t = v.trim()
    if (t === '') return 'null'
    if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(t)) return t
    if (/^(true|false)$/i.test(t)) return t.toLowerCase()
    return yamlStr(v)
  }
  return rows.slice(1).map((r) => head.map((h, i) => `${i === 0 ? '- ' : '  '}${yamlStr(h)}: ${val(r[i] ?? '')}`).join('\n')).join('\n')
}

// ---------- URL cleaner ----------
const TRACK = /^(utm_[a-z0-9_]+|fbclid|gclid|gclsrc|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_ga|_gl|vero_id|mkt_tok|twclid|ttclid|li_fat_id|s_cid|spm)$/i
function cleanUrls(s, o) {
  const items = lines(s).map((l) => l.trim()).filter(Boolean)
  if (!items.length) throw new Error('Add at least one URL.')
  const seen = new Set(), out = []
  for (const l of items) {
    let u
    try { u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(l) ? l : `https://${l}`) } catch { out.push(`${l}   ← not a URL`); continue }
    if (o.https === 'yes' && u.protocol === 'http:') u.protocol = 'https:'
    if (o.www === 'yes') u.hostname = u.hostname.replace(/^www\./, '')
    if (o.track === 'yes') for (const k of [...u.searchParams.keys()]) if (TRACK.test(k) || (o.ref === 'yes' && k.toLowerCase() === 'ref')) u.searchParams.delete(k)
    if (o.sort === 'yes') u.searchParams.sort()
    if (o.hash === 'yes') u.hash = ''
    if (o.slash === 'yes' && u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, '')
    let r = u.toString()
    if (o.slash === 'yes' && u.pathname === '/' && !u.search && !u.hash) r = r.replace(/\/$/, '')
    if (o.dedupe === 'yes') { if (seen.has(r)) continue; seen.add(r) }
    out.push(r)
  }
  return out.join('\n')
}

const SAMPLE_JSON = '{"id":42,"name":"Ada Lovelace","email":"ada@example.com","active":true,"balance":1234.5,"joined":"2025-03-01T10:00:00Z","tags":["math","code"],"address":{"city":"London","zip":"N1"},"orders":[{"id":1,"total":99.5,"note":null},{"id":2,"total":10}]}'

export const batch8 = {
  'toml-to-json': {
    inLabel: 'TOML', outLabel: 'JSON', ext: 'json', sample: '[package]\nname = "my-crate"\nversion = "0.1.0"\nedition = "2021"\nauthors = ["Ada <ada@example.com>"]\n\n[dependencies]\nserde = { version = "1.0", features = ["derive"] }\ntokio = "1"\n\n[[bin]]\nname = "cli"\npath = "src/main.rs"\n',
    options: [sel('indent', 'Output', [['2', 'Pretty-printed'], ['0', 'Minified']])],
    run: (s, o) => JSON.stringify(parseToml(s), null, +o.indent || 0),
  },
  'ini-properties-to-json': {
    inLabel: 'Input', outLabel: 'Result', ext: 'txt', sample: '; database settings\nhost = localhost\nport = 5432\n\n[server]\ndebug = true\nname = "My App"\n',
    options: [sel('fmt', 'File type', [['ini', 'INI (.ini, .cfg)'], ['props', 'Java .properties']]), sel('dir', 'Direction', [['json', 'To JSON'], ['from', 'From JSON']]), sel('types', 'Numbers and true/false', [['auto', 'Convert them'], ['text', 'Keep everything as text']]), sel('nest', 'Dotted keys like a.b.c', [['no', 'Keep as one key'], ['yes', 'Make them nested']])],
    run: (s, o) => iniOrProps(s, { ...o, dir: o.dir === 'from' ? 'from' : 'json' }),
  },
  'json-to-csharp-class': {
    inLabel: 'JSON sample', outLabel: 'C# classes', ext: 'cs', sample: SAMPLE_JSON, handles: ['json'],
    options: [txt('name', 'Main class name', 'Customer'), sel('style', 'Style', [['class', 'Classes'], ['record', 'Records']]), sel('attr', 'Add [JsonPropertyName]', [['yes', 'Yes'], ['no', 'No']]), sel('nullable', 'Mark optional fields nullable (?)', [['yes', 'Yes'], ['no', 'No']])],
    run: (s, o) => csharp(parse(s), o),
  },
  'json-to-java-class': {
    inLabel: 'JSON sample', outLabel: 'Java classes', ext: 'java', sample: SAMPLE_JSON, handles: ['json'],
    options: [txt('name', 'Main class name', 'Customer'), sel('style', 'Style', [['pojo', 'Plain class with getters and setters'], ['record', 'Record (Java 16+)'], ['lombok', 'Lombok @Data']]), sel('json', 'Add @JsonProperty (Jackson)', [['yes', 'Yes'], ['no', 'No']]), txt('pkg', 'Package (optional)', '', 'com.example.model')],
    run: (s, o) => java(parse(s), o),
  },
  'recipe-scaler': {
    inLabel: 'Ingredients, one per line', outLabel: 'Scaled ingredients', sample: '2 cups flour\n1 1/2 tsp baking powder\n½ cup sugar\n250 g butter\n1-2 tbsp milk\nSalt to taste',
    options: [num('from', 'Recipe makes (servings)', 4), num('to', 'You want (servings)', 6), sel('style', 'Show amounts as', [['fractions', 'Fractions (1½, ¾)'], ['decimals', 'Decimals (1.5, 0.75)']])],
    run: scaleRecipe,
  },
  'json-duplicate-key-finder': {
    inLabel: 'JSON', outLabel: 'Duplicate keys', ext: 'txt', sample: '{\n  "name": "Ada",\n  "role": "admin",\n  "settings": {\n    "theme": "dark",\n    "theme": "light"\n  },\n  "name": "Grace"\n}', handles: ['json'],
    options: [],
    run: (s) => {
      const d = findDupKeys(s)
      if (!d.length) return 'No duplicate keys found.'
      return `${d.length} duplicate ${d.length === 1 ? 'key' : 'keys'} found\n\n${d.map((x) => `Line ${x.line}: "${x.k}" in ${x.path} (first used on line ${x.first})`).join('\n')}\n\nJSON.parse and most tools silently keep only the last value of a repeated key.`
    },
  },
  'csv-to-yaml': {
    inLabel: 'CSV with a header row', outLabel: 'YAML', ext: 'yaml', sample: 'name,age,active,city\nAda,36,true,London\nLinus,54,false,"Portland, OR"',
    options: [sel('delim', 'Separator', [['auto', 'Detect it'], [',', 'Comma'], [';', 'Semicolon'], ['tab', 'Tab'], ['|', 'Pipe']]), sel('types', 'Values', [['auto', 'Numbers and true/false as such'], ['text', 'Everything as text']])],
    run: csvToYaml,
  },
  'url-cleaner': {
    inLabel: 'URLs, one per line', outLabel: 'Cleaned URLs', sample: 'http://www.Example.com/blog/post/?utm_source=x&utm_medium=email&id=7&fbclid=abc#top\nhttps://example.com/blog/post?id=7\nexample.com/shop/?ref=nav&b=2&a=1',
    options: [sel('track', 'Remove tracking (utm_, fbclid, gclid…)', [['yes', 'Yes'], ['no', 'No']]), sel('ref', 'Also remove ?ref=', [['no', 'No'], ['yes', 'Yes']]), sel('https', 'Upgrade http to https', [['yes', 'Yes'], ['no', 'No']]), sel('www', 'Remove www.', [['yes', 'Yes'], ['no', 'No']]), sel('hash', 'Remove #fragment', [['yes', 'Yes'], ['no', 'No']]), sel('slash', 'Remove trailing slash', [['yes', 'Yes'], ['no', 'No']]), sel('sort', 'Sort query parameters', [['no', 'No'], ['yes', 'Yes']]), sel('dedupe', 'Remove duplicates', [['yes', 'Yes'], ['no', 'No']])],
    run: cleanUrls,
  },
}

export { infer, pascal, camel, mergeObjs }
