// Batch 7: more developer, server and productivity generators (all static). Merged into `gens` by gens.js.
const N = (key, label, def = '', extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const S = (key, label, choices, def, extra = {}) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0], ...extra })
const A = (key, label, def = '', extra = {}) => ({ key, label, type: 'textarea', def, ...extra })
const YN = (key, label, def = 'yes', extra = {}) => S(key, label, [['yes', 'Yes'], ['no', 'No']], def, extra)
const one = (s) => String(s).replace(/[\r\n]+/g, ' ').trim()
const port = (x, what) => { const n = Math.floor(+x); if (!(n >= 1 && n <= 65535)) throw new Error(`${what} must be a number from 1 to 65535.`); return n }
const sh = (s) => `"${String(s).replace(/(["\\$`])/g, '\\$1')}"`
const J = JSON.stringify

// ---- iCalendar helpers ----
const ZONES = [['UTC', 'UTC'], ['Asia/Kolkata', 'India (IST)'], ['America/New_York', 'New York'], ['Europe/London', 'London'], ['Asia/Dubai', 'Dubai'], ['Asia/Singapore', 'Singapore'], ['Australia/Sydney', 'Sydney'], ['floating', 'No time zone (same clock time for everyone)']]
const tzOffset = (tz, ms) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms)).map((x) => [x.type, +x.value]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000
}
const parseWhen = (s, what, dateOnly) => {
  const m = one(s).match(dateOnly ? /^(\d{4})-(\d{2})-(\d{2})$/ : /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/)
  if (!m) throw new Error(`${what} should look like ${dateOnly ? '2026-12-25' : '2026-12-25 18:30'}.`)
  const [y, mo, d, h = 0, mi = 0] = m.slice(1).map(Number)
  const t = new Date(Date.UTC(y, mo - 1, d, h, mi))
  if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d || h > 23 || mi > 59) throw new Error(`${what} is not a real date and time.`)
  return Date.UTC(y, mo - 1, d, h, mi)
}
const pad2 = (n) => String(n).padStart(2, '0')
const icsDate = (ms) => { const d = new Date(ms); return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` }
const icsDateTime = (ms) => { const d = new Date(ms); return `${icsDate(ms)}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}` }
const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const fold = (l) => { const out = []; let rest = l; while (rest.length > 74) { out.push(rest.slice(0, 74)); rest = ' ' + rest.slice(74) } out.push(rest); return out.join('\r\n') }
const toUtc = (wall, tz) => { if (tz === 'floating') return wall; let g = wall - tzOffset(tz, wall); g = wall - tzOffset(tz, g); return g }

const TSBASE = { esModuleInterop: true, skipLibCheck: true, forceConsistentCasingInFileNames: true }

export const gens7 = {
  'mongodb-user-script-generator': {
    static: true,
    fields: [
      S('kind', 'What kind of user?', [['app', 'App user for one database'], ['root', 'Admin user with full access (root)']]),
      T('db', 'Database name', 'myapp', { when: (v) => v.kind === 'app' }),
      T('user', 'Username', 'appuser'),
      S('role', 'Access', [['readWrite', 'Read and write'], ['read', 'Read only'], ['dbAdmin', 'Manage indexes and stats'], ['dbOwner', 'Owner of the database']], 'readWrite', { when: (v) => v.kind === 'app' }),
      S('pw', 'Password', [['prompt', 'Ask for it in the shell (safer)'], ['inline', 'Write the one I type below']]),
      T('pass', 'Password to write', '', { when: (v) => v.pw === 'inline' }),
      T('host', 'Server for the connection string', '127.0.0.1:27017'),
    ],
    generate: (v) => {
      const user = one(v.user), db = v.kind === 'root' ? 'admin' : one(v.db), host = one(v.host)
      if (!/^[\w.-]+$/.test(user)) throw new Error('The username can use letters, numbers, dots, dashes and underscores.')
      if (!/^[\w.-]+$/.test(db)) throw new Error('The database name can use letters, numbers, dots, dashes and underscores.')
      if (!host || /\s/.test(host)) throw new Error('Enter the server, like 127.0.0.1:27017.')
      if (v.pw === 'inline' && !v.pass) throw new Error('Type the password to write, or choose the shell prompt.')
      const pwd = v.pw === 'inline' ? J(v.pass) : 'passwordPrompt()'
      const roles = v.kind === 'root' ? '[{ role: "root", db: "admin" }]' : `[{ role: ${J(v.role)}, db: ${J(db)} }]`
      const uriPw = v.pw === 'inline' ? encodeURIComponent(v.pass) : 'YOUR_PASSWORD'
      const text = [`// Run in mongosh`, `use ${db}`, `db.createUser({`, `  user: ${J(user)},`, `  pwd: ${pwd},`, `  roles: ${roles},`, `})`, '', '// Turn on logins in /etc/mongod.conf, then restart mongod:', '//   security:', '//     authorization: enabled', '', '// Connection string for your app:', `// mongodb://${encodeURIComponent(user)}:${uriPw}@${host}/${v.kind === 'root' ? '' : db}?authSource=${db}`].join('\n')
      return { text, hint: 'Create the first admin user before you enable authorization, or you will be locked out. If your password has special characters, the connection string needs them URL-encoded, which is already done for a typed password.' }
    },
  },

  'mongodump-command-generator': {
    static: true,
    fields: [
      S('act', 'What do you want to do?', [['dump', 'Back up (mongodump)'], ['restore', 'Restore (mongorestore)']]),
      T('uri', 'Connection string', 'mongodb://127.0.0.1:27017'),
      T('db', 'Only this database (optional)', ''),
      T('col', 'Only this collection (optional)', '', { when: (v) => v.act === 'dump' }),
      S('fmt', 'Backup format', [['dir', 'A folder of files'], ['archive', 'One archive file']]),
      T('path', 'Folder or file path', './backup'),
      YN('gz', 'Compress with gzip', 'yes'),
      YN('drop', 'Delete existing collections first', 'no', { when: (v) => v.act === 'restore' }),
    ],
    generate: (v) => {
      const uri = one(v.uri), db = one(v.db), col = one(v.col), path = one(v.path)
      if (!/^mongodb(\+srv)?:\/\//.test(uri)) throw new Error('The connection string should start with mongodb:// or mongodb+srv://.')
      if (!path) throw new Error('Enter a folder or file path.')
      if (col && !db) throw new Error('To back up one collection, also enter its database.')
      const gz = v.gz === 'yes' ? ' --gzip' : ''
      const arc = v.fmt === 'archive' ? path.replace(/\.archive$/, '') + '.archive' : ''
      let cmd
      if (v.act === 'dump') cmd = `mongodump --uri=${sh(uri)}${db ? ` --db=${sh(db)}` : ''}${col ? ` --collection=${sh(col)}` : ''}${arc ? ` --archive=${sh(arc)}` : ` --out=${sh(path)}`}${gz}`
      else cmd = `mongorestore --uri=${sh(uri)}${db ? ` --nsInclude=${sh(db + '.*')}` : ''}${v.drop === 'yes' ? ' --drop' : ''}${gz}${arc ? ` --archive=${sh(arc)}` : ` ${sh(path)}`}`
      return { text: cmd, hint: `These come from the MongoDB Database Tools, which install separately from MongoDB itself.${/mongodb(\+srv)?:\/\/[^/]+\/[^?]+/.test(uri) && db ? ' Your connection string already names a database, so remove the one from the string or the --db flag, because the tools reject both together.' : ''}${v.act === 'dump' ? ' Restoring a gzip backup also needs --gzip.' : ''}` }
    },
  },

  'fail2ban-jail-generator': {
    static: true,
    fields: [
      N('port', 'SSH port', 22), N('retry', 'Failed tries before a ban', 5),
      T('find', 'Within this time', '10m'), T('ban', 'Ban for', '1h'),
      T('ignore', 'Never ban these IPs (optional)', '', { hint: '203.0.113.5 10.0.0.0/8' }),
      YN('nginx', 'Also watch Nginx logins (http-auth)', 'no'),
      YN('rec', 'Ban repeat offenders for a week', 'yes'),
    ],
    generate: (v) => {
      const p = port(v.port, 'The SSH port'), retry = Math.floor(+v.retry)
      if (!(retry >= 1 && retry <= 100)) throw new Error('Failed tries must be between 1 and 100.')
      const tm = (x, w) => { const t = one(x); if (!/^\d+[smhdw]?$/i.test(t)) throw new Error(`${w} should be a time like 10m, 1h or 1d.`); return t }
      const find = tm(v.find, 'The time window'), ban = tm(v.ban, 'The ban time')
      const ign = one(v.ignore).split(/[\s,]+/).filter(Boolean)
      if (ign.some((x) => !/^[0-9a-f.:/]+$/i.test(x))) throw new Error('Never-ban entries must be IP addresses or ranges, separated by spaces.')
      const L = ['[DEFAULT]', `bantime  = ${ban}`, `findtime = ${find}`, `maxretry = ${retry}`, `ignoreip = ${['127.0.0.1/8', '::1', ...ign].join(' ')}`, '', '[sshd]', 'enabled = true', `port    = ${p}`]
      if (v.nginx === 'yes') L.push('', '[nginx-http-auth]', 'enabled = true')
      if (v.rec === 'yes') L.push('', '[recidive]', 'enabled  = true', 'bantime  = 1w', 'findtime = 1d', 'maxretry = 3')
      const text = ['# 1) Install', 'sudo apt install fail2ban', '', '# 2) Save this as /etc/fail2ban/jail.local', ...L, '', '# 3) Start it', 'sudo systemctl enable --now fail2ban', 'sudo systemctl restart fail2ban', '', '# 4) Check it is working', 'sudo fail2ban-client status sshd'].join('\n')
      return { text, hint: 'Add your own IP to the never-ban list so a few typos do not lock you out. Fail2ban slows brute-force attempts but does not replace SSH keys and turning off password logins.' }
    },
  },

  'package-json-generator': {
    static: true,
    fields: [
      T('name', 'Package name', 'my-app'), T('ver', 'Version', '1.0.0'), T('desc', 'Description', ''),
      S('type', 'Module style', [['module', 'ES modules (import)'], ['commonjs', 'CommonJS (require)']]),
      T('main', 'Entry file', 'index.js'),
      S('preset', 'Scripts', [['node', 'Node server (start, dev with nodemon)'], ['vite', 'Vite app (dev, build, preview)'], ['none', 'Just a test placeholder']]),
      S('lic', 'License', [['MIT', 'MIT'], ['ISC', 'ISC'], ['Apache-2.0', 'Apache 2.0'], ['GPL-3.0-only', 'GPL 3.0'], ['UNLICENSED', 'None (private code)']], 'MIT'),
      T('author', 'Author', ''), T('node', 'Node version needed (optional)', '', { hint: '20' }),
      YN('priv', 'Private (never publish to npm)', 'no'),
    ],
    generate: (v) => {
      const name = one(v.name), ver = one(v.ver), main = one(v.main), node = one(v.node)
      if (!/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(name)) throw new Error('Package names are lowercase, with no spaces. Use dashes, like my-app.')
      if (!/^\d+\.\d+\.\d+([-+][\w.-]+)?$/.test(ver)) throw new Error('Version should look like 1.0.0.')
      if (node && !/^\d+(\.\d+){0,2}$/.test(node)) throw new Error('Node version should be a number like 20 or 20.11.')
      if (v.preset !== 'vite' && !main) throw new Error('Enter the entry file, like index.js.')
      const scripts = { node: { start: `node ${main}`, dev: `nodemon ${main}`, test: 'echo "Error: no test specified" && exit 1' }, vite: { dev: 'vite', build: 'vite build', preview: 'vite preview' }, none: { test: 'echo "Error: no test specified" && exit 1' } }[v.preset]
      const o = { name, version: ver }
      if (one(v.desc)) o.description = one(v.desc)
      if (v.preset !== 'vite') o.main = main
      o.type = v.type
      o.scripts = scripts
      if (one(v.author)) o.author = one(v.author)
      o.license = v.lic
      if (v.priv === 'yes' || v.preset === 'vite') o.private = true
      if (node) o.engines = { node: `>=${node}` }
      return { text: J(o, null, 2), hint: `Save as package.json. ${v.preset === 'node' ? 'Run npm install -D nodemon to use the dev script. ' : ''}${v.type === 'module' ? 'ES modules need the .js extension on relative imports in Node. ' : ''}Add dependencies with npm install so they get real version numbers.` }
    },
  },

  'tsconfig-generator': {
    static: true,
    fields: [
      S('preset', 'Project type', [['node', 'Node server'], ['vite', 'React app with Vite'], ['lib', 'Library for npm']]),
      YN('strict', 'Strict type checking', 'yes'),
      T('src', 'Source folder', 'src'), T('out', 'Output folder', 'dist', { when: (v) => v.preset !== 'vite' }),
      YN('alias', 'Add the @/ import shortcut', 'no', { when: (v) => v.preset !== 'node' }),
    ],
    generate: (v) => {
      const src = one(v.src).replace(/\/+$/, ''), out = one(v.out).replace(/\/+$/, '')
      if (!/^[\w./-]+$/.test(src)) throw new Error('Enter the source folder, like src.')
      if (v.preset !== 'vite' && !/^[\w./-]+$/.test(out)) throw new Error('Enter the output folder, like dist.')
      const strict = v.strict === 'yes'
      let co, extra = {}
      if (v.preset === 'node') co = { target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', outDir: out, rootDir: src, strict, ...TSBASE, resolveJsonModule: true, sourceMap: true }
      else if (v.preset === 'vite') co = { target: 'ES2020', useDefineForClassFields: true, lib: ['ES2020', 'DOM', 'DOM.Iterable'], module: 'ESNext', skipLibCheck: true, moduleResolution: 'bundler', allowImportingTsExtensions: true, isolatedModules: true, noEmit: true, jsx: 'react-jsx', strict, noUnusedLocals: strict, noUnusedParameters: strict, noFallthroughCasesInSwitch: true }
      else { co = { target: 'ES2020', module: 'ESNext', moduleResolution: 'bundler', declaration: true, declarationMap: true, sourceMap: true, outDir: out, rootDir: src, strict, ...TSBASE }; extra = { exclude: ['node_modules', out] } }
      if (v.alias === 'yes' && v.preset !== 'node') co.paths = { '@/*': [`./${src}/*`] }
      const text = J({ compilerOptions: co, include: [src], ...extra }, null, 2)
      return { text, hint: v.preset === 'node' ? 'NodeNext means imports between your .ts files need a .js ending when package.json has "type": "module". Run it with tsx, or compile with tsc. ' : v.alias === 'yes' ? 'Vite also needs the same alias in vite.config under resolve.alias, or the @/ imports will fail at build time.' : 'Save as tsconfig.json in your project root.' }
    },
  },

  'webmanifest-generator': {
    static: true,
    fields: [
      T('name', 'App name', 'My App'), T('short', 'Short name (home screen label)', 'MyApp'), T('desc', 'Description', ''),
      T('start', 'Start URL', '/'),
      S('display', 'How it opens', [['standalone', 'Like an app (no browser bar)'], ['fullscreen', 'Fullscreen'], ['minimal-ui', 'With minimal browser controls'], ['browser', 'In a normal browser tab']]),
      S('orient', 'Orientation', [['any', 'Any'], ['portrait', 'Portrait'], ['landscape', 'Landscape']]),
      T('bg', 'Background color', '#ffffff'), T('theme', 'Theme color', '#0f172a'),
      T('icons', 'Folder holding your icons', '/icons/'),
      YN('mask', 'Add a maskable icon', 'yes'),
    ],
    generate: (v) => {
      const name = one(v.name), short = one(v.short), start = one(v.start) || '/', icons = one(v.icons).replace(/\/*$/, '/')
      const col = (x, w) => { const c = one(x); if (!/^#[0-9a-f]{3,8}$/i.test(c)) throw new Error(`${w} should be a hex color like #0f172a.`); return c }
      if (!name) throw new Error('Enter the app name.')
      if (!/^[\w./-]+$/.test(icons)) throw new Error('Enter the icon folder, like /icons/.')
      const m = { name, short_name: short || name.slice(0, 12), ...(one(v.desc) && { description: one(v.desc) }), start_url: start, scope: '/', display: v.display, ...(v.orient !== 'any' && { orientation: v.orient }), background_color: col(v.bg, 'The background color'), theme_color: col(v.theme, 'The theme color'), icons: [{ src: `${icons}icon-192.png`, sizes: '192x192', type: 'image/png' }, { src: `${icons}icon-512.png`, sizes: '512x512', type: 'image/png' }, ...(v.mask === 'yes' ? [{ src: `${icons}maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' }] : [])] }
      const text = `// manifest.webmanifest\n${J(m, null, 2)}\n\n<!-- Add inside <head> -->\n<link rel="manifest" href="/manifest.webmanifest">\n<meta name="theme-color" content="${m.theme_color}">`
      return { text, hint: 'Remove the first comment line when you save the JSON file. You still need to create the icon images at those sizes. Installing as an app also needs HTTPS and, in some browsers, a service worker.' }
    },
  },

  'ical-event-generator': {
    static: true,
    fields: [
      T('title', 'Event title', 'Team meeting'),
      YN('allday', 'All-day event', 'no'),
      T('start', 'Starts (YYYY-MM-DD HH:MM, or just the date if all-day)', '2026-12-25 18:30'),
      T('end', 'Ends (optional)', ''),
      S('tz', 'Time zone', ZONES, 'Asia/Kolkata', { when: (v) => v.allday !== 'yes' }),
      T('loc', 'Location (optional)', ''), A('desc', 'Notes (optional)', ''), T('url', 'Link (optional)', ''),
      S('alarm', 'Reminder', [['none', 'None'], ['10', '10 minutes before'], ['60', '1 hour before'], ['1440', '1 day before']], 'none'),
    ],
    generate: (v) => {
      const title = one(v.title)
      if (!title) throw new Error('Enter an event title.')
      const all = v.allday === 'yes', L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tabkit//Event//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT']
      const uid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}@tabkit`
      L.push(`UID:${uid}`, `DTSTAMP:${icsDateTime(Date.now())}Z`)
      if (all) {
        const s = parseWhen(v.start, 'The start date', true), e = one(v.end) ? parseWhen(v.end, 'The end date', true) : s
        if (e < s) throw new Error('The end date is before the start date.')
        L.push(`DTSTART;VALUE=DATE:${icsDate(s)}`, `DTEND;VALUE=DATE:${icsDate(e + 86400000)}`)
      } else {
        const s = parseWhen(v.start, 'The start time'), e = one(v.end) ? parseWhen(v.end, 'The end time') : s + 3600000
        if (e <= s) throw new Error('The end time must be after the start.')
        const fl = v.tz === 'floating', Z = fl ? '' : 'Z'
        L.push(`DTSTART:${icsDateTime(toUtc(s, v.tz))}${Z}`, `DTEND:${icsDateTime(toUtc(e, v.tz))}${Z}`)
      }
      L.push(`SUMMARY:${icsEsc(title)}`)
      if (one(v.loc)) L.push(`LOCATION:${icsEsc(one(v.loc))}`)
      if (v.desc.trim()) L.push(`DESCRIPTION:${icsEsc(v.desc.trim())}`)
      if (one(v.url)) { if (!/^https?:\/\/\S+$/i.test(one(v.url))) throw new Error('The link should start with http:// or https://.'); L.push(`URL:${one(v.url)}`) }
      if (v.alarm !== 'none') L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(title)}`, `TRIGGER:-PT${v.alarm}M`, 'END:VALARM')
      L.push('END:VEVENT', 'END:VCALENDAR')
      return { text: L.map(fold).join('\r\n') + '\r\n', hint: 'Copy this into a text file and save it as event.ics, then open it to add the event to Google Calendar, Apple Calendar or Outlook. Times are converted so everyone sees the right moment in their own zone.' }
    },
  },
}
