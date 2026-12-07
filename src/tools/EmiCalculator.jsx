import { useMemo, useState } from 'react'
import { Field, Input, Seg, Stat } from '../components/UI.jsx'

const money = (n) => n.toLocaleString(undefined, { maximumFractionDigits: 0 })

export default function EmiCalculator() {
  const [P, setP] = useState(2500000), [rate, setRate] = useState(8.5), [t, setT] = useState(20), [unit, setUnit] = useState('years')
  const r = useMemo(() => {
    const n = Math.round(unit === 'years' ? t * 12 : t), i = rate / 1200
    if (!(P > 0) || !(n > 0) || rate < 0) return null
    const emi = i === 0 ? P / n : (P * i * (1 + i) ** n) / ((1 + i) ** n - 1)
    let bal = P; const years = []; let yi = 0, yp = 0
    for (let k = 1; k <= n; k++) {
      const int = bal * i, prin = emi - int
      bal = Math.max(0, bal - prin); yi += int; yp += prin
      if (k % 12 === 0 || k === n) { years.push({ y: Math.ceil(k / 12), prin: yp, int: yi, bal }); yi = 0; yp = 0 }
    }
    return { emi, n, total: emi * n, interest: emi * n - P, years }
  }, [P, rate, t, unit])
  const pct = r ? (P / r.total) * 100 : 0
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Loan amount"><Input type="number" value={P} onChange={(e) => setP(+e.target.value)} /></Field>
        <Field label="Interest rate (% per year)"><Input type="number" step="0.05" value={rate} onChange={(e) => setRate(+e.target.value)} /></Field>
        <div><span className="label">Tenure</span><div className="flex items-center gap-2"><Input type="number" min="1" value={t} onChange={(e) => setT(+e.target.value)} /><Seg value={unit} onChange={setUnit} options={[['years', 'Yr'], ['months', 'Mo']]} /></div></div>
      </div>
      {r ? (
        <>
          <div className="grid gap-5 md:grid-cols-[220px_1fr]">
            <div className="grid place-items-center">
              <div className="relative h-44 w-44 rounded-full" style={{ background: `conic-gradient(var(--accent) ${pct}%, var(--mark) 0)` }} role="img" aria-label={`Principal ${pct.toFixed(0)} percent, interest ${(100 - pct).toFixed(0)} percent`}>
                <div className="absolute inset-5 grid place-items-center rounded-full bg-surface text-center"><div><div className="font-display text-xl font-bold">{money(r.emi)}</div><div className="text-xs text-muted">per month</div></div></div>
              </div>
            </div>
            <div className="grid content-center gap-3 sm:grid-cols-3">
              <Stat label="Monthly EMI" value={money(r.emi)} />
              <Stat label="Total interest" value={money(r.interest)} hint={<span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-mark" />{(100 - pct).toFixed(0)}% of total</span>} />
              <Stat label="Total payment" value={money(r.total)} hint={<span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-accent" />{pct.toFixed(0)}% principal</span>} />
            </div>
          </div>
          <div className="max-h-80 overflow-auto rounded-xl border border-line">
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="sticky top-0 bg-soft text-[13px] text-muted"><tr><th className="px-3 py-2 text-left">Year</th><th className="px-3 py-2">Principal paid</th><th className="px-3 py-2">Interest paid</th><th className="px-3 py-2">Balance</th></tr></thead>
              <tbody>{r.years.map((x) => <tr key={x.y} className="border-t border-line"><td className="px-3 py-1.5 text-left">{x.y}</td><td className="px-3 py-1.5">{money(x.prin)}</td><td className="px-3 py-1.5">{money(x.int)}</td><td className="px-3 py-1.5 font-semibold">{money(x.bal)}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      ) : <p className="text-sm text-muted">Enter a loan amount, rate and tenure above.</p>}
    </div>
  )
}
