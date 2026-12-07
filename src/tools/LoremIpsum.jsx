import { useMemo, useState } from 'react'
import { Btn, CopyBtn, Field, Input, Select, Toggle } from '../components/UI.jsx'
import { RefreshCw } from 'lucide-react'

const W = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ')
const pick = () => W[Math.floor(Math.random() * W.length)]
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const sentence = () => { const n = 8 + Math.floor(Math.random() * 10); const w = Array.from({ length: n }, pick); if (n > 11) w[5] += ','; return cap(w.join(' ')) + '.' }
const paragraph = () => Array.from({ length: 3 + Math.floor(Math.random() * 3) }, sentence).join(' ')

export default function LoremIpsum() {
  const [unit, setUnit] = useState('paragraphs')
  const [n, setN] = useState(3)
  const [classic, setClassic] = useState(true)
  const [seed, setSeed] = useState(0)
  const out = useMemo(() => {
    const c = Math.max(1, Math.min(200, n || 1))
    let r
    if (unit === 'words') r = Array.from({ length: c }, pick).join(' ')
    else if (unit === 'sentences') r = Array.from({ length: c }, sentence).join(' ')
    else r = Array.from({ length: c }, paragraph).join('\n\n')
    if (classic) r = 'Lorem ipsum dolor sit amet, ' + r.charAt(0).toLowerCase() + r.slice(1)
    return r
  }, [unit, n, classic, seed])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Amount" className="w-28"><Input type="number" min={1} max={200} value={n} onChange={(e) => setN(+e.target.value)} /></Field>
        <Field label="Unit" className="w-40"><Select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="paragraphs">Paragraphs</option><option value="sentences">Sentences</option><option value="words">Words</option></Select></Field>
        <div className="pb-2.5"><Toggle checked={classic} onChange={setClassic}>Start with “Lorem ipsum”</Toggle></div>
        <div className="ml-auto flex gap-2"><Btn size="sm" onClick={() => setSeed((x) => x + 1)}><RefreshCw size={14} />Regenerate</Btn><CopyBtn text={out} /></div>
      </div>
      <div className="whitespace-pre-wrap rounded-xl bg-soft p-5 text-[15px] leading-relaxed">{out}</div>
    </div>
  )
}
