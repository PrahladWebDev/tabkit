// Batch 4: extra text-in / text-out tools. Merged into `more` by transforms2.js.
const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const q = (s) => JSON.stringify(s)

// ---------- curl ----------
function tokenize(cmd) {
  const s = cmd.replace(/\\\r?\n/g, ' ').trim(), out = []; let cur = '', has = false, i = 0
  while (i < s.length) {
    const c = s[i]
    if (c === "'") { const j = s.indexOf("'", i + 1); if (j < 0) throw new Error('A quote was never closed.'); cur += s.slice(i + 1, j); has = true; i = j + 1 }
    else if (c === '"') {
      i++; has = true
      while (i < s.length && s[i] !== '"') { if (s[i] === '\\' && /["\\$`]/.test(s[i + 1] || '')) { cur += s[i + 1]; i += 2 } else cur += s[i++] }
      if (s[i] !== '"') throw new Error('A quote was never closed.')
      i++
    }
    else if (c === '\\' && i + 1 < s.length) { cur += s[i + 1]; has = true; i += 2 }
    else if (/\s/.test(c)) { if (has) { out.push(cur); cur = ''; has = false } i++ }
    else { cur += c; has = true; i++ }
  }
  if (has) out.push(cur)
  return out
}
const WITH_ARG = { '-X': 'method', '--request': 'method', '-H': 'header', '--header': 'header', '-d': 'data', '--data': 'data', '--data-raw': 'data', '--data-binary': 'data', '--data-ascii': 'data', '--data-urlencode': 'data', '-u': 'user', '--user': 'user', '-b': 'cookie', '--cookie': 'cookie', '-A': 'ua', '--user-agent': 'ua', '-e': 'referer', '--referer': 'referer', '-F': 'form', '--form': 'form', '--json': 'json', '--url': 'url' }
const NO_ARG = new Set(['--compressed', '-L', '--location', '-s', '--silent', '-S', '--show-error', '-k', '--insecure', '-i', '--include', '-v', '--verbose', '-f', '--fail', '-g', '--globoff', '-#', '--progress-bar'])

function curlToFetch(cmd, style) {
  const t = tokenize(cmd)
  if (!t.length || t[0] !== 'curl') throw new Error('Paste a full curl command that starts with the word curl.')
  const r = { method: '', headers: [], data: [], form: [], url: '', json: null, head: false }, notes = []
  for (let i = 1; i < t.length; i++) {
    let a = t[i], val
    if (a.startsWith('--') && a.includes('=')) { val = a.slice(a.indexOf('=') + 1); a = a.slice(0, a.indexOf('=')) }
    if (a === '-I' || a === '--head') { r.head = true; continue }
    if (WITH_ARG[a]) {
      if (val === undefined) { val = t[++i]; if (val === undefined) throw new Error(`${a} needs a value after it.`) }
      const k = WITH_ARG[a]
      if (k === 'method') r.method = val.toUpperCase()
      else if (k === 'header') r.headers.push(val)
      else if (k === 'data') r.data.push(val)
      else if (k === 'user') r.headers.push('Authorization: Basic ' + Buffer_b64(val))
      else if (k === 'cookie') r.headers.push('Cookie: ' + val)
      else if (k === 'ua') r.headers.push('User-Agent: ' + val)
      else if (k === 'referer') r.headers.push('Referer: ' + val)
      else if (k === 'form') r.form.push(val)
      else if (k === 'json') r.json = val
      else if (k === 'url') r.url = val
      continue
    }
    if (NO_ARG.has(a)) { if (a === '-k' || a === '--insecure') notes.push('-k (skip certificate checks) has no equivalent in fetch'); continue }
    if (/^-[a-zA-Z]{2,}$/.test(a)) { for (const ch of a.slice(1)) if (ch === 'k') notes.push('-k (skip certificate checks) has no equivalent in fetch'); continue }
    if (a.startsWith('-')) { notes.push(`Ignored the option ${a}`); continue }
    if (!r.url) r.url = a
  }
  if (!r.url) throw new Error('No URL found in the command.')
  const headers = {}
  for (const h of r.headers) { const k = h.indexOf(':'); if (k < 1) continue; headers[h.slice(0, k).trim()] = h.slice(k + 1).trim() }
  const has = (n) => Object.keys(headers).some((k) => k.toLowerCase() === n)
  let body = null, bodyIsJson = false, form = false
  if (r.json !== null) { r.data = [r.json]; if (!has('content-type')) headers['Content-Type'] = 'application/json'; if (!has('accept')) headers['Accept'] = 'application/json' }
  if (r.form.length) form = true
  else if (r.data.length) {
    body = r.data.join('&')
    if (!has('content-type')) headers['Content-Type'] = 'application/x-www-form-urlencoded'
    if (/json/i.test(headers[Object.keys(headers).find((k) => k.toLowerCase() === 'content-type')] || '')) { try { body = JSON.parse(body); bodyIsJson = true } catch { /* keep as text */ } }
    if (body && String(body).startsWith('@')) notes.push('The body points to a file. Load that file yourself and pass its text as the body')
  }
  const method = r.head ? 'HEAD' : r.method || (body !== null || form ? 'POST' : 'GET')
  const ind = (s, n) => s.split('\n').map((l, i) => (i ? ' '.repeat(n) + l : l)).join('\n')
  const opts = []
  if (method !== 'GET') opts.push(`  method: ${q(method)},`)
  if (Object.keys(headers).length) opts.push(`  headers: {\n${Object.entries(headers).map(([k, v]) => `    ${q(k)}: ${q(v)},`).join('\n')}\n  },`)
  const pre = []
  if (form) {
    pre.push('const form = new FormData();')
    for (const f of r.form) { const k = f.indexOf('='); const name = f.slice(0, k), v = f.slice(k + 1); if (v.startsWith('@')) pre.push(`// Add the file for ${q(name)} yourself: form.append(${q(name)}, fileInput.files[0]);`); else pre.push(`form.append(${q(name)}, ${q(v)});`) }
    opts.push('  body: form,')
    delete headers['Content-Type']
  } else if (body !== null) opts.push(bodyIsJson ? `  body: JSON.stringify(${ind(JSON.stringify(body, null, 2), 2)}),` : `  body: ${q(body)},`)
  const call = `fetch(${q(r.url)}${opts.length ? `, {\n${opts.join('\n')}\n}` : ''})`
  let code
  if (style === 'then') code = [...pre, `${call}\n  .then((res) => res.json())\n  .then((data) => console.log(data))\n  .catch((err) => console.error(err));`].join('\n')
  else code = [...pre, `const response = await ${call};`, 'if (!response.ok) throw new Error(`Request failed: ${response.status}`);', 'const data = await response.json();', 'console.log(data);'].join('\n')
  return code + (notes.length ? '\n\n' + [...new Set(notes)].map((n) => `// Note: ${n}`).join('\n') : '')
}
const Buffer_b64 = (s) => (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s).toString('base64'))

// ---------- semver ----------
const SV = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/
function cmpSv(a, b) {
  for (let i = 1; i <= 3; i++) if (+a[i] !== +b[i]) return +a[i] - +b[i]
  if (!a[4] && !b[4]) return 0
  if (!a[4]) return 1
  if (!b[4]) return -1
  const x = a[4].split('.'), y = b[4].split('.')
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] === undefined) return -1
    if (y[i] === undefined) return 1
    const nx = /^\d+$/.test(x[i]), ny = /^\d+$/.test(y[i])
    if (nx && ny) { if (+x[i] !== +y[i]) return +x[i] - +y[i] } else if (nx) return -1
    else if (ny) return 1
    else if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1
  }
  return 0
}

