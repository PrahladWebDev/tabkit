import { useMemo, useState } from 'react'
import { Field, Input, CopyBtn } from '../components/UI.jsx'

const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), DOW = 'sun mon tue wed thu fri sat'.split(' ')
const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const RANGES = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]]
function field(s, i) {
  const [lo, hi] = RANGES[i], set = new Set()
  const val = (x) => { x = x.toLowerCase(); const n = i === 3 ? MON.indexOf(x) + 1 || +x : i === 4 ? (DOW.indexOf(x) >= 0 ? DOW.indexOf(x) : +x) : +x; if (!Number.isInteger(n) || n < lo - (i === 4 ? 0 : 0) || n > (i === 4 ? 7 : hi)) throw new Error(`“${x}” is out of range for this field.`); return i === 4 && n === 7 ? 0 : n }
  for (const part of s.split(',')) {
    const [r, st] = part.split('/'), step = st ? +st : 1; if (!(step >= 1)) throw new Error('Invalid step.')
    let a = lo, b = hi; if (r !== '*' && r !== '?') { const [x, y] = r.split('-'); a = val(x); b = y !== undefined ? val(y) : st ? hi : a }
    for (let v = a; v <= b; v += step) set.add(v)
  }
  return { set, star: s === '*' || s === '?' }
}
function parse(expr) {
  const p = expr.trim().split(/\s+/); if (p.length !== 5) throw new Error('A cron expression has 5 fields: minute hour day-of-month month day-of-week.')
  return p.map(field)
}
const list = (set, f) => { const a = [...set].sort((x, y) => x - y); const run = a.length >= 3 && a.every((x, i) => x === a[0] + i); return run ? `${f(a[0])} through ${f(a[a.length - 1])}` : a.length > 8 ? `${f(a[0])} … ${f(a[a.length - 1])} (${a.length} values)` : a.map(f).join(', ') }
function describe(expr) {
  const p = expr.trim().split(/\s+/), f = parse(expr), [m, h, dom, mon, dow] = f
  const two = (n) => String(n).padStart(2, '0'); let when
  if (p[0].startsWith('*/') && h.star) when = `Every ${p[0].slice(2)} minutes`
  else if (m.star && h.star) when = 'Every minute'
  else if (h.star) when = m.set.size === 1 ? `At minute ${[...m.set][0]} of every hour` : `At minutes ${list(m.set, String)} of every hour`
  else if (m.set.size === 1 && h.set.size <= 3) when = `At ${[...h.set].sort((a, b) => a - b).map((x) => `${two(x)}:${two([...m.set][0])}`).join(', ')}`
  else when = `At minute ${list(m.set, String)} past hour ${list(h.set, String)}`
  const parts = [when]
  if (!dom.star) parts.push(`on day ${list(dom.set, String)} of the month`)
  if (!dow.star) parts.push(`on ${list(dow.set, (x) => DN[x])}`)
  if (!mon.star) parts.push(`in ${list(mon.set, (x) => MN[x - 1])}`)
  return parts.join(', ')
}
function nextRuns(expr, n = 6) {
  const [m, h, dom, mon, dow] = parse(expr), out = [], t = new Date(); t.setSeconds(0, 0); t.setMinutes(t.getMinutes() + 1)
  for (let i = 0; i < 60 * 24 * 800 && out.length < n; i++, t.setMinutes(t.getMinutes() + 1)) {
    if (!m.set.has(t.getMinutes()) || !h.set.has(t.getHours()) || !mon.set.has(t.getMonth() + 1)) continue
    const dm = dom.set.has(t.getDate()), dw = dow.set.has(t.getDay())
    if (dom.star || dow.star ? dm && dw : dm || dw) out.push(new Date(t))
  }
  return out
}
const PRESETS = [['*/5 * * * *', 'Every 5 minutes'], ['0 * * * *', 'Hourly'], ['0 9 * * 1-5', 'Weekdays 9:00'], ['30 2 * * *', 'Daily 02:30'], ['0 0 1 * *', 'Monthly'], ['0 0 * * 0', 'Weekly (Sunday)']]
export default function CronTool() {
  const [e, setE] = useState('0 9 * * 1-5')
  const r = useMemo(() => { try { return { d: describe(e), n: nextRuns(e) } } catch (x) { return { err: x.message } } }, [e])
  return (
    <div className="space-y-5">
      <Field label="Cron expression (minute hour day-of-month month day-of-week)"><Input value={e} onChange={(x) => setE(x.target.value)} className="font-mono text-lg" /></Field>
      <div className="flex flex-wrap gap-2">{PRESETS.map(([c, l]) => <button key={c} onClick={() => setE(c)} className="cursor-pointer rounded-lg bg-soft px-3 py-1.5 text-sm font-semibold hover:bg-line">{l}</button>)}</div>
      {r.err ? <p className="rounded-xl bg-[#e03131]/10 px-4 py-3 text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{r.err}</p> : (<>
        <div className="rounded-2xl bg-ink p-5 text-bg"><div className="text-[13px] opacity-70">Runs</div><div className="font-display text-2xl font-extrabold">{r.d}</div></div>
        <div><div className="label">Next runs (your local time)</div><ul className="divide-y divide-line rounded-xl border border-line bg-surface">{r.n.length ? r.n.map((d, i) => <li key={i} className="px-4 py-2.5 font-mono text-sm">{d.toLocaleString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</li>) : <li className="px-4 py-3 text-sm text-muted">This never runs within the next two years.</li>}</ul></div>
        <CopyBtn text={e} label="Copy expression" /></>)}
      <p className="text-[13px] text-muted">Standard 5-field cron. Supports *, lists, ranges, steps (*/10) and month/day names. When both day fields are set, cron runs if either matches.</p>
    </div>
  )
}
