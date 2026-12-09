// Batch 6: developer / DevOps generators (all static). Merged into `gens` by gens.js.
const N = (key, label, def = '', extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const S = (key, label, choices, def, extra = {}) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0], ...extra })
const A = (key, label, def = '', extra = {}) => ({ key, label, type: 'textarea', def, ...extra })
const YN = (key, label, def = 'yes', extra = {}) => S(key, label, [['yes', 'Yes'], ['no', 'No']], def, extra)
const one = (s) => String(s).replace(/[\r\n]+/g, ' ').trim()
const port = (x, what) => { const n = Math.floor(+x); if (!(n >= 1 && n <= 65535)) throw new Error(`${what} must be a number from 1 to 65535.`); return n }
const SEC = (n) => '${{ secrets.' + n + ' }}'

const LICENSES = {
  MIT: (y, h) => `MIT License

Copyright (c) ${y} ${h}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`,
  ISC: (y, h) => `ISC License

Copyright (c) ${y} ${h}

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
`,
  'BSD-2-Clause': (y, h) => `BSD 2-Clause License

Copyright (c) ${y}, ${h}
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
`,
  'BSD-3-Clause': (y, h) => `BSD 3-Clause License

Copyright (c) ${y}, ${h}
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
`,
  Unlicense: () => `This is free and unencumbered software released into the public domain.

Anyone is free to copy, modify, publish, use, compile, sell, or
distribute this software, either in source code form or as a compiled
binary, for any purpose, commercial or non-commercial, and by any
means.

In jurisdictions that recognize copyright laws, the author or authors
of this software dedicate any and all copyright interest in the
software to the public domain. We make this dedication for the benefit
of the public at large and to the detriment of our heirs and
successors. We intend this dedication to be an overt act of
relinquishment in perpetuity of all present and future rights to this
software under copyright law.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS BE LIABLE FOR ANY CLAIM, DAMAGES OR
OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
OTHER DEALINGS IN THE SOFTWARE.

For more information, please refer to <https://unlicense.org>
`,
}

const PKG = { npm: { ci: 'npm ci', prod: 'npm ci --omit=dev', test: 'npm test' }, pnpm: { ci: 'pnpm install --frozen-lockfile', prod: 'pnpm install --prod --frozen-lockfile', test: 'pnpm test' }, yarn: { ci: 'yarn install --frozen-lockfile', prod: 'yarn install --production --frozen-lockfile', test: 'yarn test' } }

