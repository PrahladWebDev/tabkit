// Regenerates src/lib/icons.jsx from the icon names used in the tool registry + categories.
// Run after adding tools:  node scripts/gen-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const root = new URL('../', import.meta.url)
const src = ['src/data/tools.js', 'src/data/tools-more.js', 'src/data/categories.js'].map((f) => readFileSync(new URL(f, root), 'utf8')).join('\n')
const names = new Set(['Code'])
// helper(slug, name, [category,] 'IconName', ...)  -- icon names start with a capital letter
for (const m of src.matchAll(/\w+\('[^']+', '[^']+', (?:'[a-z-]+', )?'([A-Z][A-Za-z0-9]+)'/g)) names.add(m[1])
for (const m of src.matchAll(/icon: '([A-Z][A-Za-z0-9]+)'/g)) names.add(m[1])
const list = [...names].sort()
const out = `import {\n  ${list.join(',\n  ')},\n} from 'lucide-react'\n\nexport const ICONS = {\n  ${list.join(',\n  ')},\n}\nexport const Icon = ({ name, ...p }) => {\n  const C = ICONS[name] || Code\n  return <C {...p} />\n}\n`
writeFileSync(new URL('src/lib/icons.jsx', root), out)
console.log('icons:', list.length)
