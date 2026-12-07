import { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Btn, CopyBtn, Field, Input, Seg, Toggle } from '../components/UI.jsx'

function v7() {
  const t = Date.now(), b = crypto.getRandomValues(new Uint8Array(16))
  b[0] = Math.floor(t / 2 ** 40) & 255; b[1] = Math.floor(t / 2 ** 32) & 255; b[2] = Math.floor(t / 2 ** 24) & 255
  b[3] = Math.floor(t / 2 ** 16) & 255; b[4] = Math.floor(t / 2 ** 8) & 255; b[5] = t & 255
  b[6] = (b[6] & 0x0f) | 0x70; b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export default function UuidGenerator() {
  const [ver, setVer] = useState('v4')
  const [n, setN] = useState(5)
  const [upper, setUpper] = useState(false)
  const [nodash, setNodash] = useState(false)
  const [seed, setSeed] = useState(0)
  const list = useMemo(() => Array.from({ length: Math.max(1, Math.min(500, n || 1)) }, () => {
    let u = ver === 'v4' ? crypto.randomUUID() : v7()
    if (nodash) u = u.replace(/-/g, '')
    return upper ? u.toUpperCase() : u
  }), [ver, n, upper, nodash, seed])
  const all = list.join('\n')
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <Seg value={ver} onChange={setVer} options={[['v4', 'Version 4 (random)'], ['v7', 'Version 7 (time-ordered)']]} />
        <Field label="How many" className="w-28"><Input type="number" min={1} max={500} value={n} onChange={(e) => setN(+e.target.value)} /></Field>
        <div className="flex gap-5 pb-2.5"><Toggle checked={upper} onChange={setUpper}>Uppercase</Toggle><Toggle checked={nodash} onChange={setNodash}>No dashes</Toggle></div>
        <div className="ml-auto flex gap-2"><Btn variant="primary" size="sm" onClick={() => setSeed((x) => x + 1)}><RefreshCw size={14} />Generate</Btn><CopyBtn text={all} label="Copy all" /></div>
      </div>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {list.slice(0, 100).map((u, i) => (
          <li key={i} className="flex items-center justify-between gap-3 px-4 py-2"><code className="break-all font-mono text-[13px]">{u}</code><CopyBtn text={u} label="" /></li>
        ))}
      </ul>
      {list.length > 100 && <p className="text-sm text-muted">Showing the first 100. “Copy all” copies all {list.length}.</p>}
    </div>
  )
}
