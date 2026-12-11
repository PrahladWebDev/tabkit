// Batch 9: model generators, cookie parsing and validators. Merged into `more` by transforms2.js.
import { infer, pascal, camel } from './batch8-transforms.js'

const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const parse = (s) => { try { return JSON.parse(s) } catch (e) { throw new Error(`That is not valid JSON. ${e.message}`) } }
const snake = (k) => String(k).replace(/([a-z0-9])([A-Z])/g, '$1_$2').split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w.toLowerCase()).join('_') || 'field'
const safeName = (n, words) => (words.has(n) ? n + 'Value' : n)

// ---------- Dart ----------
const DART_KW = new Set(['abstract', 'as', 'assert', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'do', 'else', 'enum', 'extends', 'false', 'final', 'finally', 'for', 'if', 'in', 'is', 'new', 'null', 'on', 'part', 'required', 'return', 'static', 'super', 'switch', 'this', 'throw', 'true', 'try', 'var', 'void', 'while', 'with', 'yield'])
const sq = (k) => `'${String(k).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\$/g, '\\$')}'`
function dart(root, o) {
  const classes = infer(o.name.trim() || 'Root', root), js = o.style === 'json'
  const T = (t, opt) => {
    let s = { string: 'String', int: 'int', long: 'int', double: 'double', bool: 'bool', date: 'DateTime', any: 'dynamic' }[t.k]
    if (t.k === 'list') s = `List<${T(t.of, false)}>`
    if (t.k === 'class') s = t.name
    return opt && t.k !== 'any' ? s + '?' : s
  }
  const from = (t, e, opt) => {
    if (t.k === 'any') return e
    if (t.k === 'double') return opt ? `(${e} as num?)?.toDouble()` : `(${e} as num).toDouble()`
    if (t.k === 'date') return opt ? `${e} == null ? null : DateTime.parse(${e} as String)` : `DateTime.parse(${e} as String)`
    if (t.k === 'class') return opt ? `${e} == null ? null : ${t.name}.fromJson(${e} as Map<String, dynamic>)` : `${t.name}.fromJson(${e} as Map<String, dynamic>)`
    if (t.k === 'list') { const inner = from(t.of, 'e', false); return opt ? `(${e} as List<dynamic>?)?.map((e) => ${inner}).toList()` : `(${e} as List<dynamic>).map((e) => ${inner}).toList()` }
    return `${e} as ${T(t, opt)}`
  }
  const to = (t, e, opt) => {
    const q = opt ? '?' : ''
    if (t.k === 'class') return `${e}${q}.toJson()`
    if (t.k === 'date') return `${e}${q}.toIso8601String()`
    if (t.k === 'list' && (t.of.k === 'class' || t.of.k === 'date')) return `${e}${q}.map((e) => ${to(t.of, 'e', false)}).toList()`
    return e
  }
  const body = classes.map((c) => {
    const f = c.fields.map((x) => ({ ...x, fn: safeName(camel(x.key), DART_KW), ty: T(x.type, x.optional) }))
    const ctor = `  ${c.name}({${f.map((x) => `${x.optional || x.type.k === 'any' ? '' : 'required '}this.${x.fn}`).join(', ')}});`
    const fields = f.map((x) => `${js && x.fn !== x.key ? `  @JsonKey(name: ${sq(x.key)})\n` : ''}  final ${x.ty} ${x.fn};`).join('\n')
    if (js) return `@JsonSerializable(explicitToJson: true)\nclass ${c.name} {\n${fields}\n\n${ctor}\n\n  factory ${c.name}.fromJson(Map<String, dynamic> json) => _$${c.name}FromJson(json);\n\n  Map<String, dynamic> toJson() => _$${c.name}ToJson(this);\n}`
    return `class ${c.name} {\n${fields}\n\n${ctor}\n\n  factory ${c.name}.fromJson(Map<String, dynamic> json) => ${c.name}(\n${f.map((x) => `        ${x.fn}: ${from(x.type, `json[${sq(x.key)}]`, x.optional)},`).join('\n')}\n      );\n\n  Map<String, dynamic> toJson() => {\n${f.map((x) => `        ${sq(x.key)}: ${to(x.type, x.fn, x.optional)},`).join('\n')}\n      };\n}`
  })
  const head = js ? `import 'package:json_annotation/json_annotation.dart';\n\npart '${snake(o.name.trim() || 'root')}.g.dart';\n\n` : ''
  return head + body.join('\n\n') + (js ? `\n\n// Then run: dart run build_runner build` : '')
}

