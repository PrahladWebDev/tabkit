// Batch 3: extra text-in / text-out tools. Merged into `more` by transforms2.js.
import Papa from 'papaparse'

const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const parseJson = (s) => { try { return JSON.parse(s) } catch (e) { throw new Error('This is not valid JSON. ' + e.message) } }
const words = (k) => k.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w.toLowerCase())
const KEYCASE = {
  camel: (w) => w.map((x, i) => (i ? x[0].toUpperCase() + x.slice(1) : x)).join(''),
  pascal: (w) => w.map((x) => x[0].toUpperCase() + x.slice(1)).join(''),
  snake: (w) => w.join('_'),
  kebab: (w) => w.join('-'),
  constant: (w) => w.join('_').toUpperCase(),
}
const convKeys = (x, f, deep, top = true) => {
  if (Array.isArray(x)) return x.map((i) => (deep || top ? convKeys(i, f, deep, false) : i))
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [f(words(k)) || k, deep ? convKeys(v, f, deep, false) : v]))
  return x
}
const ABBR = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No|Inc|Ltd|Co)\./g

export const batch3 = {
  'markdown-table-formatter': {
    inLabel: 'Markdown with tables', outLabel: 'Tidy Markdown', ext: 'md',
    sample: '| Name | Qty | Price |\n|---|:-:|--:|\n| Pen | 12 | 1.50 |\n| Notebook | 3 | 120.00 |\n\nSome text between tables.',
    options: [sel('style', 'Style', [['pretty', 'Aligned columns'], ['compact', 'Compact (no padding)']])],
    run: (s, o) => {
      const split = (l) => { let t = l.trim(); if (t.startsWith('|')) t = t.slice(1); if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1); return t.split(/(?<!\\)\|/).map((c) => c.trim()) }
      const fmt = (grp) => {
        const rows = grp.map(split), isSep = (r) => r.length > 0 && r.every((c) => /^:?-+:?$/.test(c))
        const si = rows.findIndex(isSep)
        if (si !== 1) return grp // not a table with a header + separator
        const cols = Math.max(...rows.map((r) => r.length)), al = Array.from({ length: cols }, (_, i) => { const c = rows[1][i] || '---'; return c.startsWith(':') && c.endsWith(':') ? 'c' : c.endsWith(':') ? 'r' : c.startsWith(':') ? 'l' : 'n' })
        const body = rows.filter((_, i) => i !== 1).map((r) => Array.from({ length: cols }, (_, i) => r[i] || ''))
        const w = Array.from({ length: cols }, (_, i) => Math.max(3, ...body.map((r) => [...r[i]].length)))
        const compact = o.style === 'compact'
        const cell = (t, i) => { if (compact) return t; const gap = w[i] - [...t].length; return al[i] === 'r' ? ' '.repeat(gap) + t : al[i] === 'c' ? ' '.repeat(Math.floor(gap / 2)) + t + ' '.repeat(Math.ceil(gap / 2)) : t + ' '.repeat(gap) }
        const sep = (i) => { const n = compact ? 3 : w[i]; return al[i] === 'c' ? ':' + '-'.repeat(n - 2) + ':' : al[i] === 'r' ? '-'.repeat(n - 1) + ':' : al[i] === 'l' ? ':' + '-'.repeat(n - 1) : '-'.repeat(n) }
        const line = (r) => '| ' + r.map(cell).join(' | ') + ' |'
        return [line(body[0]), '| ' + body[0].map((_, i) => sep(i)).join(' | ') + ' |', ...body.slice(1).map(line)]
      }
      const out = []; let grp = []
      const flush = () => { if (grp.length) out.push(...fmt(grp)); grp = [] }
      for (const l of lines(s)) { if (l.includes('|')) grp.push(l); else { flush(); out.push(l) } }
      flush()
      return out.join('\n')
    },
  },

  'json-to-sql-insert': {
    inLabel: 'JSON array of objects', outLabel: 'SQL', ext: 'sql', handles: ['json'], sample: '[{"id":1,"name":"Ada","active":true,"note":null},{"id":2,"name":"O\'Neil","active":false,"note":"hi"}]',
    options: [txt('table', 'Table name', 'users'), sel('db', 'Database', [['std', 'Standard / PostgreSQL / SQLite'], ['mysql', 'MySQL / MariaDB']]), sel('multi', 'Statements', [['one', 'One INSERT per row'], ['many', 'One INSERT for all rows']])],
    run: (s, o) => {
      const j = parseJson(s), arr = Array.isArray(j) ? j : [j]
      if (!arr.length || arr.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) throw new Error('Use a JSON array of objects, like [{"id": 1}].')
      if (!/^[A-Za-z_][\w.]*$/.test(o.table)) throw new Error('Use a simple table name like users or public.users.')
      const q = o.db === 'mysql' ? '`' : '"', id = (x) => q + x.split(q).join(q + q) + q
      const tbl = o.table.split('.').map(id).join('.')
      const cols = []; arr.forEach((r) => Object.keys(r).forEach((k) => { if (!cols.includes(k)) cols.push(k) }))
      if (!cols.length) throw new Error('The objects have no fields.')
      const str = (x) => "'" + (o.db === 'mysql' ? x.replace(/\\/g, '\\\\') : x).replace(/'/g, "''") + "'"
      const val = (x) => (x === undefined || x === null ? 'NULL' : typeof x === 'number' ? String(x) : typeof x === 'boolean' ? (x ? 'TRUE' : 'FALSE') : str(typeof x === 'object' ? JSON.stringify(x) : String(x)))
      const row = (r) => '(' + cols.map((c) => val(r[c])).join(', ') + ')'
      const head = `INSERT INTO ${tbl} (${cols.map(id).join(', ')}) VALUES`
      return o.multi === 'many' ? `${head}\n  ${arr.map(row).join(',\n  ')};` : arr.map((r) => `${head} ${row(r)};`).join('\n')
    },
  },

  'json-key-case-converter': {
    inLabel: 'JSON', outLabel: 'JSON with converted keys', ext: 'json', handles: ['json'], sample: '{"user_name":"ada","contactInfo":{"home-phone":"123","EmailAddress":"a@b.c"},"items":[{"item_id":1}]}',
    options: [sel('to', 'Convert keys to', [['camel', 'camelCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['pascal', 'PascalCase'], ['constant', 'CONSTANT_CASE']]), sel('deep', 'Nested objects', [['yes', 'Convert at every level'], ['no', 'Top level only']])],
    run: (s, o) => JSON.stringify(convKeys(parseJson(s), KEYCASE[o.to], o.deep === 'yes'), null, 2),
  },

  'column-extractor': {
    inLabel: 'Text in columns', outLabel: 'Chosen columns', sample: 'alice 34 delhi engineer\nbob 28 pune designer\ncarol 41 jaipur manager',
    options: [txt('cols', 'Columns', '1,3', 'e.g. 1,3 or 2-4 or -1 for the last'), sel('d', 'Columns are separated by', [['ws', 'Spaces or tabs'], [',', 'Commas'], ['\t', 'Tabs'], [';', 'Semicolons'], ['|', 'Pipes'], [':', 'Colons']]), sel('out', 'Join the result with', [[' ', 'A space'], [',', 'A comma'], ['\t', 'A tab'], ['\n', 'A new line']])],
    run: (s, o) => {
      const picks = o.cols.split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const r = x.match(/^(\d+)-(\d+)$/); if (r) return { a: +r[1], b: +r[2] }; if (/^-?\d+$/.test(x) && +x !== 0) return { n: +x }; throw new Error(`“${x}” is not a column. Use numbers like 1, 3, 2-4 or -1.`) })
      if (!picks.length) throw new Error('Enter the columns you want, like 1,3.')
      return lines(s).filter((l) => l.trim()).map((l) => {
        const parts = o.d === 'ws' ? l.trim().split(/\s+/) : l.split(o.d).map((x) => x.trim()), out = []
        for (const p of picks) {
          if (p.n) { const v = parts[p.n > 0 ? p.n - 1 : parts.length + p.n]; if (v !== undefined) out.push(v) }
          else for (let i = p.a; i <= p.b; i++) if (parts[i - 1] !== undefined) out.push(parts[i - 1])
        }
        return out.join(o.out === '\n' ? '\n' : o.out)
      }).join('\n')
    },
  },

  'whitespace-table-to-csv': {
    inLabel: 'Table from a terminal or document', outLabel: 'CSV', ext: 'csv',
    sample: 'NAME        STATUS    PORTS\nweb         running   80/tcp\ndatabase    stopped   5432/tcp',
    options: [sel('split', 'Columns are separated by', [['2', 'Two or more spaces, or a tab'], ['1', 'Any whitespace']])],
    run: (s, o) => {
      const re = o.split === '1' ? /\s+/ : /\s{2,}|\t/
      const rows = lines(s).filter((l) => l.trim()).map((l) => l.trim().split(re))
      if (!rows.length) throw new Error('Nothing to convert.')
      return Papa.unparse(rows, { newline: '\n' })
    },
  },

  'sort-ip-addresses': {
    inLabel: 'IP addresses (one per line)', outLabel: 'Sorted', sample: '192.168.1.10\n10.0.0.2\n192.168.1.2\n10.0.0.2\n172.16.0.1/16\nnot-an-ip',
    options: [sel('dir', 'Order', [['asc', 'Smallest first'], ['desc', 'Largest first']]), sel('dup', 'Remove duplicates', [['yes', 'Yes'], ['no', 'No']])],
    run: (s, o) => {
      const ok = [], bad = []
      for (const l of lines(s).map((x) => x.trim()).filter(Boolean)) {
        const m = l.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/)
        if (m && m.slice(1, 5).every((x) => +x <= 255) && (m[5] === undefined || +m[5] <= 32)) ok.push({ l, k: ((+m[1] * 256 + +m[2]) * 256 + +m[3]) * 256 + +m[4], p: m[5] === undefined ? 33 : +m[5] })
        else bad.push(l)
      }
      if (!ok.length) throw new Error('No valid IPv4 addresses found.')
      ok.sort((a, b) => a.k - b.k || a.p - b.p)
      if (o.dir === 'desc') ok.reverse()
      let out = ok.map((x) => x.l)
      if (o.dup === 'yes') out = [...new Set(out)]
      return out.join('\n') + (bad.length ? `\n\nNot valid IPv4:\n${bad.join('\n')}` : '')
    },
  },

  'character-codes': {
    inLabel: 'Text or codes', outLabel: 'Result', sample: 'Hi 👋',
    options: [sel('dir', 'Direction', [['to', 'Text to codes'], ['from', 'Codes to text']]), sel('base', 'Codes are in', [['10', 'Decimal'], ['16', 'Hex'], ['2', 'Binary']])],
    run: (s, o) => {
      const b = +o.base
      if (o.dir === 'to') return [...s].map((c) => { const n = c.codePointAt(0).toString(b); return b === 2 ? n.padStart(8, '0') : b === 16 ? n.toUpperCase() : n }).join(' ')
      return s.split(/[\s,]+/).filter(Boolean).map((x) => {
        const n = parseInt(x.replace(/^0x/i, ''), b)
        if (!Number.isFinite(n) || n < 0 || n > 0x10ffff || !new RegExp(b === 2 ? '^[01]+$' : b === 16 ? '^[0-9a-f]+$' : '^[0-9]+$', 'i').test(x.replace(/^0x/i, ''))) throw new Error(`“${x}” is not a valid ${b === 10 ? 'decimal' : b === 16 ? 'hex' : 'binary'} code.`)
        return String.fromCodePoint(n)
      }).join('')
    },
  },

  'json-to-jsonl': {
    inLabel: 'JSON array', outLabel: 'JSON Lines', ext: 'jsonl', handles: ['json'], sample: '[{"id":1,"name":"Ada"},{"id":2,"name":"Lin"}]',
    run: (s) => { const j = parseJson(s); if (!Array.isArray(j)) throw new Error('Use a JSON array, like [{"id": 1}, {"id": 2}].'); return j.map((x) => JSON.stringify(x)).join('\n') },
  },

  'jsonl-to-json': {
    inLabel: 'JSON Lines (one JSON value per line)', outLabel: 'JSON array', ext: 'json', sample: '{"id":1,"name":"Ada"}\n{"id":2,"name":"Lin"}',
    run: (s) => {
      const out = []
      lines(s).forEach((l, i) => { if (!l.trim()) return; try { out.push(JSON.parse(l)) } catch (e) { throw new Error(`Line ${i + 1} is not valid JSON. ${e.message}`) } })
      if (!out.length) throw new Error('No JSON lines found.')
      return JSON.stringify(out, null, 2)
    },
  },

  'sentence-splitter': {
    inLabel: 'Text', outLabel: 'One sentence per line', sample: 'Dr. Rao arrived late. She said, "We start now!" Is everyone here? Yes, e.g. the whole team came.',
    options: [sel('gap', 'Between sentences', [['n', 'A new line'], ['nn', 'A blank line']])],
    run: (s, o) => {
      const t = s.replace(/\s+/g, ' ').trim().replace(ABBR, (m) => m.replace(/\./g, '\u0000'))
      return t.split(/(?<=[.!?]["'”’)\]]*)\s+(?=["'“‘(\[]?[\p{Lu}\d])/u).map((x) => x.replace(/\u0000/g, '.')).join(o.gap === 'nn' ? '\n\n' : '\n')
    },
  },
}
