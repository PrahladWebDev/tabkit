import { useMemo, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { Btn, Field, Input, Select } from '../components/UI.jsx'
import { UNITS } from '../lib/units.js'

const fmt = (n) => (Number.isFinite(n) ? (Math.abs(n) >= 1e12 || (Math.abs(n) < 1e-6 && n !== 0) ? n.toExponential(5) : String(+n.toPrecision(12))) : '–')

export default function UnitTool({ cat }) {
  const c = UNITS[cat]
  const units = Object.keys(c.u)
  const [from, setFrom] = useState(c.from), [to, setTo] = useState(c.to), [val, setVal] = useState('1')
  const conv = (x, f, t) => (c.conv ? c.conv(x, f, t) : (x * c.u[f]) / c.u[t])
  const n = parseFloat(val)
  const table = useMemo(() => (Number.isNaN(n) ? [] : units.map((u) => [u, conv(n, from, u)])), [n, from, cat])
  return (
    <div className="space-y-5">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <div className="space-y-2"><Field label="From"><Input type="number" step="any" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} /></Field><Select aria-label="From unit" value={from} onChange={(e) => setFrom(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</Select></div>
        <Btn className="mb-0.5 self-end" aria-label="Swap units" onClick={() => { setFrom(to); setTo(from) }}><ArrowLeftRight size={16} /></Btn>
        <div className="space-y-2"><Field label="To"><Input readOnly value={Number.isNaN(n) ? '' : fmt(conv(n, from, to))} /></Field><Select aria-label="To unit" value={to} onChange={(e) => setTo(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</Select></div>
      </div>
      {table.length > 0 && (
        <dl className="grid gap-x-8 divide-y divide-line rounded-xl border border-line bg-surface sm:grid-cols-2 sm:divide-y-0">
          {table.map(([u, v]) => <div key={u} className="flex items-center justify-between border-line px-4 py-2 sm:border-b"><dt className="text-sm text-muted">{u}</dt><dd className="font-mono text-sm">{fmt(v)}</dd></div>)}
        </dl>
      )}
    </div>
  )
}