// ---------- Kotlin ----------
const KT_KW = new Set(['as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in', 'interface', 'is', 'null', 'object', 'package', 'return', 'super', 'this', 'throw', 'true', 'try', 'typealias', 'typeof', 'val', 'var', 'when', 'while'])
function kotlin(root, o) {
  const classes = infer(o.name.trim() || 'Root', root), lib = o.lib
  const T = (t, opt) => {
    let s = { string: 'String', int: 'Int', long: 'Long', double: 'Double', bool: 'Boolean', date: 'String', any: 'Any' }[t.k]
    if (t.k === 'list') s = `List<${T(t.of, false)}>`
    if (t.k === 'class') s = t.name
    return opt || t.k === 'any' ? s + '?' : s
  }
  const imp = { kotlinx: ['kotlinx.serialization.SerialName', 'kotlinx.serialization.Serializable'], moshi: ['com.squareup.moshi.Json', 'com.squareup.moshi.JsonClass'], gson: ['com.google.gson.annotations.SerializedName'], none: [] }[lib]
  const body = classes.map((c) => {
    const f = c.fields.map((x) => ({ ...x, fn: safeName(camel(x.key), KT_KW), ty: T(x.type, x.optional) }))
    const ann = (x) => (x.fn === x.key || lib === 'none' ? '' : lib === 'kotlinx' ? `@SerialName(${JSON.stringify(x.key)}) ` : lib === 'moshi' ? `@Json(name = ${JSON.stringify(x.key)}) ` : `@SerializedName(${JSON.stringify(x.key)}) `)
    const pre = lib === 'kotlinx' ? '@Serializable\n' : lib === 'moshi' ? '@JsonClass(generateAdapter = true)\n' : ''
    return `${pre}data class ${c.name}(\n${f.map((x) => `    ${ann(x)}val ${x.fn}: ${x.ty}${x.ty.endsWith('?') ? ' = null' : ''}`).join(',\n')}\n)`
  })
  return `${imp.length ? imp.map((i) => `import ${i}`).join('\n') + '\n\n' : ''}${body.join('\n\n')}`
}

// ---------- Swift ----------
const SW_KW = new Set(['class', 'struct', 'enum', 'protocol', 'extension', 'func', 'var', 'let', 'if', 'else', 'for', 'while', 'switch', 'case', 'default', 'return', 'break', 'continue', 'in', 'is', 'as', 'self', 'super', 'init', 'deinit', 'import', 'static', 'public', 'private', 'internal', 'true', 'false', 'nil', 'try', 'throw', 'throws', 'where', 'guard', 'defer', 'do', 'repeat', 'subscript', 'typealias', 'operator', 'inout', 'Type'])
function swift(root, o) {
  const classes = infer(o.name.trim() || 'Root', root), kw = o.mut === 'var' ? 'var' : 'let'
  let hasDate = false
  const T = (t, opt) => {
    let s = { string: 'String', int: 'Int', long: 'Int64', double: 'Double', bool: 'Bool', date: 'Date', any: 'String' }[t.k]
    if (t.k === 'date') hasDate = true
    if (t.k === 'list') s = `[${T(t.of, false)}]`
    if (t.k === 'class') s = t.name
    return opt || t.k === 'any' ? s + '?' : s
  }
  const body = classes.map((c) => {
    const f = c.fields.map((x) => ({ ...x, fn: SW_KW.has(camel(x.key)) ? `\`${camel(x.key)}\`` : camel(x.key), raw: camel(x.key), ty: T(x.type, x.optional) }))
    const keys = f.some((x) => x.raw !== x.key) ? `\n\n    enum CodingKeys: String, CodingKey {\n${f.map((x) => (x.raw === x.key ? `        case ${x.fn}` : `        case ${x.fn} = ${JSON.stringify(x.key)}`)).join('\n')}\n    }` : ''
    return `struct ${c.name}: Codable {\n${f.map((x) => `    ${kw} ${x.fn}: ${x.ty}${x.type.k === 'any' ? ' // null in the sample, so the real type is unknown' : ''}`).join('\n')}${keys}\n}`
  })
  return `import Foundation\n\n${body.join('\n\n')}${hasDate ? '\n\n// Dates: set decoder.dateDecodingStrategy = .iso8601 on your JSONDecoder.' : ''}`
}

