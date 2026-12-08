// Batch 3: developer config generators (all static). Merged into `gens` by gens.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def, extra = {}) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0], ...extra })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const YN = (key, label, def = 'yes') => S(key, label, [['yes', 'Yes'], ['no', 'No']], def)
const int = (x, lo, hi, what) => { const n = Number(x); if (!Number.isInteger(n) || n < lo || n > hi) throw new Error(`${what} must be a whole number from ${lo} to ${hi}.`); return n }
const pad = (n) => String(n).padStart(2, '0')

// ---------- .gitignore ----------
const GI = {
  node: ['node_modules/', 'npm-debug.log*', 'yarn-debug.log*', 'yarn-error.log*', 'pnpm-debug.log*', 'dist/', 'build/', 'coverage/', '.cache/', '.parcel-cache/', '.next/', '.nuxt/', '*.tsbuildinfo'],
  python: ['__pycache__/', '*.py[cod]', '*.egg-info/', '.venv/', 'venv/', '.pytest_cache/', '.mypy_cache/', '.coverage', 'htmlcov/', 'build/', 'dist/'],
  java: ['*.class', '*.jar', '*.war', 'target/', '.gradle/', 'build/', 'out/'],
  php: ['/vendor/', 'composer.phar', '.phpunit.result.cache', 'storage/*.key'],
  go: ['*.exe', '*.test', '*.out', '/bin/', '/vendor/'],
  rust: ['/target/', '**/*.rs.bk'],
  expo: ['node_modules/', '.expo/', '.expo-shared/', 'dist/', 'web-build/', '*.jks', '*.p8', '*.p12', '*.key', '*.mobileprovision', '*.orig.*', '# Generated native folders. Remove these two lines if you commit them.', '/ios', '/android'],
  dotnet: ['bin/', 'obj/', '*.user', '*.suo', '.vs/'],
}
const GI_NAME = { node: 'Node.js / React / Vite', python: 'Python', java: 'Java (Maven / Gradle)', php: 'PHP / Composer', go: 'Go', rust: 'Rust', expo: 'Expo / React Native', dotnet: '.NET' }

// ---------- nginx ----------
const GZIP = ['gzip on;', 'gzip_vary on;', 'gzip_min_length 1024;', 'gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;']

