// Batch 7: more text-in / text-out tools. Merged into `more` by transforms2.js.
const lines = (s) => s.split(/\r?\n/)
const txt = (key, label, def = '', placeholder = '') => ({ key, label, type: 'text', default: def, placeholder })
const num = (key, label, def) => ({ key, label, type: 'number', default: String(def) })
const sel = (key, label, choices, def) => ({ key, label, default: def ?? choices[0][0], choices })
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const parse = (s) => { try { return JSON.parse(s) } catch (e) { throw new Error(`That is not valid JSON. ${e.message}`) } }
const wordsOf = (k) => String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean)
const snake = (k) => wordsOf(k).map((w) => w.toLowerCase()).join('_') || 'col'
const pascalOf = (k) => wordsOf(k).map((w) => w[0].toUpperCase() + w.slice(1)).join('')
const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))).slice(0, n)
const pad = (n, w) => String(n).padStart(w, ' ')
const fmtBytes = (b) => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++ } return `${+b.toFixed(i ? 2 : 0)} ${u[i]}` }

// ---------- JSON to SQL ----------
const SQL_RESERVED = new Set(['user', 'order', 'group', 'table', 'select', 'index', 'key', 'column', 'default', 'check', 'primary', 'references', 'desc', 'asc', 'limit', 'offset', 'from', 'where', 'values', 'when', 'case', 'end', 'to', 'all', 'any', 'in', 'is', 'like', 'not', 'null', 'or', 'and', 'as', 'by', 'on', 'join', 'left', 'right', 'inner', 'outer', 'using', 'union', 'update', 'delete', 'insert', 'into', 'set', 'time', 'timestamp', 'date', 'year', 'month', 'day', 'name', 'type', 'status', 'role', 'value', 'comment', 'password'])
function sqlIdent(k, d) {
  const name = snake(k)
  const q = d === 'mysql' ? '`' : '"'
  return SQL_RESERVED.has(name) || /^\d/.test(name) ? `${q}${name}${q}` : name
}
function sqlColType(vals, d) {
  const v = vals.filter((x) => x !== null && x !== undefined)
  if (!v.length) return 'TEXT'
  if (v.some((x) => typeof x === 'object')) return d === 'postgres' ? 'JSONB' : d === 'mysql' ? 'JSON' : 'TEXT'
  if (v.every((x) => typeof x === 'boolean')) return d === 'sqlite' ? 'INTEGER' : 'BOOLEAN'
  if (v.every((x) => typeof x === 'number')) {
    if (v.every(Number.isInteger)) return v.some((x) => Math.abs(x) > 2147483647) ? 'BIGINT' : d === 'sqlite' ? 'INTEGER' : 'INTEGER'
    return d === 'postgres' ? 'DOUBLE PRECISION' : d === 'mysql' ? 'DOUBLE' : 'REAL'
  }
  if (v.every((x) => typeof x === 'string')) {
    if (d !== 'sqlite') {
      if (v.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))) return 'DATE'
      if (v.every((x) => /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(x))) return d === 'postgres' ? 'TIMESTAMPTZ' : 'DATETIME'
      if (v.every((x) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x))) return d === 'postgres' ? 'UUID' : 'CHAR(36)'
      const max = Math.max(...v.map((x) => x.length))
      return max <= 255 ? 'VARCHAR(255)' : 'TEXT'
    }
    return 'TEXT'
  }
  return 'TEXT'
}
function sqlValue(x, d) {
  if (x === null || x === undefined) return 'NULL'
  if (typeof x === 'number') return String(x)
  if (typeof x === 'boolean') return d === 'sqlite' ? (x ? '1' : '0') : x ? 'TRUE' : 'FALSE'
  const t = typeof x === 'object' ? JSON.stringify(x) : String(x)
  return `'${t.replace(/'/g, "''")}'`
}
function jsonToSql(s, o) {
  let data = parse(s)
  if (isObj(data)) data = [data]
  if (!Array.isArray(data) || !data.length || !data.every(isObj)) throw new Error('Give a JSON object, or an array of objects.')
  const keys = []
  data.forEach((r) => Object.keys(r).forEach((k) => { if (!keys.includes(k)) keys.push(k) }))
  const d = o.dialect, table = sqlIdent(o.table.trim() || 'items', d)
  const cols = keys.map((k) => {
    const vals = data.map((r) => r[k]), type = sqlColType(vals, d)
    const full = data.every((r) => r[k] !== null && r[k] !== undefined)
    const isId = k === 'id' || k === '_id'
    return `  ${sqlIdent(k, d)} ${type}${isId ? ' PRIMARY KEY' : full ? ' NOT NULL' : ''}`
  })
  let out = `CREATE TABLE ${table} (\n${cols.join(',\n')}\n);`
  if (o.insert === 'yes') {
    const rows = data.slice(0, 50).map((r) => `  (${keys.map((k) => sqlValue(r[k], d)).join(', ')})`)
    out += `\n\nINSERT INTO ${table} (${keys.map((k) => sqlIdent(k, d)).join(', ')}) VALUES\n${rows.join(',\n')};`
    if (data.length > 50) out += `\n-- ${data.length - 50} more rows not shown`
  }
  return out
}