// ---------- durations ----------
function parseDur(l, colon) {
  let s = l.trim(), sign = 1
  if (s.startsWith('-')) { sign = -1; s = s.slice(1).trim() } else if (s.startsWith('+')) s = s.slice(1).trim()
  if (!s) return null
  let m = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}(?:\.\d+)?))?$/)
  if (m) { const a = +m[1], b = +m[2], c = m[3] === undefined ? 0 : +m[3]; if (b > 59 || c >= 60) return NaN; return sign * (m[3] === undefined ? (colon === 'ms' ? a * 60 + b : a * 3600 + b * 60) : a * 3600 + b * 60 + c) }
  const re = /(\d+(?:\.\d+)?)\s*(days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b/gi; let total = 0, used = 0, x
  while ((x = re.exec(s))) { const u = x[2].toLowerCase()[0], k = u === 'd' ? 86400 : u === 'h' ? 3600 : u === 'm' ? 60 : 1; total += +x[1] * k; used += x[0].length }
  if (used && s.replace(re, '').replace(/[\s,and]/gi, '') === '') return sign * total
  return NaN
}
const hms = (sec) => { const neg = sec < 0, t = Math.round(Math.abs(sec)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return `${neg ? '-' : ''}${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` }

const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

export const batch4 = {
  'curl-to-fetch': {
    inLabel: 'curl command', outLabel: 'JavaScript fetch', ext: 'js',
    sample: "curl -X POST 'https://api.example.com/v1/users' \\\n  -H 'Authorization: Bearer TOKEN' \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"name\":\"Ada\",\"active\":true}'",
    options: [sel('style', 'Style', [['await', 'async / await'], ['then', 'Promise .then()']])],
    run: (s, o) => curlToFetch(s, o.style),
  },

  'semver-sorter': {
    inLabel: 'Version numbers (one per line)', outLabel: 'Sorted versions', sample: '1.10.0\n1.2.0\n1.2.0-beta.1\nv2.0.0\n1.2.0-alpha\n1.2.0-beta.11\n1.2.0-beta.2\n1.9',
    options: [sel('dir', 'Order', [['asc', 'Oldest first'], ['desc', 'Newest first']]), sel('dup', 'Remove duplicates', [['yes', 'Yes'], ['no', 'No']], 'no')],
    run: (s, o) => {
      const ok = [], bad = []
      for (const l of lines(s).map((x) => x.trim()).filter(Boolean)) { const m = l.match(SV); if (m) ok.push({ l, m }); else bad.push(l) }
      if (!ok.length) throw new Error('No valid versions found. Use the form 1.2.3 or 1.2.3-beta.1.')
      ok.sort((a, b) => cmpSv(a.m, b.m)); if (o.dir === 'desc') ok.reverse()
      let out = ok.map((x) => x.l); if (o.dup === 'yes') out = [...new Set(out)]
      return out.join('\n') + (bad.length ? `\n\nNot a valid version:\n${bad.join('\n')}` : '')
    },
  },

  'time-duration-sum': {
    inLabel: 'Durations (one per line)', outLabel: 'Total', sample: '1:30\n2:15\n0:45\n1h 20m\n90 min\n-0:30',
    options: [sel('colon', 'A time like 1:30 means', [['hm', 'Hours and minutes'], ['ms', 'Minutes and seconds']])],
    run: (s, o) => {
      let total = 0, n = 0; const bad = []
      for (const l of lines(s)) { if (!l.trim()) continue; const v = parseDur(l, o.colon); if (v === null) continue; if (Number.isNaN(v)) bad.push(l.trim()); else { total += v; n++ } }
      if (!n) throw new Error('No durations found. Try lines like 1:30, 2h 15m or 45 min.')
      const out = [`Total: ${hms(total)}`, `= ${(total / 3600).toFixed(2)} hours`, `= ${(total / 60).toFixed(1)} minutes`]
      if (Math.abs(total) >= 86400) out.push(`= ${(total / 86400).toFixed(2)} days`)
      out.push(`Average of ${n}: ${hms(total / n)}`)
      if (bad.length) out.push('', 'Could not read:', ...bad)
      return out.join('\n')
    },
  },

  'sitemap-xml-generator': {
    inLabel: 'Page URLs (one per line)', outLabel: 'sitemap.xml', ext: 'xml', sample: 'https://example.com/\nhttps://example.com/about\nhttps://example.com/blog/hello & welcome',
    options: [txt('base', 'Website address for paths that start with /', '', 'https://example.com'), sel('freq', 'Change frequency', [['', 'Leave out'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['yearly', 'Yearly']]), sel('prio', 'Priority', [['', 'Leave out'], ['1.0', '1.0 (highest)'], ['0.8', '0.8'], ['0.5', '0.5']]), sel('mod', 'Last modified', [['', 'Leave out'], ['today', 'Today’s date']])],
    run: (s, o) => {
      const base = o.base.trim().replace(/\/+$/, ''), urls = [], bad = []
      for (let l of lines(s).map((x) => x.trim()).filter(Boolean)) {
        if (l.startsWith('/') && base) l = base + l
        let u; try { u = new URL(l); if (!/^https?:$/.test(u.protocol)) throw 0 } catch { bad.push(l); continue }
        const href = u.href.replace(/ /g, '%20'); if (!urls.includes(href)) urls.push(href)
      }
      if (bad.length) throw new Error(`These are not full web addresses: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? '…' : ''}. Start them with https://, or fill in the website address above.`)
      if (!urls.length) throw new Error('Add at least one URL.')
      if (urls.length > 50000) throw new Error('A sitemap can hold at most 50,000 URLs.')
      const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      const body = urls.map((u) => ['  <url>', `    <loc>${xml(u)}</loc>`, o.mod ? `    <lastmod>${today}</lastmod>` : '', o.freq ? `    <changefreq>${o.freq}</changefreq>` : '', o.prio ? `    <priority>${o.prio}</priority>` : '', '  </url>'].filter(Boolean).join('\n'))
      return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...body, '</urlset>'].join('\n')
    },
  },
}