// ---------- Rust ----------
const RS_KW = new Set(['as', 'break', 'const', 'continue', 'crate', 'else', 'enum', 'extern', 'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe', 'use', 'where', 'while', 'async', 'await', 'dyn'])
function rust(root, o) {
  const classes = infer(o.name.trim() || 'Root', root), pub = o.pub === 'yes' ? 'pub ' : ''
  const T = (t, opt) => {
    let s = { string: 'String', int: 'i32', long: 'i64', double: 'f64', bool: 'bool', date: 'String', any: 'serde_json::Value' }[t.k]
    if (t.k === 'list') s = `Vec<${T(t.of, false)}>`
    if (t.k === 'class') s = t.name
    return opt ? `Option<${s}>` : s
  }
  const body = classes.map((c) => {
    const f = c.fields.map((x) => { const sn = snake(x.key), kw = RS_KW.has(sn); return { ...x, fn: kw ? `r#${sn}` : sn, rename: !kw && sn !== x.key, ty: T(x.type, x.optional) } })
    return `#[derive(Debug, Clone, Serialize, Deserialize)]\n${pub}struct ${c.name} {\n${f.map((x) => `${x.rename ? `    #[serde(rename = ${JSON.stringify(x.key)})]\n` : ''}    ${pub}${x.fn}: ${x.ty},`).join('\n')}\n}`
  })
  return `use serde::{Deserialize, Serialize};\n\n${body.join('\n\n')}`
}

// ---------- JSON to TOML ----------
const tkey = (k) => (/^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k))
function tomlInline(v) {
  if (v === null) return '""'
  if (typeof v === 'string') return JSON.stringify(v)
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (Array.isArray(v)) return `[${v.map(tomlInline).join(', ')}]`
  return `{ ${Object.entries(v).filter(([, x]) => x !== null).map(([k, x]) => `${tkey(k)} = ${tomlInline(x)}`).join(', ')} }`
}
function jsonToToml(root) {
  if (!isObj(root)) throw new Error('TOML needs a JSON object at the top, like {"name": "app"}.')
  const skipped = []
  const isTables = (v) => Array.isArray(v) && v.length > 0 && v.every(isObj)
  const write = (obj, path) => {
    const plain = [], rest = []
    for (const [k, v] of Object.entries(obj)) {
      if (v === null) { skipped.push([...path, k].join('.')); continue }
      const p = [...path, k], head = p.map(tkey).join('.')
      if (isObj(v)) {
        const sub = write(v, p), hasPlain = Object.values(v).some((x) => x !== null && !isObj(x) && !isTables(x))
        if (hasPlain || !sub.length) rest.push('', `[${head}]`)
        rest.push(...sub)
      } else if (isTables(v)) v.forEach((item) => { rest.push('', `[[${head}]]`, ...write(item, p)) })
      else plain.push(`${tkey(k)} = ${tomlInline(v)}`)
    }
    return [...plain, ...rest]
  }
  const text = write(root, []).join('\n').replace(/^\n+/, '')
  return text + (skipped.length ? `\n\n# TOML has no null, so these were left out: ${skipped.join(', ')}` : '')
}