// ---------- docker run to compose ----------
function shellSplit(s) {
  const out = []
  let cur = '', q = null, has = false
  s = s.replace(/\\\r?\n/g, ' ')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) {
      if (c === q) q = null
      else if (c === '\\' && q === '"' && i + 1 < s.length) cur += s[++i]
      else cur += c
    } else if (c === '"' || c === "'") { q = c; has = true }
    else if (/\s/.test(c)) { if (cur || has) out.push(cur); cur = ''; has = false }
    else if (c === '\\' && i + 1 < s.length) cur += s[++i]
    else cur += c
  }
  if (q) throw new Error('A quote was never closed.')
  if (cur || has) out.push(cur)
  return out
}
const yq = (v) => (/^[\w./:@=-]+$/.test(v) && !/^(true|false|null|yes|no|on|off|\d+)$/i.test(v) ? v : JSON.stringify(v))
const VALUE_FLAGS = new Set(['-p', '--publish', '-v', '--volume', '-e', '--env', '--env-file', '--name', '--restart', '--network', '--net', '-w', '--workdir', '-u', '--user', '-h', '--hostname', '-m', '--memory', '--cpus', '--cap-add', '--cap-drop', '--entrypoint', '--label', '-l', '--add-host', '--dns', '--platform', '--pull', '--log-driver', '--log-opt', '--ulimit', '--shm-size', '--device', '--health-cmd', '--health-interval', '--health-timeout', '--health-retries', '--mount', '--tmpfs', '--expose', '--link', '--ip', '--pid', '--ipc', '--runtime', '--gpus', '--stop-signal', '--stop-timeout', '--group-add', '--sysctl', '--security-opt', '--volumes-from', '--domainname', '--mac-address', '--memory-swap', '--cpu-shares', '--cidfile', '--label-file', '-a', '--attach', '--detach-keys', '--init-path'])
function dockerToCompose(s) {
  let t = shellSplit(s.trim())
  if (t[0] === 'sudo') t.shift()
  if (t[0] === 'docker') t.shift()
  if (t[0] === 'container') t.shift()
  if (t[0] === 'run') t.shift()
  if (!t.length) throw new Error('Paste a docker run command.')
  const svc = { ports: [], volumes: [], env: [], envFile: [], labels: [], capAdd: [], extraHosts: [], dns: [], expose: [] }
  const named = new Set(), skipped = []
  let i = 0
  for (; i < t.length; i++) {
    const a = t[i]
    if (!a.startsWith('-') || a === '-') break
    let flag = a, val
    if (a.startsWith('--') && a.includes('=')) { flag = a.slice(0, a.indexOf('=')); val = a.slice(a.indexOf('=') + 1) }
    else if (!a.startsWith('--') && a.length > 2) {
      const letters = a.slice(1)
      if (/^[ditIT]+$/.test(letters) || /^[dit]+$/.test(letters)) { [...letters].forEach((c) => { if (c === 'i') svc.stdin = true; if (c === 't') svc.tty = true }); continue }
      flag = a.slice(0, 2); val = a.slice(2)
    }
    if (VALUE_FLAGS.has(flag) && val === undefined) val = t[++i]
    if (val === undefined && VALUE_FLAGS.has(flag)) throw new Error(`${flag} needs a value.`)
    switch (flag) {
      case '-d': case '--detach': case '--rm': case '--sig-proxy=false': break
      case '-i': case '--interactive': svc.stdin = true; break
      case '-t': case '--tty': svc.tty = true; break
      case '--privileged': svc.privileged = true; break
      case '--init': svc.init = true; break
      case '--read-only': svc.readOnly = true; break
      case '--name': svc.name = val; break
      case '-p': case '--publish': svc.ports.push(val); break
      case '--expose': svc.expose.push(val); break
      case '-v': case '--volume': {
        svc.volumes.push(val)
        const src = val.split(':')[0]
        if (src && !/^[./~$]/.test(src) && !/[\\/]/.test(src) && val.includes(':')) named.add(src)
        break
      }
      case '-e': case '--env': svc.env.push(val); break
      case '--env-file': svc.envFile.push(val); break
      case '--restart': svc.restart = val; break
      case '--network': case '--net': svc.network = val; break
      case '-w': case '--workdir': svc.workdir = val; break
      case '-u': case '--user': svc.user = val; break
      case '-h': case '--hostname': svc.hostname = val; break
      case '-m': case '--memory': svc.mem = val; break
      case '--cpus': svc.cpus = val; break
      case '--cap-add': svc.capAdd.push(val); break
      case '--entrypoint': svc.entrypoint = val; break
      case '-l': case '--label': svc.labels.push(val); break
      case '--add-host': svc.extraHosts.push(val); break
      case '--dns': svc.dns.push(val); break
      case '--platform': svc.platform = val; break
      default: skipped.push(a.startsWith('--') ? flag : flag)
    }
  }
  const image = t[i]
  if (!image) throw new Error('No image name found. It comes after the flags, like nginx:alpine.')
  const cmd = t.slice(i + 1)
  const name = svc.name || image.split('/').pop().split(':')[0].split('@')[0] || 'app'
  const L = [`services:`, `  ${name.replace(/[^\w.-]/g, '-')}:`, `    image: ${yq(image)}`]
  const list = (k, arr, f = yq) => { if (arr.length) L.push(`    ${k}:`, ...arr.map((x) => `      - ${f(x)}`)) }
  if (svc.name) L.push(`    container_name: ${yq(svc.name)}`)
  if (svc.platform) L.push(`    platform: ${yq(svc.platform)}`)
  if (svc.hostname) L.push(`    hostname: ${yq(svc.hostname)}`)
  if (svc.user) L.push(`    user: ${yq(svc.user)}`)
  if (svc.workdir) L.push(`    working_dir: ${yq(svc.workdir)}`)
  if (svc.entrypoint) L.push(`    entrypoint: ${yq(svc.entrypoint)}`)
  if (cmd.length) L.push(`    command: [${cmd.map((x) => JSON.stringify(x)).join(', ')}]`)
  if (svc.restart) L.push(`    restart: ${yq(svc.restart)}`)
  list('ports', svc.ports, (x) => JSON.stringify(x))
  list('expose', svc.expose, (x) => JSON.stringify(x))
  list('volumes', svc.volumes)
  list('environment', svc.env)
  list('env_file', svc.envFile)
  list('labels', svc.labels)
  list('cap_add', svc.capAdd)
  list('extra_hosts', svc.extraHosts, (x) => JSON.stringify(x))
  list('dns', svc.dns)
  if (svc.network === 'host') L.push('    network_mode: host')
  else if (svc.network && svc.network !== 'bridge') L.push('    networks:', `      - ${yq(svc.network)}`)
  if (svc.privileged) L.push('    privileged: true')
  if (svc.init) L.push('    init: true')
  if (svc.readOnly) L.push('    read_only: true')
  if (svc.stdin) L.push('    stdin_open: true')
  if (svc.tty) L.push('    tty: true')
  if (svc.mem) L.push(`    mem_limit: ${yq(svc.mem)}`)
  if (svc.cpus) L.push(`    cpus: ${yq(svc.cpus)}`)
  const hasNet = svc.network && svc.network !== 'bridge' && svc.network !== 'host' && svc.network !== 'none'
  if (named.size) L.push('', 'volumes:', ...[...named].map((n) => `  ${n}:`))
  if (hasNet) L.push('', 'networks:', `  ${svc.network}:`, '    external: true')
  if (skipped.length) L.push('', `# Not converted: ${[...new Set(skipped)].join(' ')}`)
  return L.join('\n')
}

