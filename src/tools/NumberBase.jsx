import { useMemo, useState } from 'react'
import { CopyBtn, Field, Input, Range, Select } from '../components/UI.jsx'

function parse(s, b) {
  s = s.trim().toLowerCase().replace(/[\s_]/g, '').replace(/^0[xbo]/, '')
  if (!s) return null
  let n = 0n; const B = BigInt(b)
  for (const ch of s) {
    const d = parseInt(ch, 36)
    if (Number.isNaN(d) || d >= b) throw new Error(`“${ch}” is not a valid digit in base ${b}.`)
    n = n * B + BigInt(d)
  }
  return n
}

export default function NumberBase() {
  const [v, setV] = useState('255')
  const [from, setFrom] = useState(10)
  const [custom, setCustom] = useState(5)
  const r = useMemo(() => { try { return { n: parse(v, from) } } catch (e) { return { err: e.message } } }, [v, from])
  const rows = r.n == null ? [] : [['Binary (2)', 2], ['Octal (8)', 8], ['Decimal (10)', 10], ['Hexadecimal (16)', 16], ['Base 36', 36], [`Base ${custom}`, custom]]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Number" className="min-w-56 flex-1"><Input className="font-mono" value={v} onChange={(e) => setV(e.target.value)} spellCheck={false} /></Field>
        <Field label="Input base" className="w-44"><Select value={from} onChange={(e) => setFrom(+e.target.value)}>{[[2, 'Binary (2)'], [8, 'Octal (8)'], [10, 'Decimal (10)'], [16, 'Hex (16)'], [36, 'Base 36']].map(([b, l]) => <option key={b} value={b}>{l}</option>)}</Select></Field>
      </div>
      {r.err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{r.err}</p>}
      {rows.length > 0 && (
        <dl className="divide-y divide-line rounded-xl border border-line bg-surface">
          {rows.map(([l, b]) => { const o = r.n.toString(b); return (
            <div key={l} className="flex items-center justify-between gap-3 px-4 py-2.5"><dt className="text-sm text-muted">{l}</dt><dd className="flex items-center gap-2 break-all font-mono text-sm">{o}<CopyBtn text={o} label="" /></dd></div>
          ) })}
        </dl>
      )}
      <div className="max-w-xs"><Range label="Custom base" value={custom} onChange={setCustom} min={2} max={36} /></div>
    </div>
  )
}
