// Batch 5: extra text-in / text-out tools. Merged into `more` by transforms2.js.
const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const parse = (s) => { try { return JSON.parse(s) } catch (e) { throw new Error(`That is not valid JSON. ${e.message}`) } }

// ---------- naming helpers ----------
const words = (k) => String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean)
const pascal = (k) => { let n = words(k).map((w) => (w.toLowerCase() === 'id' ? 'ID' : w.toLowerCase() === 'url' ? 'URL' : w[0].toUpperCase() + w.slice(1))).join(''); if (!n) n = 'Field'; return /^\d/.test(n) ? 'N' + n : n }
const snake = (k) => { let n = words(k).map((w) => w.toLowerCase()).join('_'); if (!n) n = 'field'; if (/^\d/.test(n)) n = 'n_' + n; return n }
const singular = (k) => String(k).replace(/ies$/i, 'y').replace(/(s|x|ch|sh)es$/i, '$1').replace(/s$/i, '') || String(k)

// Merge every object in an array into one sample so optional keys are not lost.
function mergeSamples(arr) {
  const objs = arr.filter(isObj)
  if (objs.length === arr.length && objs.length) { const m = {}; objs.forEach((o) => Object.entries(o).forEach(([k, v]) => { if (m[k] === undefined || m[k] === null) m[k] = v })); return m }
  return arr.find((x) => x !== null && x !== undefined)
}
const numKind = (arr) => (arr.every((x) => typeof x === 'number' && Number.isInteger(x)) ? 'int' : 'float')

// ---------- JSON to Go ----------
function toGo(root, rootName, omit) {
  const defs = [], used = new Set()
  const uniq = (n) => { let x = n, i = 2; while (used.has(x)) x = n + i++; used.add(x); return x }
  const typeOf = (v, name, ctx) => {
    if (v === null || v === undefined) return 'interface{}'
    if (typeof v === 'string') return 'string'
    if (typeof v === 'boolean') return 'bool'
    if (typeof v === 'number') return Number.isInteger(v) && !ctx?.float ? 'int' : 'float64'
    if (Array.isArray(v)) {
      if (!v.length) return '[]interface{}'
      const nums = v.every((x) => typeof x === 'number'), s = nums ? v[0] : mergeSamples(v)
      return '[]' + typeOf(s, singular(name), { float: nums && numKind(v) === 'float' })
    }
    const n = uniq(pascal(name)), fields = Object.entries(v).map(([k, x]) => {
      const f = pascal(k)
      return `\t${f} ${typeOf(x, k)} \`json:"${k}${omit ? ',omitempty' : ''}"\``
    })
    defs.push(`type ${n} struct {\n${fields.join('\n')}\n}`)
    return n
  }
  if (Array.isArray(root)) { const t = typeOf(root, rootName); return defs.join('\n\n') + (defs.length ? `\n\ntype ${rootName}List = ${t}` : `type ${rootName}List = ${t}`) }
  if (!isObj(root)) throw new Error('Give a JSON object or array.')
  typeOf(root, rootName)
  const last = defs.pop(); return [last, ...defs.reverse()].join('\n\n')
}

// ---------- JSON to Python dataclass ----------
function toPy(root, rootName) {
  const defs = [], used = new Set()
  const uniq = (n) => { let x = n, i = 2; while (used.has(x)) x = n + i++; used.add(x); return x }
  const typeOf = (v, name, ctx) => {
    if (v === null || v === undefined) return 'Any'
    if (typeof v === 'string') return 'str'
    if (typeof v === 'boolean') return 'bool'
    if (typeof v === 'number') return Number.isInteger(v) && !ctx?.float ? 'int' : 'float'
    if (Array.isArray(v)) {
      if (!v.length) return 'List[Any]'
      const nums = v.every((x) => typeof x === 'number'), s = nums ? v[0] : mergeSamples(v)
      return `List[${typeOf(s, singular(name), { float: nums && numKind(v) === 'float' })}]`
    }
    const n = uniq(pascal(name)), fields = Object.entries(v).map(([k, x]) => `    ${snake(k)}: ${x === null ? 'Optional[Any]' : typeOf(x, k)}`)
    defs.push(`@dataclass\nclass ${n}:\n${fields.length ? fields.join('\n') : '    pass'}`)
    return n
  }
  if (Array.isArray(root)) { const t = typeOf(root, rootName); return [...defs, `${rootName}List = ${t}`].join('\n\n') }
  if (!isObj(root)) throw new Error('Give a JSON object or array.')
  typeOf(root, rootName)
  return defs.join('\n\n')
}