// ---------- Markdown TOC ----------
const stripMd = (h) => h.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*_~]/g, '').replace(/<[^>]+>/g, '').trim()
const ghSlug = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '').trim().replace(/ /g, '-')
function mdToc(s, o) {
  const min = Math.max(1, Math.min(6, Math.floor(+o.min) || 1)), max = Math.max(min, Math.min(6, Math.floor(+o.max) || 6))
  const heads = []
  let fence = null
  for (const l of lines(s)) {
    const f = l.match(/^\s*(```+|~~~+)/)
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; continue }
    if (fence) continue
    const m = l.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (m) heads.push({ lvl: m[1].length, text: stripMd(m[2]) })
  }
  const seen = new Map()
  const items = heads.map((h) => {
    let slug = ghSlug(h.text); const n = seen.get(slug) || 0
    seen.set(slug, n + 1)
    if (n) slug += `-${n}`
    return { ...h, slug }
  }).filter((h) => h.lvl >= min && h.lvl <= max)
  if (!items.length) throw new Error('No headings found. Headings start with # in Markdown.')
  const base = Math.min(...items.map((h) => h.lvl))
  let ord = {}
  return items.map((h) => {
    const depth = h.lvl - base
    if (o.style === 'num') { Object.keys(ord).forEach((k) => { if (+k > depth) delete ord[k] }); ord[depth] = (ord[depth] || 0) + 1 }
    return `${(o.style === 'num' ? '   ' : '  ').repeat(depth)}${o.style === 'num' ? `${ord[depth]}.` : '-'} [${h.text}](#${h.slug})`
  }).join('\n')
}

// ---------- SVG optimizer ----------
function optimizeSvg(s, o) {
  if (!/<svg[\s>]/i.test(s)) throw new Error('Paste SVG code that starts with <svg.')
  const prec = Math.max(0, Math.min(6, Math.floor(+o.prec)))
  const p = Number.isFinite(prec) ? prec : 2
  let t = s.replace(/<\?xml[\s\S]*?\?>/gi, '').replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '').replace(/<sodipodi:[\w-]+[^>]*?(\/>|>[\s\S]*?<\/sodipodi:[\w-]+>)/gi, '').replace(/<inkscape:[\w-]+[^>]*?(\/>|>[\s\S]*?<\/inkscape:[\w-]+>)/gi, '')
  if (o.title === 'no') t = t.replace(/<title[\s\S]*?<\/title>/gi, '').replace(/<desc[\s\S]*?<\/desc>/gi, '')
  t = t.replace(/\s(?:xmlns:(?:inkscape|sodipodi|dc|cc|rdf|svg)|inkscape:[\w-]+|sodipodi:[\w-]+|data-[\w-]+)\s*=\s*("[^"]*"|'[^']*')/g, '')
  const round = (v) => v.replace(/-?\d*\.\d+/g, (n) => { const r = +parseFloat(n).toFixed(p); return Object.is(r, -0) ? '0' : String(r).replace(/^(-?)0\./, '$1.') })
  t = t.replace(/\s(d|points|transform|viewBox|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|stroke-width|offset)\s*=\s*"([^"]*)"/g, (m, name, val) => ` ${name}="${round(val).replace(/\s+/g, ' ').trim()}"`)
  t = t.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').replace(/\s+(\/?>)/g, '$1').replace(/\s+=/g, '=').trim()
  return t
}

// ---------- JSONC to JSON ----------
function stripJsonc(s) {
  s = s.replace(/^\uFEFF/, '')
  let out = '', i = 0
  while (i < s.length) {
    const c = s[i], n = s[i + 1]
    if (c === '"') {
      let j = i + 1
      while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1
      out += s.slice(i, j + 1); i = j + 1
    } else if (c === '/' && n === '/') { while (i < s.length && s[i] !== '\n') i++ }
    else if (c === '/' && n === '*') { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2 }
    else { out += c; i++ }
  }
  // trailing commas (outside strings)
  let res = '', inStr = false
  for (let k = 0; k < out.length; k++) {
    const c = out[k]
    if (inStr) { res += c; if (c === '\\') res += out[++k] ?? ''; else if (c === '"') inStr = false; continue }
    if (c === '"') { inStr = true; res += c; continue }
    if (c === ',') { let j = k + 1; while (j < out.length && /\s/.test(out[j])) j++; if (out[j] === '}' || out[j] === ']') continue }
    res += c
  }
  return res
}

// ---------- access log ----------
const LOG_RE = /^(\S+) \S+ \S+ \[([^\]]+)\] "(\S+) (\S+)[^"]*" (\d{3}) (\S+)(?: "([^"]*)" "([^"]*)")?/
function accessLog(s, o) {
  const n = Math.max(1, Math.min(50, Math.floor(+o.top) || 10))
  const ips = new Map(), paths = new Map(), nf = new Map(), agents = new Map(), cls = new Map(), methods = new Map()
  let total = 0, skipped = 0, bytes = 0, first = '', last = ''
  for (const l of lines(s)) {
    if (!l.trim()) continue
    const m = l.match(LOG_RE)
    if (!m) { skipped++; continue }
    total++
    const [, ip, ts, method, rawPath, status, size, , ua] = m
    if (!first) first = ts
    last = ts
    const path = o.query === 'strip' ? rawPath.split('?')[0] : rawPath
    ips.set(ip, (ips.get(ip) || 0) + 1)
    paths.set(path, (paths.get(path) || 0) + 1)
    methods.set(method, (methods.get(method) || 0) + 1)
    cls.set(`${status[0]}xx`, (cls.get(`${status[0]}xx`) || 0) + 1)
    if (status === '404') nf.set(path, (nf.get(path) || 0) + 1)
    if (ua) agents.set(ua, (agents.get(ua) || 0) + 1)
    if (size !== '-') bytes += +size || 0
  }
  if (!total) throw new Error('No log lines recognised. This reads the standard Nginx / Apache "combined" format.')
  const sec = (title, map) => map.size ? `${title}\n${top(map, n).map(([k, v]) => `${pad(v, 7)}  ${k.length > 110 ? k.slice(0, 107) + '…' : k}`).join('\n')}` : ''
  const out = [
    `Requests: ${total}${skipped ? `  (${skipped} lines skipped)` : ''}`, `From: ${first}`, `To:   ${last}`, `Unique IPs: ${ips.size}`, `Data sent: ${fmtBytes(bytes)}`, '',
    sec('Status codes', cls), '', sec('Methods', methods), '', sec(`Top ${n} IP addresses`, ips), '', sec(`Top ${n} paths`, paths), '', sec(`Top ${n} paths returning 404`, nf), '', sec(`Top ${n} user agents`, agents),
  ]
  return out.filter((x, i, a) => !(x === '' && (a[i - 1] === '' || i === a.length - 1))).join('\n').trim()
}

