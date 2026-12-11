// Generators. All randomness comes from crypto.getRandomValues (unbiased).
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const A = (key, label, def = '', extra = {}) => ({ key, label, type: 'textarea', def, ...extra })

export const rnd = (n) => { // uniform integer in [0, n)
  if (n <= 1) return 0
  const lim = Math.floor(2 ** 32 / n) * n; const b = new Uint32Array(1)
  do crypto.getRandomValues(b); while (b[0] >= lim)
  return b[0] % n
}
const pick = (a) => a[rnd(a.length)]
const clamp = (x, lo, hi, d) => { const n = Math.floor(+x); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d }
const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = rnd(i + 1); [r[i], r[j]] = [r[j], r[i]] } return r }
const lines = (s) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n))
const b64 = (u) => btoa(String.fromCharCode(...u))

const SETS = { alnum: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', letters: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', hex: '0123456789abcdef', url: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-', symbols: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{};:,.?' }
const WORDS = [...new Set('able acid aged also area army atom aunt away baby back bake ball band bank barn base bath bean bear beat beef bell belt bend bike bird blow blue boat body bold bolt bone book boot born boss bowl bulb bull burn bush busy cabin cake calm camp card care cart case cash cast cave cell chef chin chip city clay clip clock cloud club coal coat code coin cold cook cool copy cord corn cost couch crab crew crop crow cube cup curl dark dash data dawn deal deck deep deer desk dial dice dish dock dog door dove down draw dream dress drum duck dust duty each earn east easy edge echo egg elm ends epic even fact fair fall farm fast fawn fern film find fire firm fish five flag flat flip flow foam fold folk food foot fork form fort four frog fuel full fund gain game gate gear gift glad glow goat gold golf good grab gray grid grin grow gulf gust hail half hall hand harp hawk hay heat herb hill hint hive hold home hood hook hope horn host hour hunt hurt idea inch iron isle jade jazz jean jelly joke jump jury keen keep kelp kind king kiss kite knee knot lace lake lamb lamp land lane lark last lawn leaf lean lens lift lime line lion list live load loaf lock loft long loop lord luck lump lung lush maid mail main malt mane many maple mask mass mate maze meal melt mild milk mill mind mine mint mist moat mole moon moss moth much nail name navy neat nest news next nice nine node noon north nose note oak oar oat ocean oil once only open orbit otter oval oven pace pack page pair palm park part path peak pear pearl pen pine pink pipe plan play plum plus pond pony pool port pour pray pure quay quiz race rack rain ramp rare reed rest rice ride ring rise road roam robe rock roof room root rope rose ruby rush sage sail salt sand save seal seed shed ship shoe shop show silk sing site skip slow snow soap sock soft soil song soup span star stay stem step stir stone stop swan swim tail tale tank tape task team tent term test tide tile time tiny toad toast tool tower town trail tray tree trek trip true tuba tube tune turn twin vale vase vast veil vest vine wade wake walk wall warm wave wax weed well west whale wheat wind wing wise wolf wood wool yard yarn year yoga zeal zero zinc zone'.split(' '))]
const FIRST = 'Aarav Aditi Ananya Arjun Diya Ishaan Kavya Mira Neha Rohan Saanvi Vihaan Ada Grace Alan Linus Maya Noah Olivia Liam Emma Lucas Sofia Mateo Yuki Hana Kenji Omar Layla Zara Ivan Elena Chloe Hugo'.split(' ')
const LAST = 'Sharma Verma Gupta Singh Patel Iyer Nair Reddy Khan Das Lovelace Hopper Turing Torvalds Smith Garcia Kim Tanaka Silva Rossi Muller Ivanov Dubois Novak Haddad Okafor Nguyen Santos Costa Berg'.split(' ')
const CITY = 'Gurgaon Mumbai Bengaluru Pune Delhi Chennai Kolkata Jaipur London Berlin Paris Madrid Tokyo Seoul Toronto Austin Seattle Sydney Dubai Singapore'.split(' ')
const ORG = 'Acme Globex Initech Umbrella Hooli Stark Wayne Wonka Cyberdyne Soylent Vandelay Pied-Piper Aperture Tyrell'.split(' ')
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '.')
const uuid4 = () => crypto.randomUUID()
const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const ulid = () => { let t = Date.now(), ts = ''; for (let i = 0; i < 10; i++) { ts = CROCK[t % 32] + ts; t = Math.floor(t / 32) } return ts + Array.from({ length: 16 }, () => CROCK[rnd(32)]).join('') }
const hex2 = (n) => n.toString(16).padStart(2, '0')