// ---------- cookies ----------
const decode = (v) => { try { return decodeURIComponent(v) } catch { return v } }
function cookies(s, o) {
  const raw = lines(s).map((l) => l.trim()).filter(Boolean)
  if (!raw.length) throw new Error('Paste a Cookie or Set-Cookie header.')
  const isSet = o.kind === 'set' || (o.kind === 'auto' && raw.some((l) => /^set-cookie\s*:/i.test(l) || /;\s*(path|domain|expires|max-age|samesite|secure|httponly)\b/i.test(l)))
  if (!isSet) {
    const pairs = []
    raw.forEach((l) => l.replace(/^cookie\s*:\s*/i, '').split(/;\s*/).forEach((p) => { const i = p.indexOf('='); if (i > 0) pairs.push([p.slice(0, i).trim(), p.slice(i + 1).trim()]) }))
    if (!pairs.length) throw new Error('No name=value pairs found.')
    if (o.out === 'json') return JSON.stringify(Object.fromEntries(pairs.map(([k, v]) => [k, decode(v)])), null, 2)
    return `${pairs.length} cookies sent\n\n${pairs.map(([k, v]) => `${k} = ${decode(v)}`).join('\n')}`
  }
  const parsed = raw.map((l) => {
    const parts = l.replace(/^set-cookie\s*:\s*/i, '').split(/;\s*/)
    const i = parts[0].indexOf('=')
    if (i < 1) throw new Error(`“${parts[0]}” should look like name=value.`)
    const c = { name: parts[0].slice(0, i).trim(), value: decode(parts[0].slice(i + 1).trim()), attrs: {}, flags: [] }
    parts.slice(1).forEach((a) => { const j = a.indexOf('='); if (j < 0) c.flags.push(a.toLowerCase()); else c.attrs[a.slice(0, j).trim().toLowerCase()] = a.slice(j + 1).trim() })
    return c
  })
  if (o.out === 'json') return JSON.stringify(parsed.map((c) => ({ name: c.name, value: c.value, ...c.attrs, ...Object.fromEntries(c.flags.map((f) => [f, true])) })), null, 2)
  return parsed.map((c) => {
    const L = [`${c.name} = ${c.value}`]
    const add = (k, v) => L.push(`  ${k}: ${v}`)
    if (c.attrs.domain) add('Domain', c.attrs.domain)
    add('Path', c.attrs.path || '(not set, defaults to the current path)')
    if (c.attrs['max-age'] !== undefined) { const m = +c.attrs['max-age']; add('Max-Age', Number.isFinite(m) ? (m <= 0 ? `${m} (deletes the cookie)` : `${m} seconds (${+(m / 86400).toFixed(2)} ${m === 86400 ? 'day' : 'days'})`) : c.attrs['max-age']) }
    if (c.attrs.expires) { const d = new Date(c.attrs.expires); add('Expires', Number.isNaN(d.getTime()) ? `${c.attrs.expires} (not a valid date)` : `${d.toUTCString()}${d.getTime() < Date.now() ? ' (already in the past)' : ''}`) }
    if (c.attrs['max-age'] === undefined && !c.attrs.expires) add('Lifetime', 'Session cookie (gone when the browser closes)')
    add('Secure', c.flags.includes('secure') ? 'yes' : 'no')
    add('HttpOnly', c.flags.includes('httponly') ? 'yes' : 'no')
    add('SameSite', c.attrs.samesite || '(not set, browsers treat it as Lax)')
    if (c.flags.includes('partitioned')) add('Partitioned', 'yes')
    const w = []
    const ss = (c.attrs.samesite || '').toLowerCase()
    if (ss === 'none' && !c.flags.includes('secure')) w.push('SameSite=None needs Secure, or browsers reject this cookie.')
    if (!c.flags.includes('httponly') && /sess|token|auth|jwt|sid/i.test(c.name)) w.push('This looks like a login cookie but is not HttpOnly, so scripts on the page can read it.')
    if (!c.flags.includes('secure') && /sess|token|auth|jwt|sid/i.test(c.name)) w.push('This looks like a login cookie but is not Secure, so it can travel over plain HTTP.')
    if (c.name.startsWith('__Host-') && (c.attrs.domain || c.attrs.path !== '/' || !c.flags.includes('secure'))) w.push('__Host- cookies must be Secure, have Path=/ and no Domain.')
    if (c.name.startsWith('__Secure-') && !c.flags.includes('secure')) w.push('__Secure- cookies must be Secure.')
    if (w.length) L.push('  ⚠ ' + w.join('\n  ⚠ '))
    return L.join('\n')
  }).join('\n\n')
}