// ---------- timestamps ----------
const ts2ms = (x) => { const a = Math.abs(x); return a >= 1e17 ? x / 1e6 : a >= 1e14 ? x / 1e3 : a >= 1e11 ? x : x * 1000 }
function fmtIn(d, tz, style) {
  if (tz === 'UTC') return style === 'iso' ? d.toISOString() : d.toUTCString()
  const opt = tz === 'local' ? {} : { timeZone: tz }
  if (style === 'iso') {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { ...opt, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(d).map((x) => [x.type, x.value]))
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
  }
  return d.toLocaleString('en-GB', { ...opt, dateStyle: 'full', timeStyle: 'medium' })
}
function timestamps(s, o) {
  const items = lines(s).map((l) => l.trim()).filter(Boolean)
  if (!items.length) throw new Error('Add at least one line.')
  if (o.dir === 'unix') {
    return items.map((l) => { const ms = Date.parse(l); return Number.isNaN(ms) ? `${l}   ← not a date` : o.unit === 'ms' ? String(ms) : String(Math.floor(ms / 1000)) }).join('\n')
  }
  return items.map((l) => {
    if (!/^-?\d+(\.\d+)?$/.test(l)) return `${l}   ← not a timestamp`
    const d = new Date(ts2ms(+l))
    if (Number.isNaN(d.getTime())) return `${l}   ← out of range`
    return `${l} → ${fmtIn(d, o.tz, o.style)}${o.tz !== 'UTC' && o.style === 'iso' ? ` (${o.tz === 'local' ? 'local' : o.tz})` : ''}`
  }).join('\n')
}

