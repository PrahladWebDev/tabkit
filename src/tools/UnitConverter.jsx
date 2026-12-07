import { useMemo, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { Btn, Field, Input, Select, Seg } from '../components/UI.jsx'

const U = {
  Length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254, nmi: 1852 },
  Weight: { kg: 1, g: 0.001, mg: 1e-6, t: 1000, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318 },
  Area: { 'm²': 1, 'km²': 1e6, 'cm²': 1e-4, ha: 1e4, acre: 4046.8564224, 'ft²': 0.09290304, 'in²': 0.00064516, 'mi²': 2589988.110336 },
  Volume: { L: 1, mL: 0.001, 'm³': 1000, gal: 3.785411784, qt: 0.946352946, pt: 0.473176473, cup: 0.2365882365, 'fl oz': 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375 },
  Speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, kn: 0.514444, 'ft/s': 0.3048 },
  Data: { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 },
  Time: { ms: 0.001, s: 1, min: 60, h: 3600, day: 86400, week: 604800, year: 31557600 },
  Temperature: { '°C': 1, '°F': 1, K: 1 },
}
const toC = { '°C': (x) => x, '°F': (x) => (x - 32) * 5 / 9, K: (x) => x - 273.15 }
const fromC = { '°C': (x) => x, '°F': (x) => x * 9 / 5 + 32, K: (x) => x + 273.15 }
const fmt = (n) => (Number.isFinite(n) ? (Math.abs(n) >= 1e9 || (Math.abs(n) < 1e-4 && n !== 0) ? n.toExponential(4) : String(+n.toPrecision(10))) : '–')

export default function UnitConverter() {
  const [cat, setCat] = useState('Length')
  const units = Object.keys(U[cat])
  const [from, setFrom] = useState('m'), [to, setTo] = useState('ft'), [val, setVal] = useState('1')
  const pick = (c) => { setCat(c); const k = Object.keys(U[c]); setFrom(k[0]); setTo(k[1] || k[0]) }
  const conv = (v, f, t) => (cat === 'Temperature' ? fromC[t](toC[f](v)) : (v * U[cat][f]) / U[cat][t])
  const n = parseFloat(val)
  const table = useMemo(() => (Number.isNaN(n) ? [] : units.map((u) => [u, conv(n, from, u)])), [n, from, cat])
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5">
        {Object.keys(U).map((c) => <button key={c} onClick={() => pick(c)} aria-pressed={cat === c} className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-sm font-semibold ${cat === c ? 'bg-ink text-bg' : 'bg-soft hover:bg-line'}`}>{c}</button>)}
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <div className="space-y-2"><Field label="From"><Input type="number" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} /></Field><Select aria-label="From unit" value={from} onChange={(e) => setFrom(e.target.value)}>{units.map((u) => <option key={u}>{u}</option>)}</Select></div>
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
