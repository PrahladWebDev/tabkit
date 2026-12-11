// Batch 8: server, repo and sharing generators (all static). Merged into `gens` by gens.js.
const N = (key, label, def = '', extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const S = (key, label, choices, def, extra = {}) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0], ...extra })
const A = (key, label, def = '', extra = {}) => ({ key, label, type: 'textarea', def, ...extra })
const YN = (key, label, def = 'yes', extra = {}) => S(key, label, [['yes', 'Yes'], ['no', 'No']], def, extra)
const one = (s) => String(s).replace(/[\r\n]+/g, ' ').trim()
const port = (x, what) => { const n = Math.floor(+x); if (!(n >= 1 && n <= 65535)) throw new Error(`${what} must be a number from 1 to 65535.`); return n }
const J = JSON.stringify
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/
const sqlStr = (s) => `'${String(s).replace(/'/g, "''")}'`

const ZONES = [['UTC', 'UTC'], ['Asia/Kolkata', 'India (IST)'], ['America/New_York', 'New York'], ['Europe/London', 'London'], ['Asia/Dubai', 'Dubai'], ['Asia/Singapore', 'Singapore'], ['Australia/Sydney', 'Sydney'], ['floating', 'No time zone (same clock time for everyone)']]
const pad2 = (n) => String(n).padStart(2, '0')
const parseWhen = (s, what, dateOnly) => {
  const m = one(s).match(dateOnly ? /^(\d{4})-(\d{2})-(\d{2})$/ : /^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/)
  if (!m) throw new Error(`${what} should look like ${dateOnly ? '2026-12-25' : '2026-12-25 18:30'}.`)
  const [y, mo, d, h = 0, mi = 0] = m.slice(1).map(Number)
  const t = new Date(Date.UTC(y, mo - 1, d, h, mi))
  if (t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d || h > 23 || mi > 59) throw new Error(`${what} is not a real date and time.`)
  return Date.UTC(y, mo - 1, d, h, mi)
}
const fmtDay = (ms) => { const d = new Date(ms); return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` }
const fmtDT = (ms) => { const d = new Date(ms); return `${fmtDay(ms)}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}00` }
const tzOffset = (tz, ms) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms)).map((x) => [x.type, +x.value]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000
}
const toUtc = (wall, tz) => { let g = wall - tzOffset(tz, wall); g = wall - tzOffset(tz, g); return g }
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const vEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const ident = /^[a-z_][a-z0-9_]*$/

export const gens8 = {
  'postgres-user-script-generator': {
    static: true,
    fields: [
      T('db', 'Database name', 'myapp'), T('user', 'Username', 'appuser'),
      S('pw', 'Password', [['prompt', 'I will set it in psql (safer)'], ['inline', 'Write the one I type below']]),
      T('pass', 'Password to write', '', { when: (v) => v.pw === 'inline' }),
      S('priv', 'Access for this user', [['owner', 'Owner of the database (can create tables)'], ['rw', 'Read and write data'], ['ro', 'Read only']]),
      YN('create', 'Create the database too', 'yes'), T('host', 'Server for the connection string', 'localhost:5432'),
    ],
    generate: (v) => {
      const db = one(v.db), user = one(v.user), host = one(v.host)
      if (!ident.test(db)) throw new Error('The database name must be lowercase letters, numbers and underscores, starting with a letter.')
      if (!ident.test(user)) throw new Error('The username must be lowercase letters, numbers and underscores, starting with a letter.')
      if (!host || /\s/.test(host)) throw new Error('Enter the server, like localhost:5432.')
      if (v.pw === 'inline' && !v.pass) throw new Error('Type the password to write, or choose to set it in psql.')
      const L = ['-- Run in psql as a superuser:  sudo -u postgres psql']
      L.push(v.pw === 'inline' ? `CREATE ROLE ${user} WITH LOGIN PASSWORD ${sqlStr(v.pass)};` : `CREATE ROLE ${user} WITH LOGIN;\n\\password ${user}`)
      if (v.create === 'yes') L.push(`CREATE DATABASE ${db}${v.priv === 'owner' ? ` OWNER ${user}` : ''};`)
      L.push(`REVOKE ALL ON DATABASE ${db} FROM PUBLIC;`, `GRANT CONNECT ON DATABASE ${db} TO ${user};`, `\\c ${db}`)
      if (v.priv === 'rw' || v.priv === 'ro') {
        const p = v.priv === 'rw' ? 'SELECT, INSERT, UPDATE, DELETE' : 'SELECT'
        L.push(`GRANT USAGE ON SCHEMA public TO ${user};`, `GRANT ${p} ON ALL TABLES IN SCHEMA public TO ${user};`)
        if (v.priv === 'rw') L.push(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${user};`)
        L.push(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ${p} ON TABLES TO ${user};`)
        if (v.priv === 'rw') L.push(`ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${user};`)
      }
      L.push('', '-- Connection string for your app:', `-- postgres://${user}:${v.pw === 'inline' ? encodeURIComponent(v.pass) : 'YOUR_PASSWORD'}@${host}/${db}`)
      return { text: L.join('\n'), hint: 'The default privileges only cover tables created later by the role you run this as. If a different role creates your tables, add FOR ROLE that_role to those lines. Also check that pg_hba.conf lets this user connect from where your app runs.' }
    },
  },

  'redis-conf-generator': {
    static: true,
    fields: [
      T('bind', 'Listen on address', '127.0.0.1'), N('port', 'Port', 6379),
      T('pass', 'Password (strongly recommended)', ''),
      T('mem', 'Memory limit', '256mb'),
      S('policy', 'When memory is full', [['allkeys-lru', 'Remove the least recently used keys (cache)'], ['allkeys-lfu', 'Remove the least frequently used keys (cache)'], ['volatile-lru', 'Remove only keys that have an expiry'], ['noeviction', 'Refuse new writes (queues, job data)']]),
      S('persist', 'Save data to disk', [['none', 'No, a pure cache'], ['rdb', 'Snapshots every so often'], ['aof', 'Log every write (safer)'], ['both', 'Both']], 'rdb'),
    ],
    generate: (v) => {
      const bind = one(v.bind), p = port(v.port, 'The port'), pass = one(v.pass), mem = one(v.mem)
      if (!/^[0-9a-f.:\s-]+$/i.test(bind) || !bind) throw new Error('Enter an IP address to listen on, like 127.0.0.1.')
      if (!/^\d+(b|kb|mb|gb)?$/i.test(mem)) throw new Error('The memory limit should look like 256mb or 1gb.')
      if (/\s/.test(pass)) throw new Error('The password cannot contain spaces.')
      const L = ['# Save as /etc/redis/redis.conf (or add to it)', `bind ${bind}`, `port ${p}`, 'protected-mode yes']
      L.push(pass ? `requirepass ${pass}` : '# requirepass is not set. Anyone who can reach the port can use Redis.')
      L.push('', `maxmemory ${mem}`, `maxmemory-policy ${v.policy}`, '')
      if (v.persist === 'rdb' || v.persist === 'both') L.push('save 900 1', 'save 300 10', 'save 60 10000')
      else L.push('save ""')
      if (v.persist === 'aof' || v.persist === 'both') L.push('appendonly yes', 'appendfsync everysec')
      else L.push('appendonly no')
      L.push('', '# Apply it', '# sudo systemctl restart redis-server', `# redis-cli -p ${p}${pass ? ' -a YOUR_PASSWORD' : ''} ping`)
      return { text: L.join('\n'), hint: 'Never open Redis to the internet. Keep it on 127.0.0.1 or a private network, and add a firewall rule too. Redis may be called redis.service instead of redis-server on some systems.' }
    },
  },

  'backup-script-generator': {
    static: true,
    fields: [
      S('kind', 'What to back up', [['dir', 'A folder (tar.gz)'], ['mongo', 'MongoDB database'], ['pg', 'PostgreSQL database'], ['mysql', 'MySQL / MariaDB database']]),
      T('src', 'Folder to back up', '/var/www/myapp', { when: (v) => v.kind === 'dir' }),
      T('uri', 'MongoDB connection string', 'mongodb://127.0.0.1:27017/myapp', { when: (v) => v.kind === 'mongo' }),
      T('db', 'Database name', 'myapp', { when: (v) => v.kind === 'pg' || v.kind === 'mysql' }),
      T('dbuser', 'Database user', 'backup', { when: (v) => v.kind === 'pg' || v.kind === 'mysql' }),
      T('dir', 'Save backups in', '/var/backups/myapp'), N('keep', 'Keep backups for (days)', 7),
      T('name', 'File name prefix', 'myapp'),
      T('remote', 'Also copy to another server (optional)', '', { hint: 'user@host:/backups/' }),
    ],
    generate: (v) => {
      const dir = one(v.dir).replace(/\/+$/, ''), name = one(v.name), keep = Math.floor(+v.keep), remote = one(v.remote)
      const safe = (x, w) => { if (!/^[\w ./:@+-]+$/.test(x)) throw new Error(`${w} can only use letters, numbers, spaces and . / _ - : @ +`); return x }
      if (!dir.startsWith('/')) throw new Error('The backup folder must be a full path starting with /.')
      safe(dir, 'The backup folder')
      if (!/^[\w-]+$/.test(name)) throw new Error('The file name prefix can use letters, numbers, dashes and underscores.')
      if (!(keep >= 1 && keep <= 3650)) throw new Error('Keep backups for between 1 and 3650 days.')
      if (remote) safe(remote, 'The remote destination')
      const L = ['#!/usr/bin/env bash', 'set -euo pipefail', '', `BACKUP_DIR="${dir}"`, `KEEP_DAYS=${keep}`, 'STAMP="$(date +%F_%H%M)"', 'mkdir -p "$BACKUP_DIR"', '']
      let file
      if (v.kind === 'dir') {
        const src = safe(one(v.src).replace(/\/+$/, ''), 'The folder'), ok = src.startsWith('/')
        if (!ok) throw new Error('The folder to back up must be a full path starting with /.')
        file = `$BACKUP_DIR/${name}_$STAMP.tar.gz`
        L.push(`tar -czf "${file}" -C "$(dirname "${src}")" "$(basename "${src}")"`)
      } else if (v.kind === 'mongo') {
        const uri = one(v.uri)
        if (!/^mongodb(\+srv)?:\/\/[^\s"$`\\]+$/.test(uri)) throw new Error('Enter a connection string that starts with mongodb:// and has no spaces or quotes.')
        file = `$BACKUP_DIR/${name}_$STAMP.archive`
        L.push(`mongodump --uri="${uri}" --archive="${file}" --gzip`)
      } else {
        const db = one(v.db), u = one(v.dbuser)
        if (!/^[\w.-]+$/.test(db) || !/^[\w.-]+$/.test(u)) throw new Error('The database name and user can use letters, numbers, dots, dashes and underscores.')
        file = `$BACKUP_DIR/${name}_$STAMP.sql.gz`
        L.push(v.kind === 'pg' ? `# Set PGPASSWORD, or use a ~/.pgpass file, so this runs without asking\npg_dump -U ${u} -h 127.0.0.1 ${db} | gzip > "${file}"` : `# Keep the password in ~/.my.cnf so it is not in this script\nmysqldump --single-transaction -u ${u} ${db} | gzip > "${file}"`)
      }
      L.push(`chmod 600 "${file}"`)
      if (remote) L.push('', `rsync -az "${file}" "${remote}"`)
      L.push('', '# Delete old backups', `find "$BACKUP_DIR" -type f -name "${name}_*" -mtime +"$KEEP_DAYS" -delete`, '', `echo "Backup finished: ${file}"`)
      const text = [...L, '', '# ---- Install ----', `# sudo cp backup.sh /usr/local/bin/backup-${name}.sh && sudo chmod +x /usr/local/bin/backup-${name}.sh`, '# Run it every night at 2 am (crontab -e):', `# 0 2 * * * /usr/local/bin/backup-${name}.sh >> /var/log/backup-${name}.log 2>&1`].join('\n')
      return { text, hint: 'Test it once by hand, then try restoring from the backup, because an untested backup is only a hope. Backups on the same server will not help if the server is lost, so copy them somewhere else too.' }
    },
  },

  'logrotate-config-generator': {
    static: true,
    fields: [
      T('path', 'Log files', '/var/log/myapp/*.log'), T('file', 'Name for this config', 'myapp'),
      S('freq', 'Rotate', [['daily', 'Every day'], ['weekly', 'Every week'], ['monthly', 'Every month']]),
      N('rotate', 'Keep this many old logs', 14), T('maxsize', 'Also rotate when a log passes this size (optional)', '', { hint: '100M' }),
      YN('compress', 'Compress old logs', 'yes'),
      S('how', 'How to start a fresh log', [['trunc', 'Copy and empty the file (works for any app)'], ['create', 'Move it and create a new one (app must reopen it)']]),
      T('owner', 'New log owner and group (move and create only)', 'www-data adm', { when: (v) => v.how === 'create' }),
      T('post', 'Command to run after rotating (optional)', '', { hint: 'systemctl reload nginx' }),
    ],
    generate: (v) => {
      const path = one(v.path), file = one(v.file), rot = Math.floor(+v.rotate), max = one(v.maxsize), post = one(v.post)
      if (!path.startsWith('/') || /[\s{}"]/.test(path)) throw new Error('Enter a full log path starting with /, with no spaces. Wildcards like *.log are fine.')
      if (!/^[\w.-]+$/.test(file)) throw new Error('The config name can use letters, numbers, dots, dashes and underscores.')
      if (!(rot >= 1 && rot <= 1000)) throw new Error('Keep between 1 and 1000 old logs.')
      if (max && !/^\d+[kMG]?$/.test(max)) throw new Error('The size should look like 100M or 500k.')
      const L = [`${path} {`, `    ${v.freq}`, `    rotate ${rot}`, ...(max ? [`    maxsize ${max}`] : []), ...(v.compress === 'yes' ? ['    compress', '    delaycompress'] : []), '    missingok', '    notifempty']
      if (v.how === 'trunc') L.push('    copytruncate')
      else {
        const o = one(v.owner).split(/\s+/)
        if (o.length !== 2 || o.some((x) => !/^[\w.-]+$/.test(x))) throw new Error('Enter the owner and group, like www-data adm.')
        L.push(`    create 0640 ${o[0]} ${o[1]}`)
      }
      if (post) L.push('    sharedscripts', '    postrotate', `        ${post}`, '    endscript')
      L.push('}')
      return { text: `# Save as /etc/logrotate.d/${file}\n${L.join('\n')}\n\n# Test without changing anything:\n# sudo logrotate -d /etc/logrotate.d/${file}\n# Force a rotation now:\n# sudo logrotate -f /etc/logrotate.d/${file}`, hint: 'Copy and empty can lose a few lines written at the very moment of rotation. Prefer move and create if your app can reopen its log, which is what the after-rotate command is for.' }
    },
  },

  'github-issue-template-generator': {
    static: true,
    fields: [
      S('kind', 'Template for', [['bug', 'Bug reports'], ['feature', 'Feature requests']]),
      T('title', 'Title starts with', '[Bug]: '), T('labels', 'Labels (comma separated)', 'bug'), T('assign', 'Assign to (optional)', ''),
      YN('env', 'Ask for version and environment', 'yes', { when: (v) => v.kind === 'bug' }),
      YN('browser', 'Ask which browser', 'no', { when: (v) => v.kind === 'bug' }),
      YN('logs', 'Ask for logs or error output', 'yes', { when: (v) => v.kind === 'bug' }),
      YN('check', 'Ask them to confirm they searched first', 'yes'),
    ],
    generate: (v) => {
      const bug = v.kind === 'bug'
      const titleRaw = String(v.title).replace(/[\r\n]+/g, ' ').trimStart(), title = !bug && /^\[Bug\]:\s*$/.test(titleRaw) ? '[Feature]: ' : titleRaw
      const labelRaw = !bug && one(v.labels) === 'bug' ? 'enhancement' : v.labels
      const labels = one(labelRaw).split(',').map((x) => x.trim()).filter(Boolean), as = one(v.assign).split(',').map((x) => x.trim().replace(/^@/, '')).filter(Boolean)
      if (as.some((x) => !/^[A-Za-z0-9-]+$/.test(x))) throw new Error('GitHub usernames use letters, numbers and dashes.')
      const ta = (id, label, desc, ph, req = true, render) => ['  - type: textarea', `    id: ${id}`, '    attributes:', `      label: ${J(label)}`, `      description: ${J(desc)}`, ...(ph ? [`      placeholder: ${J(ph)}`] : []), ...(render ? [`      render: ${render}`] : []), ...(req ? ['    validations:', '      required: true'] : [])]
      const body = [['  - type: markdown', '    attributes:', '      value: |', bug ? '        Thanks for taking the time to report a bug. The more detail you give, the faster we can fix it.' : '        Thanks for the idea. Tell us the problem first, then what you would like to see.']]
      if (bug) {
        body.push(ta('what-happened', 'What happened?', 'Also tell us what you expected to happen.', 'Tell us what you see.'))
        body.push(ta('steps', 'Steps to reproduce', 'How can we see the problem ourselves?', '1. Go to…\n2. Click on…\n3. See the error', true))
        if (v.env === 'yes') body.push(['  - type: input', '    id: version', '    attributes:', '      label: Version', '      description: Which version are you running?', '      placeholder: 1.2.3', '    validations:', '      required: true'])
        if (v.browser === 'yes') body.push(['  - type: dropdown', '    id: browsers', '    attributes:', '      label: Which browsers do you see it in?', '      multiple: true', '      options:', '        - Chrome', '        - Firefox', '        - Safari', '        - Edge', '        - Other'])
        if (v.logs === 'yes') body.push(ta('logs', 'Logs or error output', 'Paste anything relevant. It is formatted as code for you.', '', false, 'shell'))
      } else {
        body.push(ta('problem', 'What problem does this solve?', 'Who is affected, and what is hard today?', 'I find it hard when…'))
        body.push(ta('solution', 'What would you like to see?', 'Describe the solution you have in mind.', ''))
        body.push(ta('alternatives', 'Alternatives you considered', 'Other ways to solve it, or workarounds you use.', '', false))
      }
      if (v.check === 'yes') body.push(['  - type: checkboxes', '    id: terms', '    attributes:', '      label: Before you submit', '      options:', '        - label: I searched the existing issues and could not find this one', '          required: true'])
      const head = [`name: ${bug ? 'Bug report' : 'Feature request'}`, `description: ${bug ? 'Report something that is not working' : 'Suggest an idea for this project'}`, `title: ${J(title)}`, ...(labels.length ? [`labels: [${labels.map((x) => J(x)).join(', ')}]`] : []), ...(as.length ? [`assignees: [${as.map((x) => J(x)).join(', ')}]`] : []), 'body:']
      return { text: [...head, ...body.flat()].join('\n') + '\n', hint: `Save as .github/ISSUE_TEMPLATE/${bug ? 'bug_report' : 'feature_request'}.yml in your repo. Labels you list must already exist, or GitHub ignores them.` }
    },
  },

  'vcard-generator': {
    static: true,
    fields: [
      T('first', 'First name', 'Ada'), T('last', 'Last name', 'Lovelace'),
      T('org', 'Company', ''), T('title', 'Job title', ''),
      T('tel', 'Mobile number', '+91 98765 43210'), T('tel2', 'Work number (optional)', ''),
      T('email', 'Email', 'ada@example.com'), T('url', 'Website (optional)', ''),
      T('street', 'Street (optional)', ''), T('city', 'City (optional)', ''), T('state', 'State (optional)', ''), T('zip', 'Postal code (optional)', ''), T('country', 'Country (optional)', ''),
      A('note', 'Note (optional)', ''),
    ],
    generate: (v) => {
      const first = one(v.first), last = one(v.last), org = one(v.org)
      if (!first && !last && !org) throw new Error('Enter a name or a company.')
      const tel = (x) => { const t = one(x); if (t && !/^[+\d\s().-]{5,}$/.test(t)) throw new Error('Phone numbers can use digits, spaces, + ( ) . and -.'); return t }
      const email = one(v.email), url = one(v.url)
      if (email && !EMAIL.test(email)) throw new Error('That email address does not look right.')
      if (url && !/^https?:\/\/\S+$/i.test(url)) throw new Error('The website should start with http:// or https://.')
      const L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(last)};${vEsc(first)};;;`, `FN:${vEsc([first, last].filter(Boolean).join(' ') || org)}`]
      if (org) L.push(`ORG:${vEsc(org)}`)
      if (one(v.title)) L.push(`TITLE:${vEsc(one(v.title))}`)
      if (tel(v.tel)) L.push(`TEL;TYPE=CELL:${tel(v.tel)}`)
      if (tel(v.tel2)) L.push(`TEL;TYPE=WORK,VOICE:${tel(v.tel2)}`)
      if (email) L.push(`EMAIL;TYPE=INTERNET:${email}`)
      if (url) L.push(`URL:${url}`)
      const adr = [one(v.street), one(v.city), one(v.state), one(v.zip), one(v.country)]
      if (adr.some(Boolean)) L.push(`ADR;TYPE=WORK:;;${adr.map(vEsc).join(';')}`)
      if (v.note.trim()) L.push(`NOTE:${vEsc(v.note.trim())}`)
      L.push('END:VCARD')
      return { text: L.join('\r\n') + '\r\n', hint: 'Copy this into a text file and save it as contact.vcf. Opening the file adds the contact on iPhone, Android and most email apps. You can also put the text inside a QR code.' }
    },
  },

  'mailto-link-generator': {
    static: true,
    fields: [
      T('to', 'To', 'hello@example.com'), T('cc', 'Cc (optional)', ''), T('bcc', 'Bcc (optional)', ''),
      T('subject', 'Subject', 'Question about your service'),
      A('body', 'Message (optional)', 'Hi,\n\nI would like to know more about…'),
      T('label', 'Link text for the HTML', 'Email us'),
    ],
    generate: (v) => {
      const list = (x, w) => { const a = one(x).split(/[,;\s]+/).filter(Boolean); if (a.some((e) => !EMAIL.test(e))) throw new Error(`${w} has an address that does not look right.`); return a }
      const to = list(v.to, 'The To field'), cc = list(v.cc, 'The Cc field'), bcc = list(v.bcc, 'The Bcc field')
      if (!to.length && !cc.length && !bcc.length) throw new Error('Add at least one email address.')
      const enc = (s) => encodeURIComponent(s).replace(/%40/g, '@')
      const q = []
      if (cc.length) q.push(`cc=${enc(cc.join(','))}`)
      if (bcc.length) q.push(`bcc=${enc(bcc.join(','))}`)
      if (one(v.subject)) q.push(`subject=${encodeURIComponent(one(v.subject))}`)
      if (v.body.trim()) q.push(`body=${encodeURIComponent(v.body.trim().replace(/\r?\n/g, '\r\n'))}`)
      const href = `mailto:${to.map(enc).join(',')}${q.length ? '?' + q.join('&') : ''}`
      return { text: `${href}\n\n<a href="${attr(href)}">${attr(one(v.label) || 'Email us')}</a>`, hint: 'Opens the visitor’s email app with everything filled in. Putting an address on a public page can attract spam, so consider a contact form for busy sites.' }
    },
  },

  'google-calendar-link-generator': {
    static: true,
    fields: [
      T('title', 'Event title', 'Webinar: Getting started'),
      YN('allday', 'All-day event', 'no'),
      T('start', 'Starts (YYYY-MM-DD HH:MM, or just the date if all-day)', '2026-12-25 18:30'),
      T('end', 'Ends (optional)', ''),
      S('tz', 'Time zone', ZONES, 'Asia/Kolkata', { when: (v) => v.allday !== 'yes' }),
      T('loc', 'Location or meeting link (optional)', ''), A('desc', 'Description (optional)', ''),
      T('label', 'Link text for the HTML', 'Add to Google Calendar'),
    ],
    generate: (v) => {
      const title = one(v.title)
      if (!title) throw new Error('Enter an event title.')
      let dates, ctz = ''
      if (v.allday === 'yes') {
        const s = parseWhen(v.start, 'The start date', true), e = one(v.end) ? parseWhen(v.end, 'The end date', true) : s
        if (e < s) throw new Error('The end date is before the start date.')
        dates = `${fmtDay(s)}/${fmtDay(e + 86400000)}`
      } else {
        const s = parseWhen(v.start, 'The start time'), e = one(v.end) ? parseWhen(v.end, 'The end time') : s + 3600000
        if (e <= s) throw new Error('The end time must be after the start.')
        if (v.tz === 'UTC') dates = `${fmtDT(s)}Z/${fmtDT(e)}Z`
        else if (v.tz === 'floating') dates = `${fmtDT(s)}/${fmtDT(e)}`
        else { dates = `${fmtDT(toUtc(s, v.tz))}Z/${fmtDT(toUtc(e, v.tz))}Z`; ctz = v.tz }
      }
      const q = [`action=TEMPLATE`, `text=${encodeURIComponent(title)}`, `dates=${dates}`]
      if (v.desc.trim()) q.push(`details=${encodeURIComponent(v.desc.trim())}`)
      if (one(v.loc)) q.push(`location=${encodeURIComponent(one(v.loc))}`)
      if (ctz) q.push(`ctz=${encodeURIComponent(ctz)}`)
      const href = `https://calendar.google.com/calendar/render?${q.join('&')}`
      return { text: `${href}\n\n<a href="${attr(href)}" target="_blank" rel="noopener">${attr(one(v.label) || 'Add to Google Calendar')}</a>`, hint: 'Anyone who clicks the link sees the event ready to save in their own Google Calendar, in their own time zone. It only opens a draft, so it never adds anything without their say-so.' }
    },
  },
}