// ---------- Markdown table ----------
const splitRow = (l) => { const t = l.trim().replace(/^\|/, '').replace(/\|$/, ''); const out = []; let cur = ''; for (let i = 0; i < t.length; i++) { if (t[i] === '\\' && t[i + 1] === '|') { cur += '|'; i++ } else if (t[i] === '|') { out.push(cur.trim()); cur = '' } else cur += t[i] } out.push(cur.trim()); return out }
function mdTable(s, o) {
  const rows = lines(s).filter((l) => l.trim().startsWith('|') || /\|/.test(l)).map((l) => l.trim())
  const sepAt = rows.findIndex((l) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(l))
  if (sepAt < 1) throw new Error('No table found. A Markdown table has a header row, then a row like | --- | --- |.')
  const head = splitRow(rows[sepAt - 1]), data = []
  for (let i = sepAt + 1; i < rows.length; i++) data.push(splitRow(rows[i]))
  const conv = (v) => (o.types === 'auto' ? (/^-?\d+(\.\d+)?$/.test(v) ? Number(v) : /^(true|false)$/i.test(v) ? v.toLowerCase() === 'true' : v === '' ? null : v) : v)
  if (o.out === 'json') return JSON.stringify(data.map((r) => Object.fromEntries(head.map((h, i) => [h, conv(r[i] ?? '')]))), null, 2)
  const sep = o.out === 'tsv' ? '\t' : ','
  const cell = (v) => (o.out === 'csv' && /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  return [head, ...data].map((r) => head.map((_, i) => cell(r[i] ?? '')).join(sep)).join('\n')
}

// ---------- Indian IDs ----------
const STATES = { '01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', 10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland', 14: 'Manipur', 15: 'Mizoram', 16: 'Tripura', 17: 'Meghalaya', 18: 'Assam', 19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh', 23: 'Madhya Pradesh', 24: 'Gujarat', 25: 'Daman and Diu', 26: 'Dadra and Nagar Haveli and Daman and Diu', 27: 'Maharashtra', 28: 'Andhra Pradesh (old code)', 29: 'Karnataka', 30: 'Goa', 31: 'Lakshadweep', 32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry', 35: 'Andaman and Nicobar Islands', 36: 'Telangana', 37: 'Andhra Pradesh', 38: 'Ladakh', 97: 'Other territory', 99: 'Centre jurisdiction' }
const PAN_TYPE = { P: 'Individual', C: 'Company', H: 'Hindu Undivided Family', F: 'Firm or LLP', A: 'Association of Persons', T: 'Trust', B: 'Body of Individuals', L: 'Local authority', J: 'Artificial juridical person', G: 'Government' }
const VD = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6], [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1], [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4], [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]]
const VP = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2], [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1], [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]]
const verhoeff = (num) => { let c = 0; [...num].reverse().forEach((d, i) => { c = VD[c][VP[i % 8][+d]] }); return c === 0 }
const B36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
function gstCheck(g14) {
  let sum = 0
  for (let i = 0; i < 14; i++) { const v = B36.indexOf(g14[i]), p = v * (i % 2 === 0 ? 1 : 2); sum += Math.floor(p / 36) + (p % 36) }
  return B36[(36 - (sum % 36)) % 36]
}
function checkId(kind, v) {
  if (kind === 'gstin') {
    if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v)) return '✗ Not in GSTIN format: 2 digits, 5 letters, 4 digits, 1 letter, 1 character, Z, 1 character.'
    if (!STATES[v.slice(0, 2)]) return `✗ ${v.slice(0, 2)} is not a state code.`
    if (gstCheck(v.slice(0, 14)) !== v[14]) return `✗ The last character should be ${gstCheck(v.slice(0, 14))}, so this number has a typo.`
    return `✓ Valid format and check digit. State: ${STATES[v.slice(0, 2)]}. PAN inside: ${v.slice(2, 12)} (${PAN_TYPE[v[5]] || 'unknown holder type'}).`
  }
  if (kind === 'pan') {
    if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(v)) return '✗ A PAN is 5 letters, 4 digits, then 1 letter.'
    if (!PAN_TYPE[v[3]]) return `✗ The 4th letter (${v[3]}) is not a valid holder type.`
    return `✓ Valid format. Holder type: ${PAN_TYPE[v[3]]}.`
  }
  if (kind === 'ifsc') {
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v)) return '✗ An IFSC is 4 letters, a zero, then 6 letters or digits.'
    return `✓ Valid format. Bank code: ${v.slice(0, 4)}, branch code: ${v.slice(5)}.`
  }
  if (kind === 'aadhaar') {
    if (!/^\d{12}$/.test(v)) return '✗ An Aadhaar number has 12 digits.'
    if (!/^[2-9]/.test(v)) return '✗ An Aadhaar number cannot start with 0 or 1.'
    return verhoeff(v) ? '✓ Valid format and check digit.' : '✗ The check digit does not match, so there is a typo.'
  }
  if (!/^\d{6}$/.test(v)) return '✗ A PIN code has 6 digits.'
  if (v[0] === '0') return '✗ A PIN code cannot start with 0.'
  const zone = { 1: 'Delhi, Haryana, Punjab, Himachal Pradesh, J&K', 2: 'Uttar Pradesh, Uttarakhand', 3: 'Rajasthan, Gujarat', 4: 'Maharashtra, Goa, Madhya Pradesh, Chhattisgarh', 5: 'Andhra Pradesh, Telangana, Karnataka', 6: 'Kerala, Tamil Nadu', 7: 'West Bengal, Odisha, North East', 8: 'Bihar, Jharkhand', 9: 'Army Postal Service' }[v[0]]
  return `✓ Valid format. First digit ${v[0]} is the postal region: ${zone}.`
}
function indianIds(s, o) {
  const items = lines(s).map((l) => l.trim()).filter(Boolean)
  if (!items.length) throw new Error('Add at least one number, one per line.')
  const res = items.map((l) => { const v = o.kind === 'aadhaar' ? l.replace(/[\s-]/g, '') : l.replace(/\s/g, '').toUpperCase(); return `${l}\n  ${checkId(o.kind, v)}` })
  return res.join('\n\n') + '\n\nThis checks the format and check digit only. It cannot tell you whether the number is actually issued to someone.'
}

