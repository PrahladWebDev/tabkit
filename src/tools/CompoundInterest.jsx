import { useMemo, useState } from 'react'
import { Field, Input, Select, Stat } from '../components/UI.jsx'

const money = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 0 })

export default function CompoundInterest() {
  const [p, setP] = useState(10000), [m, setM] = useState(500), [r, setR] = useState(8), [y, setY] = useState(15), [n, setN] = useState(12)
  const rows = useMemo(() => {
    let bal = +p || 0, contrib = +p || 0
    const per = (+m || 0) * 12 / n, out = []
    for (let yr = 1; yr <= Math.min(60, +y || 0); yr++) {
      for (let i = 0; i < n; i++) { bal = bal * (1 + (+r || 0) / 100 / n) + per; contrib += per }
      out.push({ yr, bal, contrib, interest: bal - contrib })
    }
    return out
  }, [p, m, r, y, n])
  const last = rows[rows.length - 1]
  const max = last?.bal || 1
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Starting amount"><Input type="number" value={p} onChange={(e) => setP(e.target.value)} /></Field>
        <Field label="Monthly contribution"><Input type="number" value={m} onChange={(e) => setM(e.target.value)} /></Field>
        <Field label="Annual rate (%)"><Input type="number" step="0.1" value={r} onChange={(e) => setR(e.target.value)} /></Field>
        <Field label="Years"><Input type="number" min="1" max="60" value={y} onChange={(e) => setY(e.target.value)} /></Field>
        <Field label="Compounded"><Select value={n} onChange={(e) => setN(+e.target.value)}><option value={12}>Monthly</option><option value={4}>Quarterly</option><option value={2}>Twice a year</option><option value={1}>Yearly</option><option value={365}>Daily</option></Select></Field>
      </div>
      {last && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Final balance" value={money(last.bal)} />
            <Stat label="You put in" value={money(last.contrib)} />
            <Stat label="Interest earned" value={money(last.interest)} />
          </div>
          <div className="flex h-44 items-end gap-1 rounded-xl border border-line bg-surface p-3" role="img" aria-label="Balance by year">
            {rows.map((x) => (
              <div key={x.yr} className="flex h-full flex-1 flex-col justify-end" title={`Year ${x.yr}: ${money(x.bal)}`}>
                <div className="w-full rounded-t-sm bg-accent" style={{ height: `${(x.interest / max) * 100}%` }} />
                <div className="w-full bg-ink/25" style={{ height: `${(x.contrib / max) * 100}%` }} />
              </div>
            ))}
          </div>
          <p className="flex gap-4 text-[13px] text-muted"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-ink/25" />Contributions</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-accent" />Interest</span></p>
          <div className="max-h-80 overflow-auto rounded-xl border border-line">
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="sticky top-0 bg-soft text-[13px] text-muted"><tr><th className="px-3 py-2 text-left">Year</th><th className="px-3 py-2">Contributed</th><th className="px-3 py-2">Interest</th><th className="px-3 py-2">Balance</th></tr></thead>
              <tbody>{rows.map((x) => <tr key={x.yr} className="border-t border-line"><td className="px-3 py-1.5 text-left">{x.yr}</td><td className="px-3 py-1.5">{money(x.contrib)}</td><td className="px-3 py-1.5">{money(x.interest)}</td><td className="px-3 py-1.5 font-semibold">{money(x.bal)}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