export const gens = {
  'random-string': {
    fields: [N('len', 'Length', 24), N('count', 'How many', 5), S('set', 'Characters', [['alnum', 'Letters and numbers'], ['symbols', 'Letters, numbers and symbols'], ['letters', 'Letters only'], ['lower', 'Lowercase letters'], ['upper', 'Uppercase letters'], ['digits', 'Digits only'], ['hex', 'Hex'], ['url', 'URL-safe (A-Z a-z 0-9 _ -)'], ['custom', 'My own characters']]), T('custom', 'Custom characters', 'abc123', { when: (v) => v.set === 'custom' })],
    generate: (v) => { const cs = [...new Set(v.set === 'custom' ? [...v.custom] : [...SETS[v.set]])]; if (!cs.length) throw new Error('Add at least one character.'); const len = clamp(v.len, 1, 2048, 24), n = clamp(v.count, 1, 200, 5); return { text: Array.from({ length: n }, () => Array.from({ length: len }, () => pick(cs)).join('')).join('\n'), hint: `About ${(len * Math.log2(cs.length)).toFixed(0)} bits of entropy per string` } },
  },
  'nanoid-generator': {
    fields: [N('size', 'Size', 21), N('count', 'How many', 5), T('alpha', 'Alphabet', SETS.url)],
    generate: (v) => { const cs = [...new Set(v.alpha)]; if (cs.length < 2) throw new Error('Use an alphabet with at least two different characters.'); const size = clamp(v.size, 1, 256, 21), n = clamp(v.count, 1, 200, 5); return { text: Array.from({ length: n }, () => Array.from({ length: size }, () => pick(cs)).join('')).join('\n'), hint: `${(size * Math.log2(cs.length)).toFixed(0)} bits each` } },
  },
  'ulid-generator': {
    fields: [N('count', 'How many', 5)],
    generate: (v) => ({ text: Array.from({ length: clamp(v.count, 1, 200, 5) }, ulid).join('\n'), hint: '26 characters, sortable by creation time' }),
  },
  'passphrase-generator': {
    fields: [N('n', 'Words', 5), T('sep', 'Separator', '-'), S('cap', 'Capitalise', [['no', 'No'], ['yes', 'Each word']]), S('num', 'Add a number', [['no', 'No'], ['yes', 'Yes']]), N('count', 'How many', 3)],
    generate: (v) => { const n = clamp(v.n, 2, 20, 5); const out = Array.from({ length: clamp(v.count, 1, 50, 3) }, () => { const w = Array.from({ length: n }, () => { const x = pick(WORDS); return v.cap === 'yes' ? x[0].toUpperCase() + x.slice(1) : x }); if (v.num === 'yes') w[rnd(n)] += rnd(100); return w.join(v.sep) }); return { text: out.join('\n'), hint: `${(n * Math.log2(WORDS.length)).toFixed(0)} bits from the word list alone (${WORDS.length} words, picked at random)` } },
  },
  'secret-key-generator': {
    fields: [S('bits', 'Strength', [['128', '128 bits'], ['256', '256 bits'], ['384', '384 bits'], ['512', '512 bits']], '256'), S('fmt', 'Format', [['hex', 'Hex'], ['b64', 'Base64'], ['b64u', 'Base64URL']]), N('count', 'How many', 1)],
    generate: (v) => ({ text: Array.from({ length: clamp(v.count, 1, 50, 1) }, () => { const u = bytes(+v.bits / 8); return v.fmt === 'hex' ? [...u].map(hex2).join('') : v.fmt === 'b64' ? b64(u) : b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }).join('\n'), hint: 'Good for JWT secrets, API keys and encryption keys' }),
  },
  'pin-generator': {
    fields: [N('len', 'Digits', 6), N('count', 'How many', 5), S('rep', 'Avoid obvious PINs', [['yes', 'Yes (no 1234, 0000, repeats)'], ['no', 'No']])],
    generate: (v) => { const len = clamp(v.len, 3, 20, 6), n = clamp(v.count, 1, 100, 5); const bad = (p) => /^(\d)\1+$/.test(p) || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p); const out = []; while (out.length < n) { const p = Array.from({ length: len }, () => rnd(10)).join(''); if (v.rep === 'yes' && bad(p)) continue; out.push(p) } return { text: out.join('\n'), hint: `${(len * Math.log2(10)).toFixed(1)} bits each` } },
  },
  'random-number-generator': {
    fields: [N('min', 'Minimum', 1), N('max', 'Maximum', 100), N('count', 'How many', 10), S('uniq', 'Duplicates', [['yes', 'Allowed'], ['no', 'Not allowed']])],
    generate: (v) => { const lo = Math.ceil(+v.min), hi = Math.floor(+v.max), n = clamp(v.count, 1, 10000, 10); if (!(hi >= lo)) throw new Error('The maximum must be at least the minimum.'); if (hi - lo > 2 ** 31) throw new Error('Use a range under two billion.'); const span = hi - lo + 1; if (v.uniq === 'no' && n > span) throw new Error(`Only ${span} different numbers fit in that range.`); const out = []; const seen = new Set(); while (out.length < n) { const x = lo + rnd(span); if (v.uniq === 'no') { if (seen.has(x)) continue; seen.add(x) } out.push(x) } return { text: out.join('\n'), hint: out.length > 1 ? `Sum ${out.reduce((a, b) => a + b, 0).toLocaleString('en-US')}` : '' } },
  },
  'dice-roller': {
    fields: [N('n', 'Number of dice', 2), S('sides', 'Sides', [['4', 'd4'], ['6', 'd6'], ['8', 'd8'], ['10', 'd10'], ['12', 'd12'], ['20', 'd20'], ['100', 'd100']], '6'), N('mod', 'Modifier (+/−)', 0)],
    generate: (v) => { const n = clamp(v.n, 1, 100, 2), r = Array.from({ length: n }, () => 1 + rnd(+v.sides)), m = clamp(v.mod, -1000, 1000, 0); return { text: `Rolls: ${r.join(', ')}\nTotal: ${r.reduce((a, b) => a + b, 0) + m}${m ? ` (with ${m > 0 ? '+' : ''}${m})` : ''}`, hint: `${n}d${v.sides}` } },
  },
  'coin-flip': {
    fields: [N('n', 'Number of flips', 1)],
    generate: (v) => { const n = clamp(v.n, 1, 1000, 1), r = Array.from({ length: n }, () => (rnd(2) ? 'Heads' : 'Tails')); const h = r.filter((x) => x === 'Heads').length; return { text: n === 1 ? r[0] : `Heads: ${h}\nTails: ${n - h}\n\n${r.join(', ')}`, hint: '' } },
  },
  'random-picker': {
    fields: [A('list', 'Options (one per line)', 'Pizza\nSushi\nBiryani\nTacos\nSalad'), N('n', 'Pick how many', 1)],
    generate: (v) => { const l = lines(v.list); if (!l.length) throw new Error('Add at least one option.'); const n = clamp(v.n, 1, l.length, 1); return { text: shuffle(l).slice(0, n).join('\n'), hint: `Chosen from ${l.length} options` } },
  },
  'team-splitter': {
    fields: [A('list', 'Names (one per line)', 'Ada\nLin\nMo\nZoe\nRay\nEli\nSam\nKai'), N('teams', 'Number of teams', 2)],
    generate: (v) => { const l = lines(v.list), k = clamp(v.teams, 1, 50, 2); if (l.length < k) throw new Error('You need at least as many names as teams.'); const t = Array.from({ length: k }, () => []); shuffle(l).forEach((x, i) => t[i % k].push(x)); return { text: t.map((m, i) => `Team ${i + 1} (${m.length})\n${m.map((x) => '  ' + x).join('\n')}`).join('\n\n'), hint: '' } },
  },
  'random-color-generator': {
    fields: [N('n', 'How many', 8), S('fmt', 'Format', [['hex', 'HEX'], ['rgb', 'RGB'], ['hsl', 'HSL']])],
    swatches: true,
    generate: (v) => { const out = Array.from({ length: clamp(v.n, 1, 100, 8) }, () => { const r = rnd(256), g = rnd(256), b = rnd(256); return v.fmt === 'hex' ? `#${hex2(r)}${hex2(g)}${hex2(b)}` : v.fmt === 'rgb' ? `rgb(${r}, ${g}, ${b})` : (() => { const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2, d = mx - mn; const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let h = 0; if (d) { const R = r / 255, G = g / 255, B = b / 255; h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360 } return `hsl(${h}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)` })() }); return { text: out.join('\n'), hint: '' } },
  },
  'fake-data-generator': {
    fields: [N('n', 'Rows', 5), S('out', 'Output', [['json', 'JSON'], ['csv', 'CSV']]), S('f', 'Fields', [['basic', 'id, name, email, phone'], ['full', 'id, name, email, phone, city, company, joined']])],
    generate: (v) => {
      const n = clamp(v.n, 1, 500, 5)
      const rows = Array.from({ length: n }, (_, i) => { const f = pick(FIRST), l = pick(LAST); const r = { id: i + 1, name: `${f} ${l}`, email: `${slug(f + ' ' + l)}@example.com`, phone: `+1-555-01${String(rnd(100)).padStart(2, '0')}` }; if (v.f === 'full') { r.city = pick(CITY); r.company = pick(ORG) + ' ' + pick(['Labs', 'Inc', 'Ltd', 'Systems']); r.joined = new Date(Date.now() - rnd(1000) * 86400000).toISOString().slice(0, 10) } return r })
      if (v.out === 'json') return { text: JSON.stringify(rows, null, 2), hint: 'Made-up people. Emails use example.com and phones use the 555-01xx range reserved for fiction.' }
      const k = Object.keys(rows[0]); return { text: [k.join(','), ...rows.map((r) => k.map((c) => r[c]).join(','))].join('\n'), hint: 'Made-up people. Emails use example.com.' }
    },
  },

  'meta-tag-generator': {
    static: true,
    fields: [T('title', 'Page title', 'Tabkit: free tools that run in your browser'), A('desc', 'Description', 'Fast, private online tools. Nothing you open is uploaded.', { rows: 3 }), T('url', 'Canonical URL', 'https://example.com/'), T('img', 'Share image URL', 'https://example.com/og.png'), T('site', 'Site name', 'Tabkit'), T('tw', 'X / Twitter @handle (optional)', ''), T('color', 'Theme color', '#2b4bff')],
    generate: (v) => { const e = (x) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); const l = ['<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">', `<title>${e(v.title)}</title>`, `<meta name="description" content="${e(v.desc)}">`, v.url && `<link rel="canonical" href="${e(v.url)}">`, v.color && `<meta name="theme-color" content="${e(v.color)}">`, '', '<!-- Open Graph -->', '<meta property="og:type" content="website">', `<meta property="og:title" content="${e(v.title)}">`, `<meta property="og:description" content="${e(v.desc)}">`, v.url && `<meta property="og:url" content="${e(v.url)}">`, v.site && `<meta property="og:site_name" content="${e(v.site)}">`, v.img && `<meta property="og:image" content="${e(v.img)}">`, '', '<!-- X / Twitter -->', `<meta name="twitter:card" content="${v.img ? 'summary_large_image' : 'summary'}">`, `<meta name="twitter:title" content="${e(v.title)}">`, `<meta name="twitter:description" content="${e(v.desc)}">`, v.img && `<meta name="twitter:image" content="${e(v.img)}">`, v.tw && `<meta name="twitter:site" content="${e(v.tw.startsWith('@') ? v.tw : '@' + v.tw)}">`].filter((x) => x !== false && x !== undefined && x !== null); const t = v.title.length, d = v.desc.length; return { text: l.join('\n'), hint: `Title ${t} characters (aim for under 60). Description ${d} characters (aim for under 160).${t > 60 || d > 160 ? ' Search results may cut it off.' : ''}` } },
  },
  'robots-txt-generator': {
    static: true,
    fields: [S('mode', 'Default rule', [['allow', 'Allow everything'], ['block', 'Block everything (staging sites)']]), A('dis', 'Paths to disallow (one per line)', '/admin/\n/tmp/', { rows: 4 }), T('sitemap', 'Sitemap URL (optional)', 'https://example.com/sitemap.xml'), S('ai', 'AI training crawlers', [['allow', 'Leave alone'], ['block', 'Ask them not to crawl (GPTBot, CCBot, Google-Extended…)']])],
    generate: (v) => { const out = ['User-agent: *']; if (v.mode === 'block') out.push('Disallow: /'); else { const d = lines(v.dis); out.push(...(d.length ? d.map((p) => `Disallow: ${p.startsWith('/') ? p : '/' + p}`) : ['Disallow:'])) } if (v.ai === 'block') ['GPTBot', 'ChatGPT-User', 'CCBot', 'Google-Extended', 'anthropic-ai', 'ClaudeBot', 'PerplexityBot'].forEach((b) => out.push('', `User-agent: ${b}`, 'Disallow: /')); if (v.sitemap) out.push('', `Sitemap: ${v.sitemap}`); return { text: out.join('\n'), hint: 'Save as robots.txt in your site root. It is a request, not a lock: well-behaved crawlers follow it, others ignore it.' } },
  },
  'redirect-generator': {
    static: true,
    fields: [T('from', 'Old path', '/old-page'), T('to', 'New URL or path', 'https://example.com/new-page'), S('code', 'Type', [['301', '301 permanent'], ['302', '302 temporary'], ['308', '308 permanent (keeps method)']]), S('www', 'Also generate', [['none', 'Just this redirect'], ['www', 'Force non-www → www'], ['nowww', 'Force www → non-www'], ['https', 'Force HTTP → HTTPS']]), T('domain', 'Domain (for domain rules)', 'example.com')],
    generate: (v) => { const nx = [`# nginx, inside your server { } block`, `location = ${v.from} { return ${v.code} ${v.to}; }`], ap = ['# Apache (.htaccess)', 'RewriteEngine On', `Redirect ${v.code} ${v.from} ${v.to}`]; const d = v.domain; if (v.www === 'www') { nx.push('', `# separate server block`, `server { listen 80; server_name ${d}; return 301 https://www.${d}$request_uri; }`); ap.push(`RewriteCond %{HTTP_HOST} ^${d.replace(/\./g, '\\.')}$ [NC]`, `RewriteRule ^(.*)$ https://www.${d}/$1 [R=301,L]`) } if (v.www === 'nowww') { nx.push('', `server { listen 80; server_name www.${d}; return 301 https://${d}$request_uri; }`); ap.push(`RewriteCond %{HTTP_HOST} ^www\\.${d.replace(/\./g, '\\.')}$ [NC]`, `RewriteRule ^(.*)$ https://${d}/$1 [R=301,L]`) } if (v.www === 'https') { nx.push('', `server { listen 80; server_name ${d} www.${d}; return 301 https://$host$request_uri; }`); ap.push('RewriteCond %{HTTPS} off', 'RewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [R=301,L]') } return { text: nx.join('\n') + '\n\n' + ap.join('\n'), hint: 'Test nginx with: nginx -t && systemctl reload nginx' } },
  },
  'type-scale-generator': {
    static: true,
    fields: [N('base', 'Base size (px)', 16), S('ratio', 'Scale', [['1.125', 'Major second 1.125'], ['1.2', 'Minor third 1.2'], ['1.25', 'Major third 1.25'], ['1.333', 'Perfect fourth 1.333'], ['1.5', 'Perfect fifth 1.5'], ['1.618', 'Golden ratio 1.618']], '1.25'), N('down', 'Steps down', 2), N('up', 'Steps up', 6)],
    generate: (v) => { const b = +v.base, r = +v.ratio, rows = []; for (let i = -clamp(v.down, 0, 6, 2); i <= clamp(v.up, 0, 12, 6); i++) rows.push([i, b * r ** i]); const nm = (i) => (i === 0 ? 'base' : i > 0 ? `up-${i}` : `down-${-i}`); return { text: `:root {\n${rows.map(([i, px]) => `  --step-${nm(i)}: ${+(px / 16).toFixed(3)}rem; /* ${+px.toFixed(1)}px */`).join('\n')}\n}`, hint: `Each step is ${r}× the one before it.` } },
  },
  // @@STATIC

}

import { gens3 } from './batch3-gens.js'
Object.assign(gens, gens3)

import { gens4 } from './batch4-gens.js'
Object.assign(gens, gens4)

import { gens5 } from './batch5-gens.js'
Object.assign(gens, gens5)

import { gens6 } from './batch6-gens.js'
Object.assign(gens, gens6)

import { gens7 } from './batch7-gens.js'
Object.assign(gens, gens7)

import { gens8 } from './batch8-gens.js'
Object.assign(gens, gens8)

import { gens9 } from './batch9-gens.js'
Object.assign(gens, gens9)
