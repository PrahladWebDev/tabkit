import { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Btn, CopyBtn, Range, Toggle } from '../components/UI.jsx'

const SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{};:,.?/' }
function randInt(max) {
  const lim = Math.floor(0x100000000 / max) * max
  const a = new Uint32Array(1)
  do crypto.getRandomValues(a); while (a[0] >= lim)
  return a[0] % max
}

export default function PasswordGenerator() {
  const [len, setLen] = useState(20)
  const [on, setOn] = useState({ lower: true, upper: true, digits: true, symbols: true })
  const [noAmb, setNoAmb] = useState(false)
  const [seed, setSeed] = useState(0)
  const { pw, bits } = useMemo(() => {
    const strip = (s) => (noAmb ? s.replace(/[O0oIl1|]/g, '') : s)
    const pools = Object.keys(SETS).filter((k) => on[k]).map((k) => strip(SETS[k]))
    if (!pools.length) return { pw: '', bits: 0 }
    const all = pools.join('')
    const chars = pools.map((p) => p[randInt(p.length)])
    while (chars.length < len) chars.push(all[randInt(all.length)])
    for (let i = chars.length - 1; i > 0; i--) { const j = randInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]] }
    return { pw: chars.slice(0, len).join(''), bits: Math.round(len * Math.log2(all.length)) }
  }, [len, on, noAmb, seed])
  const strength = bits >= 100 ? ['Excellent', '#2f9e44'] : bits >= 70 ? ['Strong', '#74b816'] : bits >= 50 ? ['Fair', '#f08c00'] : ['Weak', '#e03131']
  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-soft p-5">
        <div className="break-all font-mono text-2xl leading-snug sm:text-3xl" aria-live="polite">{pw || 'Pick at least one character type'}</div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Btn variant="primary" onClick={() => setSeed((x) => x + 1)}><RefreshCw size={15} />New password</Btn>
          <CopyBtn text={pw} size="md" label="Copy" />
          {bits > 0 && <span className="ml-auto text-sm font-semibold" style={{ color: strength[1] }}>{strength[0]} · {bits} bits</span>}
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Range label="Length" value={len} onChange={setLen} min={8} max={64} />
        <div className="grid grid-cols-2 gap-3 self-end">
          {[['lower', 'a–z'], ['upper', 'A–Z'], ['digits', '0–9'], ['symbols', '!@#$']].map(([k, l]) => <Toggle key={k} checked={on[k]} onChange={(v) => setOn((o) => ({ ...o, [k]: v }))}>{l}</Toggle>)}
        </div>
      </div>
      <Toggle checked={noAmb} onChange={setNoAmb}>Skip look-alike characters (O, 0, l, 1, I)</Toggle>
      <p className="text-[13px] text-muted">Generated with your browser’s secure random source. It never leaves this page.</p>
    </div>
  )
}