export const gens3 = {
  'gitignore-generator': {
    static: true,
    fields: [S('stack', 'Project type', Object.entries(GI_NAME)), YN('os', 'Ignore operating system files'), YN('ide', 'Ignore editor folders'), YN('env', 'Ignore .env files'), YN('logs', 'Ignore log files')],
    generate: (v) => {
      const sec = (title, list) => [`# ${title}`, ...list, '']
      const out = [...sec(GI_NAME[v.stack], GI[v.stack])]
      if (v.env === 'yes') out.push(...sec('Environment files', ['.env', '.env.*', '!.env.example']))
      if (v.logs === 'yes') out.push(...sec('Logs', ['*.log', 'logs/']))
      if (v.os === 'yes') out.push(...sec('Operating system', ['.DS_Store', 'Thumbs.db', 'Desktop.ini', '*~']))
      if (v.ide === 'yes') out.push(...sec('Editors', ['.idea/', '.vscode/', '*.swp', '*.swo']))
      return { text: out.join('\n').trim() + '\n', hint: 'Save as .gitignore in the root of your repository. Files already tracked by Git stay tracked until you run git rm --cached on them.' }
    },
  },

  'cron-expression-generator': {
    static: true,
    fields: [
      S('f', 'Run', [['min', 'Every few minutes'], ['hour', 'Every hour'], ['day', 'Every day'], ['week', 'Every week'], ['month', 'Every month'], ['weekdays', 'Every weekday (Monday to Friday)']], 'day'),
      N('n', 'Every how many minutes', 15, { when: (v) => v.f === 'min' }),
      N('h', 'At hour (0 to 23)', 9, { when: (v) => ['day', 'week', 'month', 'weekdays'].includes(v.f) }),
      N('m', 'At minute (0 to 59)', 0, { when: (v) => v.f !== 'min' }),
      S('dow', 'On day of week', [['0', 'Sunday'], ['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday']], '1', { when: (v) => v.f === 'week' }),
      N('dom', 'On day of month (1 to 31)', 1, { when: (v) => v.f === 'month' }),
    ],
    generate: (v) => {
      let expr, say
      const hh = () => int(v.h, 0, 23, 'The hour'), mm = () => int(v.m, 0, 59, 'The minute'), at = () => `${pad(hh())}:${pad(mm())}`
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      if (v.f === 'min') { const n = int(v.n, 1, 59, 'The interval'); expr = n === 1 ? '* * * * *' : `*/${n} * * * *`; say = n === 1 ? 'Every minute' : `Every ${n} minutes` }
      else if (v.f === 'hour') { expr = `${mm()} * * * *`; say = `At minute ${mm()} of every hour` }
      else if (v.f === 'day') { expr = `${mm()} ${hh()} * * *`; say = `Every day at ${at()}` }
      else if (v.f === 'week') { expr = `${mm()} ${hh()} * * ${v.dow}`; say = `Every ${days[+v.dow]} at ${at()}` }
      else if (v.f === 'weekdays') { expr = `${mm()} ${hh()} * * 1-5`; say = `Monday to Friday at ${at()}` }
      else { const d = int(v.dom, 1, 31, 'The day of the month'); expr = `${mm()} ${hh()} ${d} * *`; say = `On day ${d} of every month at ${at()}` }
      return { text: [expr, '', `# ${say}`, `${expr} /path/to/your-command >> /var/log/job.log 2>&1`].join('\n'), hint: `Add the last line with crontab -e. Times use the server’s time zone.${v.f === 'month' && +v.dom > 28 ? ' Months with fewer days skip this run.' : ''}` }
    },
  },

  'nginx-config-generator': {
    static: true,
    fields: [
      T('domain', 'Domain', 'example.com'),
      S('mode', 'Site type', [['spa', 'Static site or SPA (a Vite or React build)'], ['proxy', 'Reverse proxy to a Node.js app']]),
      T('root', 'Web root', '/var/www/example', { when: (v) => v.mode === 'spa' }),
      N('port', 'App port', 3000, { when: (v) => v.mode === 'proxy' }),
      S('www', 'www version', [['redirect', 'Redirect www to the main domain'], ['none', 'Do not handle www']]),
      S('ssl', 'HTTPS', [['before', 'Not yet (run certbot after this)'], ['after', 'Certificates already issued by certbot']]),
      YN('gzip', 'Turn on gzip'),
      N('size', 'Max upload size (MB)', 10),
    ],
    generate: (v) => {
      const d = v.domain.trim().toLowerCase()
      if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(d)) throw new Error('Enter a domain like example.com, without https:// or www.')
      const size = int(v.size, 1, 10000, 'The upload size'), port = int(v.port, 1, 65535, 'The port')
      if (v.mode === 'spa' && !/^\/[\w./-]+$/.test(v.root)) throw new Error('Enter the web root as a path, like /var/www/example.')
      const https = v.ssl === 'after', www = v.www === 'redirect', out = []
      const names = www ? `${d} www.${d}` : d
      const cert = ['    ssl_certificate /etc/letsencrypt/live/' + d + '/fullchain.pem;', '    ssl_certificate_key /etc/letsencrypt/live/' + d + '/privkey.pem;', '    include /etc/letsencrypt/options-ssl-nginx.conf;', '    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;']
      if (v.mode === 'proxy') out.push('map $http_upgrade $connection_upgrade {', '    default upgrade;', "    ''      close;", '}', '')
      const body = []
      body.push(`    client_max_body_size ${size}m;`)
      if (v.gzip === 'yes') body.push('', ...GZIP.map((l) => '    ' + l))
      if (v.mode === 'spa') body.push('', `    root ${v.root};`, '    index index.html;', '', '    location / {', '        try_files $uri $uri/ /index.html;', '    }', '', '    location ~* \\.(?:css|js|woff2?|svg|png|jpe?g|webp|gif|ico)$ {', '        expires 30d;', '        add_header Cache-Control "public, immutable";', '    }')
      else body.push('', '    location / {', `        proxy_pass http://127.0.0.1:${port};`, '        proxy_http_version 1.1;', '        proxy_set_header Host $host;', '        proxy_set_header X-Real-IP $remote_addr;', '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;', '        proxy_set_header X-Forwarded-Proto $scheme;', '        proxy_set_header Upgrade $http_upgrade;', '        proxy_set_header Connection $connection_upgrade;', '    }')
      if (!https) out.push('server {', '    listen 80;', '    listen [::]:80;', `    server_name ${names};`, ...body, '}')
      else {
        out.push('server {', '    listen 80;', '    listen [::]:80;', `    server_name ${names};`, '    return 301 https://' + d + '$request_uri;', '}', '')
        if (www) out.push('server {', '    listen 443 ssl;', '    listen [::]:443 ssl;', `    server_name www.${d};`, ...cert, `    return 301 https://${d}$request_uri;`, '}', '')
        out.push('server {', '    listen 443 ssl;', '    listen [::]:443 ssl;', `    server_name ${d};`, ...cert, ...body, '}')
      }
      const steps = https ? `sudo nginx -t && sudo systemctl reload nginx` : `sudo nginx -t && sudo systemctl reload nginx\nsudo certbot --nginx -d ${d}${www ? ` -d www.${d}` : ''}`
      return { text: out.join('\n') + '\n', hint: `Save as /etc/nginx/sites-available/${d}, link it into sites-enabled, then run: ${steps.replace(/\n/g, '  then  ')}` }
    },
  },

  'dockerfile-generator': {
    static: true,
    fields: [
      S('t', 'Project', [['node', 'Node.js app'], ['python', 'Python app'], ['static', 'Static site (Vite or React build served by nginx)']]),
      T('ver', 'Runtime version', '20', { when: (v) => v.t !== 'static' }),
      T('entry', 'Start file', 'server.js', { when: (v) => v.t !== 'static' }),
      N('port', 'Port the app listens on', 3000, { when: (v) => v.t !== 'static' }),
    ],
    generate: (v) => {
      const ver = v.ver.trim() || (v.t === 'python' ? '3.12' : '20'), entry = v.entry.trim() || (v.t === 'python' ? 'app.py' : 'server.js')
      const port = int(v.port, 1, 65535, 'The port')
      if (!/^[\w.-]+$/.test(ver)) throw new Error('Use a version like 20 or 3.12.')
      if (!/^[\w./-]+$/.test(entry)) throw new Error('Enter a start file like server.js.')
      let df
      if (v.t === 'node') df = ['FROM node:' + ver + '-alpine', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci --omit=dev', 'COPY . .', 'ENV NODE_ENV=production', `EXPOSE ${port}`, `CMD ["node", "${entry}"]`]
      else if (v.t === 'python') df = ['FROM python:' + ver + '-slim', 'WORKDIR /app', 'ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1', 'COPY requirements.txt ./', 'RUN pip install --no-cache-dir -r requirements.txt', 'COPY . .', `EXPOSE ${port}`, `CMD ["python", "${entry}"]`]
      else df = ['FROM node:20-alpine AS build', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'RUN npm run build', '', 'FROM nginx:alpine', 'COPY --from=build /app/dist /usr/share/nginx/html', 'EXPOSE 80', 'CMD ["nginx", "-g", "daemon off;"]']
      const ign = ['node_modules', '.git', 'dist', '.env', '.env.*', 'Dockerfile', '.dockerignore', ...(v.t === 'python' ? ['__pycache__', '.venv'] : [])]
      return { text: ['# Dockerfile', ...df, '', '# .dockerignore', ...ign].join('\n') + '\n', hint: v.t === 'static' ? 'Build with docker build -t site . and run with docker run -p 8080:80 site. Single-page apps need an nginx config that falls back to index.html.' : `Build with docker build -t myapp . and run with docker run -p ${port}:${port} myapp.` }
    },
  },
}