export const gens6 = {
  'conventional-commit-generator': {
    static: true,
    fields: [
      S('type', 'Type', [['feat', 'feat: a new feature'], ['fix', 'fix: a bug fix'], ['docs', 'docs: documentation only'], ['style', 'style: formatting, no code change'], ['refactor', 'refactor: neither fix nor feature'], ['perf', 'perf: faster code'], ['test', 'test: add or fix tests'], ['build', 'build: build system or dependencies'], ['ci', 'ci: CI configuration'], ['chore', 'chore: other upkeep'], ['revert', 'revert: undo an earlier commit']]),
      T('scope', 'Scope (optional)', 'auth'),
      T('desc', 'Short description', 'add refresh token rotation'),
      A('body', 'Longer explanation (optional)', ''),
      T('breaking', 'Breaking change (describe it, optional)', ''),
      T('issue', 'Issue reference (optional)', 'Closes #123'),
    ],
    generate: (v) => {
      const desc = one(v.desc).replace(/\.$/, ''), scope = one(v.scope).replace(/[()]/g, '')
      if (!desc) throw new Error('Describe the change in a few words.')
      const br = one(v.breaking), head = `${v.type}${scope ? `(${scope})` : ''}${br ? '!' : ''}: ${desc}`
      const parts = [head]
      if (v.body.trim()) parts.push(v.body.trim())
      const foot = [br && `BREAKING CHANGE: ${br}`, one(v.issue)].filter(Boolean)
      if (foot.length) parts.push(foot.join('\n'))
      const cmd = 'git commit ' + parts.map((p) => `-m '${p.replace(/'/g, "'\\''")}'`).join(' ')
      return { text: `${parts.join('\n\n')}\n\n# Or in one line:\n${cmd}`, hint: head.length > 72 ? `The first line is ${head.length} characters. Aim for 72 or fewer so it reads well in git log.` : `The first line is ${head.length} characters, under the usual 72 limit. Use the imperative: “add”, not “added”.` }
    },
  },

  'docker-compose-generator': {
    static: true,
    fields: [
      T('app', 'App name', 'myapp'), N('port', 'App port inside the container', 5000),
      YN('mongo', 'Add MongoDB'), T('mongoImg', 'MongoDB image', 'mongo:7', { when: (v) => v.mongo === 'yes' }),
      YN('redis', 'Add Redis', 'no'), T('redisImg', 'Redis image', 'redis:7-alpine', { when: (v) => v.redis === 'yes' }),
      YN('pg', 'Add PostgreSQL', 'no'), T('pgImg', 'PostgreSQL image', 'postgres:16-alpine', { when: (v) => v.pg === 'yes' }),
      S('pub', 'Database ports', [['no', 'Keep private (inside Docker only)'], ['yes', 'Open on this machine only (127.0.0.1)']]),
    ],
    generate: (v) => {
      const app = one(v.app).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
      if (!app) throw new Error('Enter an app name.')
      const p = port(v.port, 'The app port'), pub = v.pub === 'yes'
      const env = [], deps = [], vols = [], svc = []
      if (v.mongo === 'yes') {
        env.push(`      - MONGO_URI=mongodb://mongo:27017/${app.replace(/-/g, '_')}`); deps.push('mongo'); vols.push('mongo_data')
        svc.push(['  mongo:', `    image: ${one(v.mongoImg) || 'mongo:7'}`, '    restart: unless-stopped', '    volumes:', '      - mongo_data:/data/db', ...(pub ? ['    ports:', '      - "127.0.0.1:27017:27017"'] : [])].join('\n'))
      }
      if (v.redis === 'yes') {
        env.push('      - REDIS_URL=redis://redis:6379'); deps.push('redis'); vols.push('redis_data')
        svc.push(['  redis:', `    image: ${one(v.redisImg) || 'redis:7-alpine'}`, '    restart: unless-stopped', '    volumes:', '      - redis_data:/data', ...(pub ? ['    ports:', '      - "127.0.0.1:6379:6379"'] : [])].join('\n'))
      }
      if (v.pg === 'yes') {
        env.push(`      - DATABASE_URL=postgres://postgres:\${DB_PASSWORD:-changeme}@postgres:5432/${app.replace(/-/g, '_')}`); deps.push('postgres'); vols.push('pg_data')
        svc.push(['  postgres:', `    image: ${one(v.pgImg) || 'postgres:16-alpine'}`, '    restart: unless-stopped', '    environment:', '      - POSTGRES_PASSWORD=${DB_PASSWORD:-changeme}', `      - POSTGRES_DB=${app.replace(/-/g, '_')}`, '    volumes:', '      - pg_data:/var/lib/postgresql/data', ...(pub ? ['    ports:', '      - "127.0.0.1:5432:5432"'] : [])].join('\n'))
      }
      const appSvc = ['  app:', '    build: .', '    restart: unless-stopped', '    ports:', `      - "${p}:${p}"`, '    env_file:', '      - .env', ...(env.length ? ['    environment:', ...env] : []), ...(deps.length ? ['    depends_on:', ...deps.map((d) => `      - ${d}`)] : [])].join('\n')
      const text = 'services:\n' + [appSvc, ...svc].join('\n\n') + (vols.length ? `\n\nvolumes:\n${vols.map((x) => `  ${x}:`).join('\n')}` : '') + '\n'
      return { text, hint: 'Save as compose.yaml next to your Dockerfile, then run docker compose up -d. The app needs a .env file (an empty one works). The databases have no password set by default, so keep their ports private, and set DB_PASSWORD before real use.' }
    },
  },

  'github-actions-workflow-generator': {
    static: true,
    fields: [
      S('kind', 'What should it do?', [['ci', 'Test and build on every push and pull request'], ['rsync', 'Build, then upload the files to a VPS with rsync'], ['pm2', 'SSH into a VPS, pull the code and restart with PM2']]),
      T('branch', 'Branch', 'main'), T('node', 'Node version', '22'),
      S('pm', 'Package manager', [['npm', 'npm'], ['pnpm', 'pnpm'], ['yarn', 'Yarn']]),
      YN('test', 'Run tests', 'yes', { when: (v) => v.kind === 'ci' }),
      T('build', 'Build script name (from package.json)', 'build', { when: (v) => v.kind !== 'pm2' }),
      T('dist', 'Folder to upload', 'dist', { when: (v) => v.kind === 'rsync' }),
      T('remote', 'Folder on the server', '/var/www/myapp', { when: (v) => v.kind !== 'ci' }),
      T('proc', 'PM2 process name', 'api', { when: (v) => v.kind === 'pm2' }),
    ],
    generate: (v) => {
      const branch = one(v.branch), node = one(v.node), pm = PKG[v.pm], script = one(v.build), remote = one(v.remote).replace(/\/+$/, '')
      if (!/^[\w./-]+$/.test(branch)) throw new Error('Enter a branch name, like main.')
      if (!/^[\w.*-]+$/.test(node)) throw new Error('Enter a Node version, like 22 or 20.11.')
      if (v.kind !== 'pm2' && !/^[\w:.-]+$/.test(script)) throw new Error('Enter the name of your build script, like build.')
      if (v.kind !== 'ci' && !remote.startsWith('/')) throw new Error('The server folder must be a full path starting with /.')
      if (v.kind === 'rsync' && !/^[\w./-]+$/.test(one(v.dist))) throw new Error('Enter the folder to upload, like dist.')
      if (v.kind === 'pm2' && !/^[\w.-]+$/.test(one(v.proc))) throw new Error('PM2 process names use letters, numbers, dots and dashes.')
      const build = `${v.pm} run ${script}`
      const setup = [
        '      - uses: actions/checkout@v4',
        ...(v.pm === 'pnpm' ? ['      - uses: pnpm/action-setup@v4'] : []),
        '      - uses: actions/setup-node@v4', '        with:', `          node-version: ${JSON.stringify(node)}`, `          cache: ${v.pm}`,
      ]
      const ssh = [
        '      - name: Set up SSH', '        env:', `          SSH_KEY: ${SEC('SSH_KEY')}`, `          SSH_HOST: ${SEC('SSH_HOST')}`, '        run: |', '          mkdir -p ~/.ssh', "          printf '%s\\n' \"$SSH_KEY\" > ~/.ssh/id_ed25519", '          chmod 600 ~/.ssh/id_ed25519', '          ssh-keyscan -H "$SSH_HOST" >> ~/.ssh/known_hosts',
      ]
      const deployEnv = ['        env:', `          SSH_USER: ${SEC('SSH_USER')}`, `          SSH_HOST: ${SEC('SSH_HOST')}`]
      let y
      if (v.kind === 'ci') {
        y = ['name: CI', 'on:', '  push:', `    branches: [${branch}]`, '  pull_request:', `    branches: [${branch}]`, '', 'jobs:', '  build:', '    runs-on: ubuntu-latest', '    steps:', ...setup, `      - run: ${pm.ci}`, ...(v.test === 'yes' ? [`      - run: ${pm.test}`] : []), `      - run: ${build}`]
      } else if (v.kind === 'rsync') {
        y = ['name: Deploy', 'on:', '  push:', `    branches: [${branch}]`, '', 'concurrency:', '  group: deploy', '  cancel-in-progress: true', '', 'jobs:', '  deploy:', '    runs-on: ubuntu-latest', '    steps:', ...setup, `      - run: ${pm.ci}`, `      - run: ${build}`, ...ssh, '      - name: Upload build', ...deployEnv, '        run: |', `          rsync -az --delete ${one(v.dist).replace(/\/+$/, '')}/ "$SSH_USER@$SSH_HOST:${remote}/"`]
      } else {
        const cmd = `cd ${remote} && git pull origin ${branch} && ${pm.prod} && pm2 reload ${one(v.proc)}`
        y = ['name: Deploy', 'on:', '  push:', `    branches: [${branch}]`, '', 'concurrency:', '  group: deploy', '  cancel-in-progress: true', '', 'jobs:', '  deploy:', '    runs-on: ubuntu-latest', '    steps:', ...ssh, '      - name: Pull and restart', ...deployEnv, '        run: |', `          ssh "$SSH_USER@$SSH_HOST" ${JSON.stringify(cmd)}`]
      }
      const need = v.kind === 'ci' ? '' : ' Add SSH_HOST, SSH_USER and SSH_KEY (a private key the server accepts) under Settings → Secrets and variables → Actions.'
      return { text: y.join('\n') + '\n', hint: `Save as .github/workflows/${v.kind === 'ci' ? 'ci' : 'deploy'}.yml.${need}${v.pm === 'pnpm' ? ' pnpm/action-setup reads the version from the packageManager field in package.json.' : ''} Check the Marketplace for newer major versions of the actions.` }
    },
  },

  'ssh-config-generator': {
    static: true,
    fields: [
      T('alias', 'Short name for this server', 'myvps'), T('host', 'Server address (IP or domain)', '203.0.113.10'), T('user', 'Username', 'root'), N('port', 'SSH port', 22),
      T('key', 'Private key file', '~/.ssh/id_ed25519'), T('jump', 'Connect through a jump host (optional)', ''),
      YN('keepalive', 'Keep idle connections alive', 'yes'), YN('agent', 'Forward your SSH agent', 'no'),
    ],
    generate: (v) => {
      const alias = one(v.alias), host = one(v.host), user = one(v.user), key = one(v.key), jump = one(v.jump)
      if (!/^[\w.-]+$/.test(alias)) throw new Error('The short name can use letters, numbers, dots, dashes and underscores.')
      if (!host || /\s/.test(host)) throw new Error('Enter the server’s IP address or domain.')
      const p = port(v.port, 'The SSH port')
      const l = [`Host ${alias}`, `    HostName ${host}`, user && `    User ${user}`, p !== 22 && `    Port ${p}`, key && `    IdentityFile ${key}`, key && '    IdentitiesOnly yes', jump && `    ProxyJump ${jump}`, v.keepalive === 'yes' && '    ServerAliveInterval 60', v.keepalive === 'yes' && '    ServerAliveCountMax 3', v.agent === 'yes' && '    ForwardAgent yes'].filter(Boolean)
      const copy = `ssh-copy-id${key ? ` -i ${key}.pub` : ''}${p !== 22 ? ` -p ${p}` : ''} ${user ? user + '@' : ''}${host}`
      return { text: `# Add to ~/.ssh/config\n${l.join('\n')}\n\n# Then connect with:\nssh ${alias}\n\n# First time only, to install your key:\n${copy}`, hint: 'Your SSH config file is ~/.ssh/config (on Windows, C:\\Users\\you\\.ssh\\config). Agent forwarding is off by default for a reason: turn it on only for servers you fully trust.' }
    },
  },

  'ufw-rules-generator': {
    static: true,
    fields: [
      N('ssh', 'SSH port', 22), T('from', 'Only allow SSH from this IP (optional)', '', { hint: '203.0.113.5' }),
      YN('limit', 'Rate-limit SSH to slow brute-force attempts', 'yes'),
      YN('web', 'Allow web traffic (80 and 443)', 'yes'),
      T('extra', 'Other ports to open (comma separated)', '', { hint: '3000/tcp, 51820/udp, 8000:8100/tcp' }),
    ],
    generate: (v) => {
      const sp = port(v.ssh, 'The SSH port'), from = one(v.from)
      if (from && !/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(from)) throw new Error('Enter an IPv4 address like 203.0.113.5, or a range like 203.0.113.0/24.')
      const extra = one(v.extra).split(/[,\s]+/).filter(Boolean).map((x) => {
        const m = x.match(/^(\d{1,5})(?::(\d{1,5}))?(?:\/(tcp|udp))?$/i)
        if (!m || +m[1] < 1 || +m[1] > 65535 || (m[2] && (+m[2] < +m[1] || +m[2] > 65535))) throw new Error(`“${x}” is not a valid port. Try 3000/tcp or 8000:8100/tcp.`)
        if (m[2] && !m[3]) throw new Error(`A port range needs tcp or udp, like ${x}/tcp.`)
        return x.toLowerCase()
      })
      const l = ['sudo ufw default deny incoming', 'sudo ufw default allow outgoing']
      if (from) l.push(`sudo ufw allow from ${from} to any port ${sp} proto tcp`)
      else l.push(`sudo ufw ${v.limit === 'yes' ? 'limit' : 'allow'} ${sp}/tcp`)
      if (v.web === 'yes') l.push('sudo ufw allow 80/tcp', 'sudo ufw allow 443/tcp')
      extra.forEach((x) => l.push(`sudo ufw allow ${x}`))
      l.push('sudo ufw enable', 'sudo ufw status verbose')
      return { text: l.join('\n'), hint: `Run the SSH line before enabling the firewall, or you will lock yourself out. If you changed the SSH port (now ${sp}), make sure sshd is already listening there. Docker publishes ports around ufw, so a container port can stay open even if ufw blocks it.` }
    },
  },

  'license-generator': {
    static: true,
    fields: [
      S('lic', 'License', [['MIT', 'MIT (simple and permissive)'], ['ISC', 'ISC (like MIT, shorter)'], ['BSD-2-Clause', 'BSD 2-Clause'], ['BSD-3-Clause', 'BSD 3-Clause'], ['Unlicense', 'Unlicense (public domain)']]),
      N('year', 'Year', new Date().getFullYear(), { when: (v) => v.lic !== 'Unlicense' }),
      T('holder', 'Your name or company', 'Your Name', { when: (v) => v.lic !== 'Unlicense' }),
    ],
    generate: (v) => {
      const year = one(v.year), holder = one(v.holder)
      if (v.lic !== 'Unlicense') {
        if (!/^\d{4}(\s*[-–]\s*\d{4})?$/.test(year)) throw new Error('Enter a year like 2026, or a range like 2024-2026.')
        if (!holder) throw new Error('Enter the name of the copyright holder.')
      }
      return { text: LICENSES[v.lic](year, holder), hint: `Save as LICENSE in your project root and set "license": "${v.lic}" in package.json. This is a standard text, not legal advice. Pick the license that matches what you want others to be allowed to do.` }
    },
  },

  'css-clamp-generator': {
    static: true,
    fields: [
      T('prop', 'CSS property', 'font-size'),
      N('min', 'Smallest size (px)', 16), N('max', 'Largest size (px)', 28),
      N('minVw', 'Screen width where it starts growing (px)', 320), N('maxVw', 'Screen width where it stops growing (px)', 1280),
      N('base', 'Root font size (px)', 16),
    ],
    generate: (v) => {
      const mn = +v.min, mx = +v.max, a = +v.minVw, b = +v.maxVw, base = +v.base
      if (![mn, mx, a, b, base].every((x) => Number.isFinite(x) && x >= 0) || !(base > 0)) throw new Error('Fill in every field with a positive number.')
      if (!(mx > mn)) throw new Error('The largest size must be bigger than the smallest.')
      if (!(b > a)) throw new Error('The wide screen width must be bigger than the narrow one.')
      const prop = one(v.prop).replace(/;$/, '') || 'font-size'
      if (!/^-{0,2}[a-z][a-z0-9-]*$/i.test(prop)) throw new Error('Enter a CSS property name, like font-size or padding.')
      const slope = (mx - mn) / (b - a), inter = mn - slope * a
      const r = (x) => `${+(x / base).toFixed(4)}rem`
      const val = `clamp(${r(mn)}, ${r(inter)} + ${+(slope * 100).toFixed(4)}vw, ${r(mx)})`
      return { text: `${prop}: ${val};`, hint: `Grows from ${mn}px at ${a}px wide to ${mx}px at ${b}px wide, then stays put. Because it uses rem, it still respects the visitor’s browser font size.` }
    },
  },

  'express-boilerplate-generator': {
    static: true,
    fields: [
      S('mod', 'Module style', [['esm', 'import (ESM)'], ['cjs', 'require (CommonJS)']]),
      YN('mongo', 'MongoDB with Mongoose'), YN('dotenv', 'Read a .env file (dotenv)'), YN('cors', 'CORS'), YN('helmet', 'Security headers (helmet)'), YN('limit', 'Rate limiting'), YN('morgan', 'Request logging (morgan)'),
    ],
    generate: (v) => {
      const esm = v.mod === 'esm', y = (k) => v[k] === 'yes'
      const pkgs = ['express', y('dotenv') && 'dotenv', y('cors') && 'cors', y('helmet') && 'helmet', y('limit') && 'express-rate-limit', y('morgan') && 'morgan', y('mongo') && 'mongoose'].filter(Boolean)
      const imp = (name, from) => (esm ? `import ${name} from '${from}'` : `const ${name} = require('${from}')`)
      const head = [
        y('dotenv') && (esm ? "import 'dotenv/config'" : "require('dotenv').config()"),
        imp('express', 'express'), y('cors') && imp('cors', 'cors'), y('helmet') && imp('helmet', 'helmet'), y('morgan') && imp('morgan', 'morgan'), y('limit') && imp('rateLimit', 'express-rate-limit'), y('mongo') && imp('mongoose', 'mongoose'),
      ].filter(Boolean)
      const use = [
        "app.set('trust proxy', 1) // behind nginx or another proxy",
        y('helmet') && 'app.use(helmet())',
        y('cors') && "app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }))",
        "app.use(express.json({ limit: '1mb' }))",
        y('morgan') && "app.use(morgan('dev'))",
        y('limit') && 'app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }))',
      ].filter(Boolean)
      const start = y('mongo')
        ? ['async function start() {', '  await mongoose.connect(process.env.MONGO_URI)', "  console.log('MongoDB connected')", '  app.listen(PORT, () => console.log(`Listening on ${PORT}`))', '}', 'start().catch((e) => { console.error(e); process.exit(1) })']
        : ['app.listen(PORT, () => console.log(`Listening on ${PORT}`))']
      const env = ['PORT=5000', y('mongo') && 'MONGO_URI=mongodb://127.0.0.1:27017/myapp', y('cors') && 'CORS_ORIGIN=http://localhost:5173'].filter(Boolean)
      const code = [
        `// npm install ${pkgs.join(' ')}`, '', ...head, '', 'const app = express()', 'const PORT = process.env.PORT || 5000', '', ...use, '',
        "app.get('/health', (req, res) => res.json({ ok: true }))", '', '// Mount your routes here', "// app.use('/api/users', usersRouter)", '',
        "app.use((req, res) => res.status(404).json({ message: 'Not found' }))",
        'app.use((err, req, res, next) => {', '  console.error(err)', "  res.status(err.status || 500).json({ message: err.message || 'Server error' })", '})', '', ...start, '',
        '// .env', ...env.map((e) => `// ${e}`),
      ].join('\n')
      return { text: code + '\n', hint: `Save as server.js.${esm ? ' For import syntax, add "type": "module" to package.json.' : ''} This is a starting point: add input validation and authentication before you expose it.` }
    },
  },
}