// ---------- CIDR ----------
const ip2n = (s) => { const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/); if (!m || m.slice(1).some((x) => +x > 255)) return null; return ((+m[1] << 24) >>> 0) + (+m[2] << 16) + (+m[3] << 8) + +m[4] }
function cidrCheck(s, o) {
  const ranges = o.cidrs.split(/[,\s]+/).filter(Boolean).map((c) => {
    const [ip, len = '32'] = c.split('/'), base = ip2n(ip), L = +len
    if (base === null || !/^\d+$/.test(len) || L > 32) throw new Error(`“${c}” is not a valid IPv4 range. Try 10.0.0.0/8.`)
    const mask = L === 0 ? 0 : (0xffffffff << (32 - L)) >>> 0
    return { c, net: (base & mask) >>> 0, mask }
  })
  if (!ranges.length) throw new Error('Enter at least one range, like 10.0.0.0/8 or 192.168.1.5.')
  const items = lines(s).map((l) => l.trim()).filter(Boolean)
  if (!items.length) throw new Error('Add at least one IP address.')
  let inside = 0
  const out = items.map((l) => {
    if (l.includes(':')) return `${l}   ⚠ IPv6 is not supported`
    const n = ip2n(l)
    if (n === null) return `${l}   ⚠ not an IPv4 address`
    const hit = ranges.find((r) => ((n & r.mask) >>> 0) === r.net)
    if (hit) inside++
    return hit ? `${l}   ✓ inside ${hit.c}` : `${l}   ✗ outside`
  })
  return `${out.join('\n')}\n\n${inside} of ${items.length} inside`
}

