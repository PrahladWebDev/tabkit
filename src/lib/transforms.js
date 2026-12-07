import Papa from 'papaparse'
import yaml from 'js-yaml'
import { format as sqlFormat } from 'sql-formatter'
import { more } from './transforms2.js'

const lines = (s) => s.split(/\r?\n/)
const words = (s) => (s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[A-Za-z0-9]+/g) || [])
const b64enc = (s) => { let bin = ''; new TextEncoder().encode(s).forEach((x) => (bin += String.fromCharCode(x))); return btoa(bin) }
const b64dec = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.trim().replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))
const uniq = (a) => [...new Set(a)]

export const transforms = {
  'json-formatter': {
    inLabel: 'JSON', outLabel: 'Formatted', ext: 'json', sample: '{"name":"Tabkit","tools":[1,2,3],"local":true}',
    options: [{ key: 'indent', label: 'Indent', default: '2', choices: [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']] }],
    run: (s, o) => JSON.stringify(JSON.parse(s), null, o.indent === 'tab' ? '\t' : +o.indent),
  },
  'json-minify': { inLabel: 'JSON', outLabel: 'Minified', ext: 'json', sample: '{\n  "a": 1,\n  "b": [1, 2]\n}', run: (s) => JSON.stringify(JSON.parse(s)) },
  'base64-encode': { inLabel: 'Text', outLabel: 'Base64', sample: 'Hello, नमस्ते 👋', run: b64enc },
  'base64-decode': { inLabel: 'Base64', outLabel: 'Text', sample: 'SGVsbG8sIOCkqOCkruCkuOCljeCkpOClhyDwn5GL', run: b64dec },
  'url-encode': {
    inLabel: 'Text', outLabel: 'Encoded', sample: 'name=Ada Lovelace&city=São Paulo',
    options: [{ key: 'mode', label: 'Mode', default: 'component', choices: [['component', 'Component (encodeURIComponent)'], ['uri', 'Full URL (encodeURI)']] }],
    run: (s, o) => (o.mode === 'uri' ? encodeURI(s) : encodeURIComponent(s)),
  },
  'url-decode': { inLabel: 'Encoded', outLabel: 'Text', sample: 'name%3DAda%20Lovelace%26city%3DS%C3%A3o%20Paulo', run: (s) => decodeURIComponent(s.replace(/\+/g, ' ')) },
  'html-encode': { inLabel: 'Text', outLabel: 'HTML', sample: '<a href="x">Tom & Jerry\'s</a>', run: (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;') },
  'html-decode': { inLabel: 'HTML', outLabel: 'Text', sample: '&lt;p&gt;Tom &amp; Jerry&#39;s&lt;/p&gt;', run: (s) => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value } },
  'case-converter': {
    inLabel: 'Text', outLabel: 'Converted', sample: 'the quick brown fox jumps over the lazy dog',
    options: [{ key: 'mode', label: 'Convert to', default: 'title', choices: [['upper', 'UPPER CASE'], ['lower', 'lower case'], ['title', 'Title Case'], ['sentence', 'Sentence case'], ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['constant', 'CONSTANT_CASE']] }],
    run: (s, o) => {
      const w = () => words(s).map((x) => x.toLowerCase())
      const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1)
      switch (o.mode) {
        case 'upper': return s.toUpperCase()
        case 'lower': return s.toLowerCase()
        case 'title': return s.toLowerCase().replace(/(^|[\s\-_(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
        case 'sentence': return s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
        case 'camel': return w().map((x, i) => (i ? cap(x) : x)).join('')
        case 'pascal': return w().map(cap).join('')
        case 'snake': return w().join('_')
        case 'kebab': return w().join('-')
        default: return w().join('_').toUpperCase()
      }
    },
  },
  'sort-lines': {
    inLabel: 'Lines', outLabel: 'Sorted', sample: 'pear\napple\nBanana\ncherry\napple',
    options: [
      { key: 'order', label: 'Order', default: 'az', choices: [['az', 'A → Z'], ['za', 'Z → A'], ['natural', 'Natural (file2 before file10)'], ['len', 'Shortest first'], ['lenDesc', 'Longest first']] },
      { key: 'ci', label: 'Ignore case', default: 'yes', choices: [['yes', 'Yes'], ['no', 'No']] },
    ],
    run: (s, o) => {
      const k = (x) => (o.ci === 'yes' ? x.toLowerCase() : x)
      const a = lines(s)
      const cmp = { az: (x, y) => k(x).localeCompare(k(y)), za: (x, y) => k(y).localeCompare(k(x)), natural: (x, y) => k(x).localeCompare(k(y), undefined, { numeric: true }), len: (x, y) => x.length - y.length, lenDesc: (x, y) => y.length - x.length }[o.order]
      return a.sort(cmp).join('\n')
    },
  },
  'remove-duplicate-lines': {
    inLabel: 'Lines', outLabel: 'Unique lines', sample: 'a\nb\na\nc\nB\nb',
    options: [{ key: 'ci', label: 'Case', default: 'no', choices: [['no', 'Case-sensitive'], ['yes', 'Ignore case']] }],
    run: (s, o) => { const seen = new Set(); return lines(s).filter((l) => { const k = o.ci === 'yes' ? l.toLowerCase() : l; if (seen.has(k)) return false; seen.add(k); return true }).join('\n') },
  },
  'remove-empty-lines': { inLabel: 'Text', outLabel: 'Result', sample: 'one\n\n\ntwo\n   \nthree', run: (s) => lines(s).filter((l) => l.trim()).join('\n') },
  'reverse-lines': { inLabel: 'Lines', outLabel: 'Reversed', sample: 'first\nsecond\nthird', run: (s) => lines(s).reverse().join('\n') },
  'remove-extra-spaces': { inLabel: 'Text', outLabel: 'Result', sample: '  too    many   spaces   here  \n\tand   here', run: (s) => lines(s).map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n') },
  'slugify': { inLabel: 'Title', outLabel: 'Slug', sample: 'Ten Tools I Use Every Day — Café Edition!', run: (s) => lines(s).map((l) => words(l).join('-').toLowerCase()).join('\n') },
  'extract-urls': { inLabel: 'Text', outLabel: 'URLs', sample: 'Docs at https://example.com/docs and http://test.dev/a?b=1.', run: (s) => uniq((s.match(/https?:\/\/[^\s<>"')\]]+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, ''))).join('\n') },
  'extract-emails': { inLabel: 'Text', outLabel: 'Emails', sample: 'Write to ada@example.com or grace@navy.mil.', run: (s) => uniq(s.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || []).join('\n') },
  'csv-to-json': {
    inLabel: 'CSV', outLabel: 'JSON', ext: 'json', sample: 'name,city,qty\nAda,Paris,12\nLin,Oslo,8',
    options: [{ key: 'types', label: 'Numbers', default: 'yes', choices: [['yes', 'Detect numbers'], ['no', 'Keep as text']] }],
    run: (s, o) => { const r = Papa.parse(s.trim(), { header: true, skipEmptyLines: true, dynamicTyping: o.types === 'yes' }); if (r.errors.length && !r.data.length) throw new Error(r.errors[0].message); return JSON.stringify(r.data, null, 2) },
  },
  'json-to-csv': { inLabel: 'JSON array', outLabel: 'CSV', ext: 'csv', sample: '[{"name":"Ada","city":"Paris"},{"name":"Lin","city":"Oslo"}]', run: (s) => { const d = JSON.parse(s); return Papa.unparse(Array.isArray(d) ? d : [d]) } },
  'yaml-to-json': { inLabel: 'YAML', outLabel: 'JSON', ext: 'json', sample: 'name: Tabkit\ntools:\n  - json\n  - pdf\nlocal: true', run: (s) => JSON.stringify(yaml.load(s), null, 2) },
  'json-to-yaml': { inLabel: 'JSON', outLabel: 'YAML', ext: 'yaml', sample: '{"name":"Tabkit","tools":["json","pdf"],"local":true}', run: (s) => yaml.dump(JSON.parse(s), { lineWidth: 100 }) },
  'sql-formatter': {
    inLabel: 'SQL', outLabel: 'Formatted', ext: 'sql', sample: "select u.id,u.name,count(o.id) as orders from users u left join orders o on o.user_id=u.id where u.active=true group by u.id,u.name order by orders desc limit 10",
    options: [{ key: 'lang', label: 'Dialect', default: 'sql', choices: [['sql', 'Standard SQL'], ['postgresql', 'PostgreSQL'], ['mysql', 'MySQL'], ['sqlite', 'SQLite'], ['transactsql', 'SQL Server']] }],
    run: (s, o) => sqlFormat(s, { language: o.lang, keywordCase: 'upper' }),
  },
}

Object.assign(transforms, more)
