// Batch 9: security headers, repo docs and everyday letters (all static). Merged into `gens` by gens.js.
import { indianWords } from './batch8-calcs.js'

const N = (key, label, def = '', extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const S = (key, label, choices, def, extra = {}) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0], ...extra })
const A = (key, label, def = '', extra = {}) => ({ key, label, type: 'textarea', def, ...extra })
const YN = (key, label, def = 'yes', extra = {}) => S(key, label, [['yes', 'Yes'], ['no', 'No']], def, extra)
const one = (s) => String(s).replace(/[\r\n]+/g, ' ').trim()
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const today = () => new Date().toISOString().slice(0, 10)
const longDate = (ms) => { const d = new Date(ms); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` }
const parseDay = (s, what) => {
  const m = one(s).match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) throw new Error(`${what} should look like 2026-12-25.`)
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  if (t.getUTCMonth() !== +m[2] - 1 || t.getUTCDate() !== +m[3]) throw new Error(`${what} is not a real date.`)
  return t.getTime()
}

// ---- CSP ----
const SRC = /^('self'|'none'|data:|blob:|https:|wss:|\*|https?:\/\/[^\s;,'"]+|wss?:\/\/[^\s;,'"]+|\*\.[\w.-]+|[\w-]+(\.[\w-]+)+(:\d+)?(\/[^\s;,'"]*)?)$/
const hosts = (s, w) => one(s).split(/[\s,]+/).filter(Boolean).map((x) => { if (!SRC.test(x)) throw new Error(`“${x}” in ${w} is not a valid source. Use a site like https://cdn.example.com.`); return x })

export const gens9 = {
  'csp-header-generator': {
    static: true,
    fields: [
      S('mode', 'Mode', [['enforce', 'Enforce (blocks what is not allowed)'], ['report', 'Report only (test first, blocks nothing)']]),
      T('script', 'Extra script sources', '', { hint: 'https://www.googletagmanager.com' }),
      T('style', 'Extra style sources', ''), YN('inline', 'Allow inline styles (style="" and <style>)', 'yes'),
      T('img', 'Extra image sources', ''), YN('data', 'Allow data: images', 'yes'),
      T('font', 'Extra font sources', '', { hint: 'https://fonts.gstatic.com' }),
      T('connect', 'API and WebSocket sources (connect-src)', '', { hint: 'https://api.example.com wss://live.example.com' }),
      T('frame', 'Sites you embed in iframes', ''),
      S('anc', 'Who may embed your site in a frame', [['none', 'Nobody'], ['self', 'Only your own site']]),
      YN('upgrade', 'Upgrade http requests to https', 'yes'),
      T('report', 'Send violation reports to (optional)', '', { hint: 'https://example.com/csp-report' }),
    ],
    generate: (v) => {
      const list = (base, extra) => [base, ...extra].join(' ')
      const rep = one(v.report)
      if (rep && !/^https?:\/\/\S+$/i.test(rep)) throw new Error('The report address should start with https://.')
      const d = [
        "default-src 'self'",
        `script-src ${list("'self'", hosts(v.script, 'the script sources'))}`,
        `style-src ${list("'self'", [...(v.inline === 'yes' ? ["'unsafe-inline'"] : []), ...hosts(v.style, 'the style sources')])}`,
        `img-src ${list("'self'", [...(v.data === 'yes' ? ['data:'] : []), ...hosts(v.img, 'the image sources')])}`,
        `font-src ${list("'self'", hosts(v.font, 'the font sources'))}`,
        `connect-src ${list("'self'", hosts(v.connect, 'the connect sources'))}`,
        `frame-src ${hosts(v.frame, 'the frame sources').join(' ') || "'none'"}`,
        "object-src 'none'", "base-uri 'self'", "form-action 'self'", `frame-ancestors ${v.anc === 'self' ? "'self'" : "'none'"}`,
        ...(v.upgrade === 'yes' ? ['upgrade-insecure-requests'] : []), ...(rep ? [`report-uri ${rep}`] : []),
      ]
      const header = v.mode === 'report' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy'
      const policy = d.join('; ')
      const meta = d.filter((x) => !/^(frame-ancestors|report-uri)/.test(x)).join('; ')
      const text = [`# The policy`, policy, '', '# Nginx', `add_header ${header} "${policy}" always;`, '', '# Apache', `Header always set ${header} "${policy}"`, '', '# Express', `res.setHeader('${header}', "${policy}")`, '', '# As a meta tag (frame-ancestors and report-uri are ignored here)', `<meta http-equiv="${header}" content="${xml(meta)}">`].join('\n')
      return { text, hint: 'Start in report-only mode and watch the browser console for blocked items, then switch to enforce. Inline scripts need a nonce or hash, which this does not add, so scripts written directly in your HTML will be blocked.' }
    },
  },

  'security-headers-generator': {
    static: true,
    fields: [
      S('target', 'Where will you add them?', [['nginx', 'Nginx'], ['apache', 'Apache (.htaccess)'], ['express', 'Express (helmet)'], ['netlify', 'Netlify or Cloudflare Pages (_headers)']]),
      YN('hsts', 'Force https (HSTS)', 'yes'), N('age', 'HSTS lasts for (days)', 365, { when: (v) => v.hsts === 'yes' }), YN('sub', 'HSTS covers subdomains too', 'no', { when: (v) => v.hsts === 'yes' }),
      YN('nosniff', 'Stop MIME sniffing', 'yes'),
      S('frame', 'Clickjacking protection', [['DENY', 'Never allow framing'], ['SAMEORIGIN', 'Allow your own site to frame it'], ['none', 'Do not set it']]),
      S('ref', 'Referrer policy', [['strict-origin-when-cross-origin', 'strict-origin-when-cross-origin (recommended)'], ['no-referrer', 'no-referrer'], ['same-origin', 'same-origin'], ['origin', 'origin']]),
      YN('perm', 'Switch off camera, microphone and location', 'yes'), YN('coop', 'Isolate the window (COOP same-origin)', 'no'),
    ],
    generate: (v) => {
      const age = Math.floor(+v.age) * 86400
      if (v.hsts === 'yes' && !(age >= 86400 && age <= 63072000)) throw new Error('HSTS should last between 1 and 730 days.')
      const H = []
      if (v.hsts === 'yes') H.push(['Strict-Transport-Security', `max-age=${age}${v.sub === 'yes' ? '; includeSubDomains' : ''}`])
      if (v.nosniff === 'yes') H.push(['X-Content-Type-Options', 'nosniff'])
      if (v.frame !== 'none') H.push(['X-Frame-Options', v.frame])
      H.push(['Referrer-Policy', v.ref])
      if (v.perm === 'yes') H.push(['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'])
      if (v.coop === 'yes') H.push(['Cross-Origin-Opener-Policy', 'same-origin'])
      let text
      if (v.target === 'nginx') text = `# Inside your server { } block\n${H.map(([k, x]) => `add_header ${k} "${x}" always;`).join('\n')}`
      else if (v.target === 'apache') text = `<IfModule mod_headers.c>\n${H.map(([k, x]) => `    Header always set ${k} "${x}"`).join('\n')}\n</IfModule>`
      else if (v.target === 'netlify') text = `/*\n${H.map(([k, x]) => `  ${k}: ${x}`).join('\n')}`
      else {
        const opts = []
        if (v.hsts === 'yes') opts.push(`    hsts: { maxAge: ${age}, includeSubDomains: ${v.sub === 'yes'} },`)
        if (v.nosniff === 'no') opts.push('    noSniff: false,')
        opts.push(v.frame === 'none' ? '    frameguard: false,' : `    frameguard: { action: '${v.frame.toLowerCase()}' },`)
        opts.push(`    referrerPolicy: { policy: '${v.ref}' },`)
        if (v.coop === 'no') opts.push('    crossOriginOpenerPolicy: false,')
        text = `import helmet from 'helmet'\n\napp.use(helmet({\n${opts.join('\n')}\n}))\n${v.perm === 'yes' ? "\n// helmet does not set Permissions-Policy, so add it yourself\napp.use((req, res, next) => {\n  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')\n  next()\n})\n" : ''}`
      }
      return { text, hint: `${v.target === 'nginx' ? 'In Nginx, add_header lines in a location block replace the ones from the server block, so repeat them there. ' : ''}HSTS tells browsers to use only https for that long, so make sure https works everywhere before you turn it on. Test the result at securityheaders.com. A Content-Security-Policy is the other big one, and has its own generator.` }
    },
  },

  'rss-feed-generator': {
    static: true,
    fields: [
      T('title', 'Feed title', 'My Blog'), T('site', 'Website address', 'https://example.com'), T('feed', 'Address of this feed file', 'https://example.com/feed.xml'),
      T('desc', 'Feed description', 'Notes on building things for the web'), T('lang', 'Language code', 'en'),
      A('items', 'Posts, one per line:  Title | Link | Summary | Date', 'Hello world | https://example.com/hello | My first post | 2026-12-01\nSecond post | https://example.com/second | More thoughts | 2026-12-08'),
    ],
    generate: (v) => {
      const url = (x, w) => { const t = one(x); if (!/^https?:\/\/[^\s<>"]+$/i.test(t)) throw new Error(`${w} should start with http:// or https://.`); return t }
      const title = one(v.title), site = url(v.site, 'The website address'), feed = url(v.feed, 'The feed address'), desc = one(v.desc), lang = one(v.lang) || 'en'
      if (!title) throw new Error('Enter a feed title.')
      if (!/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang)) throw new Error('The language code should look like en or en-IN.')
      const rows = v.items.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      if (!rows.length) throw new Error('Add at least one post.')
      if (rows.length > 50) throw new Error('Keep the feed to 50 posts.')
      const items = rows.map((l, i) => {
        const p = l.split('|').map((x) => x.trim())
        if (!p[0] || !p[1]) throw new Error(`Post ${i + 1} needs a title and a link, like: Title | https://example.com/post`)
        const link = url(p[1], `The link on post ${i + 1}`)
        let date = ''
        if (p[3]) { const t = parseDay(p[3], `The date on post ${i + 1}`); date = new Date(t).toUTCString() }
        return ['    <item>', `      <title>${xml(p[0])}</title>`, `      <link>${xml(link)}</link>`, `      <guid isPermaLink="true">${xml(link)}</guid>`, ...(p[2] ? [`      <description>${xml(p[2])}</description>`] : []), ...(date ? [`      <pubDate>${date}</pubDate>`] : []), '    </item>'].join('\n')
      })
      const text = ['<?xml version="1.0" encoding="UTF-8"?>', '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">', '  <channel>', `    <title>${xml(title)}</title>`, `    <link>${xml(site)}</link>`, `    <description>${xml(desc || title)}</description>`, `    <language>${lang}</language>`, `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`, `    <atom:link href="${xml(feed)}" rel="self" type="application/rss+xml" />`, ...items, '  </channel>', '</rss>'].join('\n')
      return { text, hint: `Save as feed.xml at the address you gave, then add <link rel="alternate" type="application/rss+xml" title="${xml(title)}" href="${xml(feed)}"> inside your page's <head> so readers can find it. Check it with a feed validator before you share it.` }
    },
  },

  'dockerignore-generator': {
    static: true,
    fields: [
      S('stack', 'Project type', [['node', 'Node.js'], ['python', 'Python'], ['java', 'Java (Maven or Gradle)'], ['go', 'Go'], ['php', 'PHP (Composer)'], ['generic', 'Anything else']]),
      YN('env', 'Keep .env files out of the image', 'yes'), YN('docs', 'Skip docs and tests', 'no'), YN('git', 'Skip .git and editor folders', 'yes'),
    ],
    generate: (v) => {
      const stack = { node: ['node_modules', 'npm-debug.log', 'yarn-error.log', 'dist', 'build', 'coverage', '.next', '.nuxt', '.cache'], python: ['__pycache__', '*.pyc', '*.pyo', '.venv', 'venv', '.pytest_cache', '.mypy_cache', '.ruff_cache', '*.egg-info', 'dist', 'build'], java: ['target', 'build', '.gradle', '*.iml', '*.class', 'out'], go: ['bin', 'tmp', '*.test', '*.out', 'vendor'], php: ['vendor', 'node_modules', 'storage/logs', 'storage/framework/cache'], generic: ['tmp', 'logs', '*.log'] }[v.stack]
      const L = ['# Build output and dependencies (the image installs its own)', ...stack]
      if (v.env === 'yes') L.push('', '# Secrets', '.env', '.env.*', '!.env.example', '*.pem', '*.key')
      if (v.git === 'yes') L.push('', '# Repository and editor files', '.git', '.gitignore', '.github', '.vscode', '.idea', '.DS_Store')
      if (v.docs === 'yes') L.push('', '# Docs and tests', '*.md', 'docs', 'test', 'tests', '__tests__', '*.spec.*', '*.test.*')
      L.push('', '# Docker files themselves', 'Dockerfile*', 'docker-compose*.yml', 'compose*.yaml', '.dockerignore')
      return { text: L.join('\n') + '\n', hint: `Save as .dockerignore next to your Dockerfile. A smaller build context means faster builds and no secrets baked into layers.${v.stack === 'go' ? ' Remove vendor if you build with vendored modules.' : ''}${v.docs === 'yes' && v.stack === 'node' ? ' Do not ignore README.md if your build or package.json reads it.' : ''}` }
    },
  },

  'readme-generator': {
    static: true,
    fields: [
      T('name', 'Project name', 'my-project'), T('tag', 'One-line description', 'A small tool that does one thing well.'),
      T('demo', 'Live demo link (optional)', ''), YN('shot', 'Leave a spot for a screenshot', 'yes'),
      A('features', 'Features, one per line', 'Fast and lightweight\nWorks offline\nNo account needed'),
      T('stack', 'Built with (comma separated)', 'React, Node.js, MongoDB'),
      A('install', 'Install steps (commands, one per line)', 'git clone https://github.com/you/my-project.git\ncd my-project\nnpm install'),
      A('usage', 'How to run or use it (commands, one per line)', 'npm run dev'),
      S('lic', 'License', [['MIT', 'MIT'], ['ISC', 'ISC'], ['Apache-2.0', 'Apache 2.0'], ['none', 'Leave it out']]), T('author', 'Your name', ''), T('link', 'Your link (optional)', ''),
      YN('contrib', 'Add a Contributing section', 'yes'),
    ],
    generate: (v) => {
      const name = one(v.name)
      if (!name) throw new Error('Enter the project name.')
      const demo = one(v.demo), link = one(v.link)
      if (demo && !/^https?:\/\/\S+$/i.test(demo)) throw new Error('The demo link should start with http:// or https://.')
      if (link && !/^https?:\/\/\S+$/i.test(link)) throw new Error('Your link should start with http:// or https://.')
      const rows = (x) => x.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      const L = [`# ${name}`, '', one(v.tag)]
      if (v.lic !== 'none') L.push('', `![License: ${v.lic}](https://img.shields.io/badge/license-${encodeURIComponent(v.lic).replace(/-/g, '--')}-blue.svg)`)
      if (demo) L.push('', `**Live demo:** ${demo}`)
      if (v.shot === 'yes') L.push('', '![Screenshot](docs/screenshot.png)')
      const f = rows(v.features)
      if (f.length) L.push('', '## Features', '', ...f.map((x) => `- ${x}`))
      const st = one(v.stack).split(',').map((x) => x.trim()).filter(Boolean)
      if (st.length) L.push('', '## Built with', '', ...st.map((x) => `- ${x}`))
      const ins = rows(v.install), use = rows(v.usage)
      if (ins.length) L.push('', '## Getting started', '', '```bash', ...ins, '```')
      if (use.length) L.push('', '## Usage', '', '```bash', ...use, '```')
      if (v.contrib === 'yes') L.push('', '## Contributing', '', 'Pull requests are welcome. For big changes, please open an issue first to talk about what you would like to change.')
      if (v.lic !== 'none') L.push('', '## License', '', `Released under the ${v.lic} license.`)
      if (one(v.author)) L.push('', '## Author', '', link ? `[${one(v.author)}](${link})` : one(v.author))
      return { text: L.join('\n') + '\n', hint: 'Save as README.md in your project root. Add a real screenshot and check that the commands run on a fresh clone, because those are the two things readers judge first.' }
    },
  },

  'changelog-entry-generator': {
    static: true,
    fields: [
      T('ver', 'Version', '1.2.0'), T('date', 'Release date (YYYY-MM-DD)', today()),
      A('items', 'Changes, one per line, starting with added:, fixed:, changed:, removed:, deprecated: or security:', 'added: Dark mode for the dashboard\nfixed: Crash when the file name has spaces\nchanged: Faster search results'),
      T('repo', 'Repository address (optional)', '', { hint: 'https://github.com/you/project' }), T('prev', 'Previous version (optional)', '', { hint: '1.1.0' }),
    ],
    generate: (v) => {
      const ver = one(v.ver).replace(/^v/i, ''), date = one(v.date), repo = one(v.repo).replace(/\/+$/, ''), prev = one(v.prev).replace(/^v/i, '')
      if (!/^\d+\.\d+\.\d+([-+][\w.-]+)?$/.test(ver)) throw new Error('Version should look like 1.2.0.')
      parseDay(date, 'The release date')
      if (repo && !/^https?:\/\/\S+$/i.test(repo)) throw new Error('The repository address should start with https://.')
      if (prev && !/^\d+\.\d+\.\d+([-+][\w.-]+)?$/.test(prev)) throw new Error('The previous version should look like 1.1.0.')
      const order = ['added', 'changed', 'deprecated', 'removed', 'fixed', 'security'], groups = {}
      v.items.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l, i) => {
        const m = l.match(/^(added|changed|deprecated|removed|fixed|security)\s*:\s*(.+)$/i)
        if (!m) throw new Error(`Line ${i + 1} should start with added:, changed:, deprecated:, removed:, fixed: or security:`)
        ;(groups[m[1].toLowerCase()] ||= []).push(m[2].trim())
      })
      if (!Object.keys(groups).length) throw new Error('Add at least one change.')
      const L = [`## [${ver}] - ${date}`]
      order.filter((k) => groups[k]).forEach((k) => L.push('', `### ${k[0].toUpperCase() + k.slice(1)}`, ...groups[k].map((x) => `- ${x}`)))
      if (repo) L.push('', `[${ver}]: ${repo}/${prev ? `compare/v${prev}...v${ver}` : `releases/tag/v${ver}`}`)
      return { text: L.join('\n') + '\n', hint: 'Paste this under the heading of your CHANGELOG.md, above the older releases. It follows the Keep a Changelog layout, which newest-first readers expect.' }
    },
  },

  'rent-receipt-generator': {
    static: true,
    fields: [
      T('tenant', 'Tenant name', 'Prahlad Singh'), T('landlord', 'Landlord name', 'Ramesh Kumar'),
      T('pan', 'Landlord PAN (needed if yearly rent is above ₹1 lakh)', ''),
      A('addr', 'Rented property address', 'Flat 402, Green Park Apartments, Sector 21, Gurgaon, Haryana 122001'),
      N('rent', 'Monthly rent (₹)', 15000),
      T('from', 'First month (YYYY-MM)', '2026-04'), T('to', 'Last month (YYYY-MM)', '2027-03'),
      N('day', 'Day of the month rent is paid', 1),
      S('mode', 'Paid by', [['bank transfer', 'Bank transfer'], ['UPI', 'UPI'], ['cheque', 'Cheque'], ['cash', 'Cash']]),
    ],
    generate: (v) => {
      const tenant = one(v.tenant), landlord = one(v.landlord), pan = one(v.pan).toUpperCase(), addr = one(v.addr), rent = Math.round(+v.rent), day = Math.floor(+v.day)
      if (!tenant || !landlord) throw new Error('Enter the tenant and landlord names.')
      if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) throw new Error('A PAN is 5 letters, 4 digits, then 1 letter.')
      if (!addr) throw new Error('Enter the property address.')
      if (!(rent > 0)) throw new Error('Enter the monthly rent.')
      if (!(day >= 1 && day <= 28)) throw new Error('Pick a payment day from 1 to 28.')
      const ym = (s, w) => { const m = one(s).match(/^(\d{4})-(\d{2})$/); if (!m || +m[2] < 1 || +m[2] > 12) throw new Error(`${w} should look like 2026-04.`); return +m[1] * 12 + (+m[2] - 1) }
      const a = ym(v.from, 'The first month'), b = ym(v.to, 'The last month')
      if (b < a) throw new Error('The last month is before the first month.')
      if (b - a + 1 > 12) throw new Error('Make one set of receipts at a time, up to 12 months.')
      const inr = (n) => n.toLocaleString('en-IN')
      const out = []
      for (let m = a, n = 1; m <= b; m++, n++) {
        const y = Math.floor(m / 12), mo = m % 12
        out.push(['RENT RECEIPT', '', `Receipt no.: ${n}`, `Date: ${String(day).padStart(2, '0')} ${MONTHS[mo]} ${y}`, '', `Received a sum of ₹ ${inr(rent)} (Rupees ${indianWords(rent)} Only) from ${tenant} towards the rent of the property at ${addr} for the month of ${MONTHS[mo]} ${y}, paid by ${v.mode}.`, '', `Landlord: ${landlord}`, ...(pan ? [`PAN: ${pan}`] : []), 'Signature: ____________________'].join('\n'))
      }
      return { text: out.join('\n\n' + '-'.repeat(48) + '\n\n'), hint: `${rent * 12 > 100000 && !pan ? 'Your yearly rent is above ₹1,00,000, so employers usually ask for the landlord’s PAN with the receipts. ' : ''}Print each receipt and have the landlord sign it. Check whether your state needs a revenue stamp on cash receipts. This is for HRA proof, and is not legal advice.` }
    },
  },

  'leave-application-generator': {
    static: true,
    fields: [
      S('kind', 'Type of leave', [['sick', 'Sick leave'], ['casual', 'Casual leave'], ['family', 'Family function'], ['personal', 'Personal work'], ['half', 'Half-day leave'], ['earned', 'Earned or annual leave']]),
      S('to', 'Writing to', [['principal', 'School or college (The Principal)'], ['class', 'Class teacher'], ['manager', 'Manager at work'], ['hr', 'HR department']]),
      T('org', 'School, college or company (optional)', ''),
      T('name', 'Your name', 'Aarav Sharma'), T('id', 'Class and roll number, or employee ID (optional)', 'Class 10-B, Roll No. 14'),
      T('from', 'From (YYYY-MM-DD)', '2026-12-14'), T('until', 'To (YYYY-MM-DD, same day for one day)', '2026-12-16'),
      T('reason', 'Reason as a full sentence (optional, or we write a standard one)', '', { hint: 'I have a dental appointment' }),
      S('hi', 'Greeting', [['Respected Sir/Madam', 'Respected Sir/Madam'], ['Dear Sir/Madam', 'Dear Sir/Madam'], ['Dear Ma’am', 'Dear Ma’am'], ['Dear Sir', 'Dear Sir']]),
    ],
    generate: (v) => {
      const name = one(v.name)
      if (!name) throw new Error('Enter your name.')
      const a = parseDay(v.from, 'The start date'), b = parseDay(v.until, 'The end date')
      if (b < a) throw new Error('The end date is before the start date.')
      const days = Math.round((b - a) / 86400000) + 1, half = v.kind === 'half'
      const when = half ? `on ${longDate(a)}` : days === 1 ? `on ${longDate(a)}` : `from ${longDate(a)} to ${longDate(b)}`
      const span = half ? 'half a day' : days === 1 ? '1 day' : `${days} days`
      const name2 = { sick: 'sick leave', casual: 'casual leave', family: 'leave for a family function', personal: 'leave for personal work', half: 'half-day leave', earned: 'earned leave' }[v.kind]
      const std = { sick: 'I am not keeping well and have been advised rest by the doctor', casual: 'I have some urgent work at home that needs my attention', family: 'I need to attend a family function', personal: 'I have some important personal work to attend to', half: 'I have an urgent errand that I must attend to', earned: 'I would like to take a short break to spend time with my family' }[v.kind]
      const reason = one(v.reason) || std
      const org = one(v.org), toLine = { principal: 'The Principal', class: 'The Class Teacher', manager: 'The Manager', hr: 'The HR Manager' }[v.to]
      const school = v.to === 'principal' || v.to === 'class'
      const close = school ? 'I will complete the work I miss as soon as I return. I would be grateful if you could grant me leave for this period.' : 'I will make sure my pending work is handled before I leave and will catch up on my return. I request you to kindly approve my leave.'
      const L = ['To,', toLine, ...(org ? [org] : []), '', `Date: ${longDate(Date.now())}`, '', `Subject: Application for ${name2} ${when}`, '', `${v.hi},`, '', `I am writing to request ${name2} ${when}${days > 1 && !half ? ` (${span})` : ''}. ${reason.replace(/^./, (c) => c.toUpperCase()).replace(/\.?$/, '.')}`, '', close, '', 'Thank you for your understanding.', '', 'Yours sincerely,', name, ...(one(v.id) ? [one(v.id)] : [])]
      return { text: L.join('\n'), hint: 'Read it once and adjust the greeting and reason to suit the person you are writing to. For a medical leave of several days, keep the doctor’s certificate ready, because many schools and offices ask for it.' }
    },
  },
}
