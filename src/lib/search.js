import { TOOLS } from '../data/tools.js'
import { CAT } from '../data/categories.js'

export function searchTools(q, limit = 50) {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean)
  if (!tokens.length) return TOOLS.slice(0, limit)
  return TOOLS.map((t) => {
    const name = t.name.toLowerCase()
    const hay = `${name} ${t.slug} ${t.desc} ${t.keywords || ''} ${CAT[t.cat].name}`.toLowerCase()
    if (!tokens.every((k) => hay.includes(k))) return null
    let s = 0
    for (const k of tokens) s += name.startsWith(k) ? 6 : name.includes(k) ? 4 : (t.keywords || '').includes(k) ? 3 : 1
    return [s, t]
  }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, limit).map((x) => x[1])
}