export const batch5 = {
  'sql-in-clause-builder': {
    inLabel: 'Values (one per line)', outLabel: 'SQL', ext: 'sql', sample: '101\n102\n103\n103\n250',
    options: [txt('col', 'Column name (optional)', 'user_id', 'user_id'), sel('q', 'Quote values', [['auto', 'Only if not numbers'], ['yes', 'Always'], ['no', 'Never']]), sel('dedupe', 'Remove duplicates', [['yes', 'Yes'], ['no', 'No']]), sel('chunk', 'Split long lists', [['0', 'No'], ['1000', 'Every 1,000 (Oracle limit)']])],
    run: (s, o) => {
      let v = lines(s).map((x) => x.trim()).filter(Boolean)
      if (!v.length) throw new Error('Add at least one value.')
      if (o.dedupe === 'yes') v = [...new Set(v)]
      const quote = o.q === 'yes' || (o.q === 'auto' && !v.every((x) => /^-?\d+(\.\d+)?$/.test(x)))
      const f = (x) => (quote ? `'${x.replace(/'/g, "''")}'` : x), col = o.col.trim()
      const size = +o.chunk || v.length, parts = []
      for (let i = 0; i < v.length; i += size) parts.push(`(${v.slice(i, i + size).map(f).join(', ')})`)
      if (!col) return parts.join(',\n')
      const body = parts.map((p) => `${col} IN ${p}`).join('\n   OR ')
      return parts.length > 1 ? `(${body})` : body
    },
  },

  'html-table-to-csv': {
    inLabel: 'HTML with a <table>', outLabel: 'CSV', ext: 'csv', sample: '<table>\n<tr><th>Name</th><th>City</th></tr>\n<tr><td>Ada</td><td>London, UK</td></tr>\n<tr><td>Raj</td><td>Delhi</td></tr>\n</table>',
    options: [sel('sep', 'Separator', [[',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab']])],
    run: (s, o) => {
      const doc = new DOMParser().parseFromString(s, 'text/html'), tables = [...doc.querySelectorAll('table')]
      if (!tables.length) throw new Error('No <table> found. Paste the table’s HTML, from <table> to </table>.')
      const cell = (x) => { const t = x.textContent.replace(/\s+/g, ' ').trim(); return t.includes(o.sep) || /["\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t }
      return tables.map((t) => [...t.querySelectorAll('tr')].map((r) => [...r.children].filter((c) => /^t[hd]$/i.test(c.tagName)).map(cell).join(o.sep)).join('\n')).join('\n\n')
    },
  },

  'json-to-go-struct': {
    inLabel: 'JSON', outLabel: 'Go structs', ext: 'go', sample: '{"id":7,"user_name":"ada","score":4.5,"active":true,"tags":["a","b"],"address":{"city":"Delhi","zip":"110001"},"orders":[{"id":1,"total":99.5}]}',
    options: [txt('root', 'Name of the main struct', 'Root'), sel('omit', 'Add omitempty', [['no', 'No'], ['yes', 'Yes']])],
    run: (s, o) => toGo(parse(s), pascal(o.root.trim() || 'Root'), o.omit === 'yes'),
  },

  'json-to-python-dataclass': {
    inLabel: 'JSON', outLabel: 'Python dataclasses', ext: 'py', sample: '{"id":7,"user_name":"ada","score":4.5,"active":true,"tags":["a","b"],"address":{"city":"Delhi","zip":"110001"},"orders":[{"id":1,"total":99.5}]}',
    options: [txt('root', 'Name of the main class', 'Root')],
    run: (s, o) => `from dataclasses import dataclass\nfrom typing import Any, List, Optional\n\n\n${toPy(parse(s), pascal(o.root.trim() || 'Root')).replace(/\n\n/g, '\n\n\n')}`,
  },

  'mongodb-objectid-decoder': {
    inLabel: 'ObjectIds (one per line)', outLabel: 'Details', sample: '507f1f77bcf86cd799439011\n65a1b2c3d4e5f60718293a4b',
    run: (s) => {
      const out = []
      for (const l of lines(s).map((x) => x.trim().replace(/^ObjectId\(["']?|["']?\)$/g, '')).filter(Boolean)) {
        if (!/^[0-9a-f]{24}$/i.test(l)) { out.push(`${l}\n  Not a valid ObjectId (it has 24 hex characters).`); continue }
        const ts = parseInt(l.slice(0, 8), 16), d = new Date(ts * 1000)
        out.push([l, `  Created:  ${d.toISOString().replace('T', ' ').replace('.000Z', ' UTC')}`, `  Unix:     ${ts}`, `  Random:   ${l.slice(8, 18)}`, `  Counter:  ${parseInt(l.slice(18), 16)}`].join('\n'))
      }
      if (!out.length) throw new Error('Paste one or more ObjectIds, like 507f1f77bcf86cd799439011.')
      return out.join('\n\n')
    },
  },
}
