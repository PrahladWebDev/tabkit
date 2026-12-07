import { useState } from 'react'
import { Field, Input } from '../components/UI.jsx'

const f = (n) => (Number.isFinite(n) ? String(+n.toFixed(6)) : '–')
function Block({ title, children, result }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      <div className="mt-3 flex flex-wrap items-end gap-3">{children}</div>
      <p className="mt-4 rounded-xl bg-soft px-4 py-3 font-display text-2xl font-bold tabular-nums">{result}</p>
    </div>
  )
}
export default function PercentageCalculator() {
  const [a, setA] = useState('15'), [b, setB] = useState('240')
  const [c, setC] = useState('45'), [d, setD] = useState('180')
  const [e, setE] = useState('80'), [g, setG] = useState('100')
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Block title="What is X% of Y?" result={f((a * b) / 100)}>
        <Field label="Percent" className="w-24"><Input type="number" value={a} onChange={(x) => setA(x.target.value)} /></Field>
        <Field label="Of" className="w-28"><Input type="number" value={b} onChange={(x) => setB(x.target.value)} /></Field>
      </Block>
      <Block title="X is what % of Y?" result={`${f((c / d) * 100)}%`}>
        <Field label="X" className="w-24"><Input type="number" value={c} onChange={(x) => setC(x.target.value)} /></Field>
        <Field label="Y" className="w-28"><Input type="number" value={d} onChange={(x) => setD(x.target.value)} /></Field>
      </Block>
      <Block title="Percent change" result={`${(g - e) >= 0 ? '+' : ''}${f(((g - e) / Math.abs(e)) * 100)}%`}>
        <Field label="From" className="w-24"><Input type="number" value={e} onChange={(x) => setE(x.target.value)} /></Field>
        <Field label="To" className="w-28"><Input type="number" value={g} onChange={(x) => setG(x.target.value)} /></Field>
      </Block>
    </div>
  )
}