// ---------- Mongo extended JSON ----------
function shellSer(v, ind) {
  const pad2 = '  '.repeat(ind + 1), end = '  '.repeat(ind)
  if (Array.isArray(v)) return v.length ? `[\n${v.map((x) => pad2 + shellSer(x, ind + 1)).join(',\n')}\n${end}]` : '[]'
  if (isObj(v)) {
    const k = Object.keys(v)
    if (k.length === 1) {
      const [key] = k, x = v[key]
      if (key === '$oid' && typeof x === 'string') return `ObjectId("${x}")`
      if (key === '$date') { const d = isObj(x) && x.$numberLong ? new Date(+x.$numberLong).toISOString() : x; return `ISODate(${JSON.stringify(d)})` }
      if (key === '$numberLong') return `NumberLong("${x}")`
      if (key === '$numberInt') return `NumberInt(${x})`
      if (key === '$numberDecimal') return `NumberDecimal("${x}")`
      if (key === '$uuid') return `UUID("${x}")`
    }
    return k.length ? `{\n${k.map((key) => `${pad2}${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${shellSer(v[key], ind + 1)}`).join(',\n')}\n${end}}` : '{}'
  }
  return JSON.stringify(v)
}
function mongoConvert(s, o) {
  if (o.dir === 'shell') return shellSer(parse(s), 0)
  let t = s
    .replace(/ObjectId\(\s*["']([0-9a-fA-F]{24})["']\s*\)/g, '{"$oid":"$1"}')
    .replace(/(?:ISODate|new Date)\(\s*["']([^"']+)["']\s*\)/g, '{"$date":"$1"}')
    .replace(/NumberLong\(\s*["']?(-?\d+)["']?\s*\)/g, '{"$numberLong":"$1"}')
    .replace(/NumberInt\(\s*["']?(-?\d+)["']?\s*\)/g, '$1')
    .replace(/NumberDecimal\(\s*["']([^"']+)["']\s*\)/g, '{"$numberDecimal":"$1"}')
    .replace(/UUID\(\s*["']([^"']+)["']\s*\)/g, '{"$uuid":"$1"}')
  if (!/\$(oid|date|numberLong|numberDecimal|uuid)/.test(t) && t === s) throw new Error('No ObjectId(...), ISODate(...) or NumberLong(...) found to convert.')
  try { return JSON.stringify(JSON.parse(t), null, 2) } catch { /* fall through */ }
  try { return JSON.stringify(JSON.parse(t.replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":').replace(/'([^'\\]*)'/g, '"$1"')), null, 2) } catch { return t }
}

// ---------- env compare ----------
function envKeys(txt) {
  const map = new Map(), dups = []
  for (const l of lines(txt)) {
    const m = l.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/)
    if (!m) continue
    if (map.has(m[1])) dups.push(m[1])
    map.set(m[1], m[2].trim().replace(/^(["'])(.*)\1$/, '$2'))
  }
  return { map, dups }
}
function envCompare(s, o) {
  const all = lines(s), at = all.findIndex((l) => /^\s*-{3,}\s*$/.test(l))
  if (at < 0) throw new Error('Put a line with --- between the first .env and the second.')
  const A = envKeys(all.slice(0, at).join('\n')), B = envKeys(all.slice(at + 1).join('\n'))
  if (!A.map.size && !B.map.size) throw new Error('No KEY=value lines found in either file.')
  const onlyA = [...A.map.keys()].filter((k) => !B.map.has(k)), onlyB = [...B.map.keys()].filter((k) => !A.map.has(k))
  const diff = [...A.map.keys()].filter((k) => B.map.has(k) && A.map.get(k) !== B.map.get(k))
  const same = [...A.map.keys()].filter((k) => B.map.has(k) && A.map.get(k) === B.map.get(k))
  const block = (t, a) => `${t} (${a.length})\n${a.length ? a.join('\n') : '–'}`
  const show = (v) => (v.length > 40 ? v.slice(0, 37) + '…' : v)
  return [
    block('Only in the first file', onlyA), block('Only in the second file', onlyB),
    block('In both, different value', o.values === 'show' ? diff.map((k) => `${k}:  ${show(A.map.get(k))}  ≠  ${show(B.map.get(k))}`) : diff),
    block('In both, same value', same),
    ...(A.dups.length || B.dups.length ? [block('Set more than once', [...new Set([...A.dups.map((k) => `${k} (first file)`), ...B.dups.map((k) => `${k} (second file)`)])])] : []),
  ].join('\n\n')
}

const SAMPLE_ROWS = '[{"id":1,"name":"Ada","email":"ada@example.com","active":true,"score":4.5,"joined":"2025-03-01T10:00:00Z","meta":{"plan":"pro"}},{"id":2,"name":"Linus","email":null,"active":false,"score":3,"joined":"2025-04-11T08:30:00Z","meta":{"plan":"free"}}]'

export const batch7 = {
  'json-to-sql-create-table': {
    inLabel: 'JSON (array of objects)', outLabel: 'SQL', ext: 'sql', sample: SAMPLE_ROWS, handles: ['json'],
    options: [sel('dialect', 'Database', [['postgres', 'PostgreSQL'], ['mysql', 'MySQL'], ['sqlite', 'SQLite']]), txt('table', 'Table name', 'users'), sel('insert', 'Also write INSERT rows', [['yes', 'Yes (first 50)'], ['no', 'No']])],
    run: jsonToSql,
  },
  'docker-run-to-compose': {
    inLabel: 'docker run command', outLabel: 'compose.yaml', ext: 'yaml', sample: 'docker run -d --name web --restart unless-stopped \\\n  -p 8080:80 -v web_data:/usr/share/nginx/html -v ./conf:/etc/nginx/conf.d:ro \\\n  -e TZ=Asia/Kolkata nginx:alpine',
    options: [],
    run: (s) => dockerToCompose(s),
  },
  'markdown-toc-generator': {
    inLabel: 'Markdown', outLabel: 'Table of contents', ext: 'md', sample: '# My Project\n\n## Install\n\n## Usage\n\n### CLI\n\n### API\n\n## License\n',
    options: [sel('style', 'List style', [['bullet', 'Bullets'], ['num', 'Numbers']]), num('min', 'First heading level to include (1 = #)', 2), num('max', 'Last heading level to include', 3)],
    run: mdToc,
  },
  'svg-optimizer': {
    inLabel: 'SVG code', outLabel: 'Smaller SVG', ext: 'svg', sample: '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generator: Inkscape -->\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 24 24" width="24.000" height="24.000">\n  <metadata>editor data</metadata>\n  <title>Check</title>\n  <path inkscape:label="tick" d="M 4.123456 12.50000 L 9.987654 18.3333333 L 20.1 6.0" fill="none" stroke="#000"/>\n</svg>',
    options: [num('prec', 'Decimal places in numbers', 2), sel('title', 'Keep <title> and <desc>', [['yes', 'Keep (better for accessibility)'], ['no', 'Remove']])],
    run: optimizeSvg,
  },
  'jsonc-to-json': {
    inLabel: 'JSON with comments', outLabel: 'Clean JSON', ext: 'json', sample: '{\n  // compiler options\n  "compilerOptions": {\n    "target": "ES2022", /* modern */\n    "strict": true,\n  },\n  "include": ["src",],\n}',
    options: [sel('out', 'Output', [['pretty', 'Pretty-printed'], ['min', 'Minified'], ['keep', 'Keep my layout']])],
    run: (s, o) => {
      const t = stripJsonc(s)
      if (o.out === 'keep') return t
      const v = parse(t)
      return o.out === 'min' ? JSON.stringify(v) : JSON.stringify(v, null, 2)
    },
  },
  'access-log-summary': {
    inLabel: 'Nginx / Apache access log', outLabel: 'Summary', ext: 'txt', sample: '203.0.113.7 - - [10/Oct/2026:13:55:36 +0000] "GET /index.html HTTP/1.1" 200 2326 "-" "Mozilla/5.0"\n203.0.113.7 - - [10/Oct/2026:13:55:40 +0000] "GET /api/users?page=2 HTTP/1.1" 200 812 "-" "Mozilla/5.0"\n198.51.100.4 - - [10/Oct/2026:13:56:02 +0000] "GET /wp-login.php HTTP/1.1" 404 153 "-" "curl/8.4"\n198.51.100.4 - - [10/Oct/2026:13:56:03 +0000] "POST /api/login HTTP/1.1" 500 87 "-" "curl/8.4"',
    options: [num('top', 'How many to list', 10), sel('query', 'Paths', [['strip', 'Ignore ?query part'], ['keep', 'Keep ?query part']])],
    run: accessLog,
  },
  'timestamp-list-converter': {
    inLabel: 'Timestamps, one per line', outLabel: 'Converted', ext: 'txt', sample: '1760104536\n1760104536123\n1760104536123456',
    options: [sel('dir', 'Direction', [['date', 'Unix → date'], ['unix', 'Date → Unix']]), sel('tz', 'Time zone', [['UTC', 'UTC'], ['Asia/Kolkata', 'India (IST)'], ['local', 'Your browser’s time zone'], ['America/New_York', 'New York'], ['Europe/London', 'London'], ['Asia/Tokyo', 'Tokyo']]), sel('style', 'Date style', [['iso', 'Numeric (2026-10-10 13:55:36)'], ['long', 'Written out']]), sel('unit', 'Unix unit (for Date → Unix)', [['s', 'Seconds'], ['ms', 'Milliseconds']])],
    run: timestamps,
  },
  'ip-in-cidr-checker': {
    inLabel: 'IPv4 addresses, one per line', outLabel: 'Result', ext: 'txt', sample: '10.4.5.6\n192.168.1.20\n8.8.8.8\n172.16.0.1',
    options: [txt('cidrs', 'Allowed ranges (comma separated)', '10.0.0.0/8, 192.168.0.0/16', '10.0.0.0/8, 203.0.113.5')],
    run: cidrCheck,
  },
  'mongo-extended-json-converter': {
    inLabel: 'Input', outLabel: 'Result', ext: 'js', sample: '{"_id":{"$oid":"507f1f77bcf86cd799439011"},"createdAt":{"$date":"2026-03-01T10:00:00Z"},"views":{"$numberLong":"9007199254740993"},"name":"Ada"}',
    options: [sel('dir', 'Direction', [['shell', 'Extended JSON → mongosh'], ['ejson', 'mongosh → Extended JSON']])],
    run: mongoConvert,
  },
  'env-file-compare': {
    inLabel: 'First .env, a --- line, then the second', outLabel: 'Differences', ext: 'txt', sample: 'PORT=5000\nMONGO_URI=mongodb://localhost/app\nJWT_SECRET=abc123\nDEBUG=true\n---\nPORT=8080\nMONGO_URI=mongodb://localhost/app\nREDIS_URL=redis://localhost\nDEBUG=true',
    options: [sel('values', 'For keys with different values', [['hide', 'Show only the key (safer)'], ['show', 'Show the values']])],
    run: envCompare,
  },
}