const SAMPLE_JSON = '{"id":42,"first_name":"Ada","email":"ada@example.com","active":true,"balance":1234.5,"joined":"2025-03-01T10:00:00Z","tags":["math","code"],"address":{"city":"London","zip":"N1"},"orders":[{"id":1,"total":99.5,"note":null},{"id":2,"total":10}]}'

export const batch9 = {
  'json-to-dart-class': {
    inLabel: 'JSON sample', outLabel: 'Dart classes', ext: 'dart', sample: SAMPLE_JSON, handles: ['json'],
    options: [txt('name', 'Main class name', 'Customer'), sel('style', 'Style', [['plain', 'Plain, with fromJson and toJson written out'], ['json', 'json_serializable (generated code)']])],
    run: (s, o) => dart(parse(s), o),
  },
  'json-to-kotlin-data-class': {
    inLabel: 'JSON sample', outLabel: 'Kotlin data classes', ext: 'kt', sample: SAMPLE_JSON, handles: ['json'],
    options: [txt('name', 'Main class name', 'Customer'), sel('lib', 'JSON library', [['kotlinx', 'kotlinx.serialization'], ['moshi', 'Moshi'], ['gson', 'Gson'], ['none', 'None']])],
    run: (s, o) => kotlin(parse(s), o),
  },
  'json-to-swift-struct': {
    inLabel: 'JSON sample', outLabel: 'Swift structs', ext: 'swift', sample: SAMPLE_JSON, handles: ['json'],
    options: [txt('name', 'Main struct name', 'Customer'), sel('mut', 'Properties', [['let', 'let (read only)'], ['var', 'var (changeable)']])],
    run: (s, o) => swift(parse(s), o),
  },
  'json-to-rust-struct': {
    inLabel: 'JSON sample', outLabel: 'Rust structs', ext: 'rs', sample: SAMPLE_JSON, handles: ['json'],
    options: [txt('name', 'Main struct name', 'Customer'), sel('pub', 'Make fields public', [['yes', 'Yes (pub)'], ['no', 'No']])],
    run: (s, o) => rust(parse(s), o),
  },
  'json-to-toml': {
    inLabel: 'JSON', outLabel: 'TOML', ext: 'toml', sample: '{"name":"my-app","version":"1.0.0","debug":false,"ports":[8080,8081],"database":{"host":"localhost","port":5432},"servers":[{"name":"a","ip":"10.0.0.1"},{"name":"b","ip":"10.0.0.2"}]}', handles: ['json'],
    options: [],
    run: (s) => jsonToToml(parse(s)),
  },
  'cookie-parser': {
    inLabel: 'Cookie or Set-Cookie header', outLabel: 'Parsed cookies', ext: 'txt', sample: 'Set-Cookie: session_id=abc123; Path=/; Max-Age=86400; SameSite=None\nSet-Cookie: theme=dark%20mode; Domain=example.com; Expires=Wed, 01 Jan 2031 00:00:00 GMT; Secure; HttpOnly; SameSite=Lax',
    options: [sel('kind', 'Header type', [['auto', 'Detect it'], ['set', 'Set-Cookie (from a server)'], ['cookie', 'Cookie (sent by a browser)']]), sel('out', 'Show as', [['text', 'Readable list'], ['json', 'JSON']])],
    run: cookies,
  },
  'markdown-table-to-json': {
    inLabel: 'Markdown table', outLabel: 'Result', ext: 'json', sample: '| Name | Age | Active |\n| --- | ---: | :---: |\n| Ada | 36 | true |\n| Linus | 54 | false |',
    options: [sel('out', 'Convert to', [['json', 'JSON'], ['csv', 'CSV'], ['tsv', 'TSV']]), sel('types', 'Numbers and true/false (JSON)', [['auto', 'Convert them'], ['text', 'Keep as text']])],
    run: mdTable,
  },
  'indian-id-validator': {
    inLabel: 'Numbers, one per line', outLabel: 'Result', ext: 'txt', sample: '27AAPFU0939F1ZV\n06AABCU9603R1ZX',
    options: [sel('kind', 'Type', [['gstin', 'GSTIN'], ['pan', 'PAN'], ['ifsc', 'IFSC code'], ['aadhaar', 'Aadhaar number'], ['pin', 'PIN code']])],
    run: indianIds,
  },
}
