import { writeFileSync } from 'node:fs'
import { SITE } from '../src/config.js'
import { TOOLS } from '../src/data/tools.js'
import { CATEGORIES } from '../src/data/categories.js'

const base = SITE.url.replace(/\/$/, '')
const urls = ['/', ...CATEGORIES.map((c) => `/c/${c.id}`), ...TOOLS.map((t) => `/tools/${t.slug}`)]
const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${base}${u}</loc></url>`).join('\n')}\n</urlset>\n`
writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml)
writeFileSync(new URL('../public/robots.txt', import.meta.url), `User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`)
console.log(`sitemap: ${urls.length} urls`)
