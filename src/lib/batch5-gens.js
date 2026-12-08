// Batch 5: config generators (all static). Merged into `gens` by gens.js.
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const N = (key, label, def = '', extra = {}) => ({ key, label, type: 'number', def: String(def), ...extra })
const S = (key, label, choices, def, extra = {}) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0], ...extra })
const A = (key, label, def = '', extra = {}) => ({ key, label, type: 'textarea', def, ...extra })
const host = (s) => s.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '')
const dom = (s, what) => { const h = host(s); if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(h)) throw new Error(`Enter ${what} like example.com.`); return h }
const re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const gens5 = {
  'htaccess-redirect-generator': {
    static: true,
    fields: [
      S('kind', 'Redirect type', [['https', 'HTTP to HTTPS'], ['www', 'non-www to www'], ['nowww', 'www to non-www'], ['page', 'One page to another'], ['domain', 'Old domain to new domain']]),
      S('code', 'Status code', [['301', '301 Permanent (SEO moves)'], ['302', '302 Temporary']]),
      T('domain', 'Your domain', 'example.com', { when: (v) => ['www', 'nowww'].includes(v.kind) }),
      T('from', 'Old path (starting with /)', '/old-page', { when: (v) => v.kind === 'page' }),
      T('to', 'New path or full URL', '/new-page', { when: (v) => v.kind === 'page' }),
      T('old', 'Old domain', 'old-site.com', { when: (v) => v.kind === 'domain' }),
      T('new', 'New domain', 'new-site.com', { when: (v) => v.kind === 'domain' }),
    ],
    generate: (v) => {
      const c = v.code
      let r
      if (v.kind === 'https') r = ['RewriteEngine On', 'RewriteCond %{HTTPS} off', `RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=${c}]`]
      else if (v.kind === 'www') { const d = dom(v.domain, 'your domain').replace(/^www\./, ''); r = ['RewriteEngine On', `RewriteCond %{HTTP_HOST} ^${re(d)}$ [NC]`, `RewriteRule ^(.*)$ https://www.${d}/$1 [L,R=${c}]`] }
      else if (v.kind === 'nowww') { const d = dom(v.domain, 'your domain').replace(/^www\./, ''); r = ['RewriteEngine On', `RewriteCond %{HTTP_HOST} ^www\\.${re(d)}$ [NC]`, `RewriteRule ^(.*)$ https://${d}/$1 [L,R=${c}]`] }
      else if (v.kind === 'page') {
        if (!v.from.startsWith('/')) throw new Error('The old path must start with /, like /old-page.')
        if (!v.to.trim()) throw new Error('Enter where the page should go.')
        r = [`Redirect ${c} ${v.from.trim()} ${v.to.trim()}`]
      } else { const o = dom(v.old, 'the old domain').replace(/^www\./, ''), n = dom(v.new, 'the new domain'); r = ['RewriteEngine On', `RewriteCond %{HTTP_HOST} ^(www\\.)?${re(o)}$ [NC]`, `RewriteRule ^(.*)$ https://${n}/$1 [L,R=${c}]`] }
      return { text: r.join('\n'), hint: 'Put this in the .htaccess file in your site’s root folder. It needs Apache with mod_rewrite turned on. Test with a 302 first, because browsers cache 301s hard.' }
    },
  },

  'systemd-service-generator': {
    static: true,
    fields: [
      T('name', 'Service name', 'myapp'), T('desc', 'Description', 'My Node.js app'),
      T('exec', 'Start command (full path)', '/usr/bin/node /var/www/myapp/server.js'), T('dir', 'Working directory', '/var/www/myapp'),
      T('user', 'Run as user', 'www-data'), S('restart', 'Restart', [['on-failure', 'On failure'], ['always', 'Always'], ['no', 'Never']]),
      A('env', 'Environment variables (one KEY=value per line)', 'NODE_ENV=production\nPORT=3000'),
    ],
    generate: (v) => {
      const name = v.name.trim().replace(/\.service$/, '')
      if (!/^[a-z0-9@._-]+$/i.test(name)) throw new Error('Use letters, numbers, dots, dashes or underscores in the service name.')
      if (!v.exec.trim().startsWith('/')) throw new Error('Start with the full path to the program, like /usr/bin/node.')
      const env = v.env.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
      const bad = env.find((x) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(x)); if (bad) throw new Error(`“${bad}” should look like KEY=value.`)
      const unit = ['[Unit]', `Description=${v.desc.trim() || name}`, 'After=network.target', '', '[Service]', 'Type=simple', v.user.trim() ? `User=${v.user.trim()}` : false, v.dir.trim() ? `WorkingDirectory=${v.dir.trim()}` : false, ...env.map((e) => `Environment="${e}"`), `ExecStart=${v.exec.trim()}`, `Restart=${v.restart}`, v.restart !== 'no' ? 'RestartSec=5' : false, '', '[Install]', 'WantedBy=multi-user.target'].filter((x) => x !== false)
      return { text: [`# /etc/systemd/system/${name}.service`, ...unit, '', '# Then run:', 'sudo systemctl daemon-reload', `sudo systemctl enable --now ${name}`, `sudo systemctl status ${name}`, `journalctl -u ${name} -f`].join('\n'), hint: 'Save the unit file, then run the commands under “Then run”. Secrets are better kept in an EnvironmentFile than in the unit itself.' }
    },
  },

  'pm2-ecosystem-generator': {
    static: true,
    fields: [
      T('name', 'App name', 'api'), T('script', 'Script to run', 'server.js'), T('cwd', 'Working directory (optional)', '/var/www/api'),
      S('mode', 'Mode', [['fork', 'Fork (one process)'], ['cluster', 'Cluster (use every CPU core)']]), N('inst', 'Cluster instances (0 or max = all cores)', 'max', { type: 'text', when: (v) => v.mode === 'cluster' }),
      T('mem', 'Restart above memory (like 300M, optional)', '300M'), S('watch', 'Watch files and restart', [['false', 'No'], ['true', 'Yes (development)']]),
      A('env', 'Environment variables (KEY=value per line)', 'NODE_ENV=production\nPORT=5000'),
    ],
    generate: (v) => {
      if (!v.name.trim() || !v.script.trim()) throw new Error('Enter an app name and a script.')
      const env = v.env.split(/\r?\n/).map((x) => x.trim()).filter(Boolean), pairs = env.map((e) => { const i = e.indexOf('='); if (i < 1) throw new Error(`“${e}” should look like KEY=value.`); return [e.slice(0, i), e.slice(i + 1)] })
      if (v.mem.trim() && !/^\d+[KMG]$/i.test(v.mem.trim())) throw new Error('Memory looks like 300M or 1G.')
      const q = JSON.stringify, inst = String(v.inst).trim(), n = inst === '' || inst === '0' || inst.toLowerCase() === 'max' ? q('max') : +inst
      if (typeof n === 'number' && !(n > 0)) throw new Error('Instances must be a number, or max.')
      const l = [`    name: ${q(v.name.trim())},`, `    script: ${q(v.script.trim())},`, v.cwd.trim() && `    cwd: ${q(v.cwd.trim())},`, v.mode === 'cluster' ? `    exec_mode: 'cluster',\n    instances: ${n},` : `    exec_mode: 'fork',`, v.mem.trim() && `    max_memory_restart: ${q(v.mem.trim().toUpperCase())},`, `    watch: ${v.watch},`, pairs.length && `    env: {\n${pairs.map(([k, x]) => `      ${k}: ${q(x)},`).join('\n')}\n    },`].filter(Boolean)
      return { text: `module.exports = {\n  apps: [\n    {\n${l.join('\n').replace(/^/gm, '  ')}\n    },\n  ],\n}\n\n// Save as ecosystem.config.cjs, then:\n//   pm2 start ecosystem.config.cjs\n//   pm2 save && pm2 startup`, hint: 'Cluster mode needs an app that does not keep state in memory, because each core runs its own copy.' }
    },
  },

  'cors-headers-generator': {
    static: true,
    fields: [
      S('target', 'Server', [['express', 'Express (cors package)'], ['nginx', 'nginx'], ['apache', 'Apache .htaccess']]),
      T('origin', 'Allowed origin (https://app.example.com, or * for any)', 'https://app.example.com'),
      T('methods', 'Allowed methods', 'GET, POST, PUT, DELETE, OPTIONS'), T('headers', 'Allowed headers', 'Content-Type, Authorization'),
      S('cred', 'Allow cookies and auth headers', [['no', 'No'], ['yes', 'Yes (credentials)']]), N('age', 'Cache preflight (seconds)', 86400),
    ],
    generate: (v) => {
      const o = v.origin.trim(); if (!/^\*$|^https?:\/\/[^\s/]+$/i.test(o)) throw new Error('Origin looks like https://app.example.com, with no path, or just *.')
      if (o === '*' && v.cred === 'yes') throw new Error('Browsers refuse * together with credentials. Name the exact origin instead.')
      const m = v.methods.split(',').map((x) => x.trim().toUpperCase()).filter(Boolean).join(', '), h = v.headers.split(',').map((x) => x.trim()).filter(Boolean).join(', '), age = Math.max(0, Math.floor(+v.age || 0)), cr = v.cred === 'yes'
      if (!m) throw new Error('Enter at least one method.')
      let t
      if (v.target === 'express') t = [`const cors = require('cors')`, '', 'app.use(cors({', `  origin: ${JSON.stringify(o === '*' ? '*' : o)},`, `  methods: ${JSON.stringify(m.split(', '))},`, h && `  allowedHeaders: ${JSON.stringify(h.split(', '))},`, cr && '  credentials: true,', `  maxAge: ${age},`, '}))'].filter(Boolean).join('\n')
      else if (v.target === 'nginx') t = [`add_header Access-Control-Allow-Origin "${o}" always;`, `add_header Access-Control-Allow-Methods "${m}" always;`, h && `add_header Access-Control-Allow-Headers "${h}" always;`, cr && 'add_header Access-Control-Allow-Credentials "true" always;', `add_header Access-Control-Max-Age ${age} always;`, o !== '*' && 'add_header Vary "Origin" always;', '', '# Answer preflight requests:', 'if ($request_method = OPTIONS) { return 204; }'].filter((x) => x !== false).join('\n')
      else t = ['<IfModule mod_headers.c>', `  Header always set Access-Control-Allow-Origin "${o}"`, `  Header always set Access-Control-Allow-Methods "${m}"`, h && `  Header always set Access-Control-Allow-Headers "${h}"`, cr && '  Header always set Access-Control-Allow-Credentials "true"', `  Header always set Access-Control-Max-Age "${age}"`, '</IfModule>'].filter(Boolean).join('\n')
      return { text: t, hint: 'Allow only the origins you trust. In nginx, add_header inside a location block replaces ones set in the server block, so repeat what you need there.' }
    },
  },

  'mongodb-objectid-generator': {
    fields: [N('n', 'How many (1 to 100)', 5), S('fmt', 'Format', [['plain', 'One per line'], ['js', 'ObjectId("…") per line'], ['json', 'JSON array']])],
    generate: (v) => {
      const n = Math.min(100, Math.max(1, Math.floor(+v.n || 1))), ts = Math.floor(Date.now() / 1000), rnd = new Uint8Array(8); crypto.getRandomValues(rnd)
      const hx = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join(''), p = (x, w) => x.toString(16).padStart(w, '0')
      let ctr = (rnd[5] << 16) | (rnd[6] << 8) | rnd[7]; const mid = hx(rnd.slice(0, 5)), ids = []
      for (let i = 0; i < n; i++) ids.push(p(ts, 8) + mid + p((ctr + i) & 0xffffff, 6))
      const text = v.fmt === 'js' ? ids.map((x) => `ObjectId("${x}")`).join('\n') : v.fmt === 'json' ? JSON.stringify(ids, null, 2) : ids.join('\n')
      return { text, hint: 'Built like real ObjectIds: 4 bytes of time, 5 random bytes, 3 bytes of counter. Click Generate again for a new set.' }
    },
  },
}
