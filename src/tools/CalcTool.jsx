import { useMemo, useState } from 'react'
import { Field, Input, Select, Seg, CopyBtn } from '../components/UI.jsx'
import { calcs } from '../lib/calcs.js'
import { useLocal } from '../lib/store.js'

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export default function CalcTool({ id }) {
  const cfg = calcs[id]
  const [fmtMode, setFmtMode] = useLocal('tk-numfmt', 'intl')
  const [v, setV] = useState(() => Object.fromEntries(cfg.fields.map((f) => [f.key, f.def === 'today' ? today() : f.def])))
  const F = useMemo(() => {
    const loc = fmtMode === 'indian' ? 'en-IN' : 'en-US'
    return (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString(loc, { maximumFractionDigits: d }) : '–')
  }, [fmtMode])
  const { rows, err } = useMemo(() => {
    try { return { rows: cfg.compute(v, F), err: '' } } catch (e) { return { rows: [], err: e.message || 'Check your numbers.' } }
  }, [v, F, cfg])
  const set = (k, x) => setV((p) => ({ ...p, [k]: x }))
  const [first, ...rest] = rows
  const copy = rows.filter((r) => r[0] !== 'Note').map((r) => `${r[0]}: ${r[1]}`).join('\n')

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        {cfg.fields.map((f) => (
          <Field key={f.key} label={typeof f.label === 'function' ? f.label(v) : f.label}>
            {f.type === 'select'
              ? <Select value={v[f.key]} onChange={(e) => set(f.key, e.target.value)}>{f.choices.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</Select>
              : <Input type={f.type === 'date' ? 'date' : f.type === 'text' ? 'text' : 'number'} step="any" inputMode={f.type === 'text' ? undefined : 'decimal'} value={v[f.key]} placeholder={f.hint} onChange={(e) => set(f.key, e.target.value)} />}
            {f.presets && (
              <span className="mt-1.5 flex flex-wrap gap-1.5">
                {f.presets.map((p) => <button key={p} type="button" onClick={() => set(f.key, String(p))} className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold ${+v[f.key] === p ? 'bg-ink text-bg' : 'bg-soft hover:bg-line'}`}>{p}%</button>)}
              </span>
            )}
          </Field>
        ))}
        <div className="flex items-center gap-3 pt-1 text-[13px] text-muted">
          <span>Digit grouping</span>
          <Seg value={fmtMode} onChange={setFmtMode} options={[['intl', '1,234,567'], ['indian', '12,34,567']]} />
        </div>
      </div>

      <div className="space-y-3" aria-live="polite">
        {err ? (
          <div className="rounded-xl bg-[color-mix(in_oklab,#e03131_12%,transparent)] px-4 py-3 text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</div>
        ) : first && (
          <>
            <div className="rounded-2xl bg-ink p-5 text-bg">
              <div className="text-[13px] font-semibold opacity-70">{first[0]}</div>
              <div className="mt-1 break-words font-display text-3xl font-extrabold tabular-nums sm:text-4xl">{first[1]}</div>
              {first[2] && <div className="mt-1 text-[13px] opacity-70">{first[2]}</div>}
            </div>
            {rest.length > 0 && (
              <dl className="divide-y divide-line rounded-xl border border-line bg-surface">
                {rest.map(([l, val, hint]) => l === 'Note'
                  ? <div key={l} className="px-4 py-3 text-[13px] text-muted">{val}</div>
                  : (
                    <div key={l} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3">
                      <dt className="text-sm text-muted">{l}{hint && <span className="block text-xs">{hint}</span>}</dt>
                      <dd className="font-mono text-[15px] font-semibold tabular-nums">{val}</dd>
                    </div>
                  ))}
              </dl>
            )}
            <CopyBtn text={copy} label="Copy results" />
          </>
        )}
      </div>
    </div>
  )
}
