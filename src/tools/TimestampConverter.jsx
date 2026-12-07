import { useEffect, useState } from 'react'
import { CopyBtn, Field, Input } from '../components/UI.jsx'

const rel = (ms) => {
  const s = Math.round((ms - Date.now()) / 1000), a = Math.abs(s)
  const u = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]].find(([, v]) => a >= v) || ['second', 1]
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(s / u[1]), u[0])
}
const localInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19)

export default function TimestampConverter() {
  const [now, setNow] = useState(Date.now())
  const [ts, setTs] = useState(String(Math.floor(Date.now() / 1000)))
  const [dt, setDt] = useState(localInput(new Date()))
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const n = Number(ts)
  const ms = !ts.trim() || Number.isNaN(n) ? null : Math.abs(n) > 1e11 ? n : n * 1000
  const d = ms === null ? null : new Date(ms)
  const valid = d && !Number.isNaN(d.getTime())
  const fromDt = new Date(dt)
  const okDt = !Number.isNaN(fromDt.getTime())
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        {[['Now, in seconds', Math.floor(now / 1000)], ['Now, in milliseconds', now]].map(([l, v]) => (
          <div key={l} className="flex items-center justify-between rounded-xl bg-soft px-4 py-3">
            <div><div className="text-[13px] text-muted">{l}</div><div className="font-mono text-xl font-semibold tabular-nums">{v}</div></div>
            <CopyBtn text={String(v)} />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <Field label="Unix timestamp (seconds or milliseconds)"><Input className="font-mono" value={ts} onChange={(e) => setTs(e.target.value)} inputMode="numeric" /></Field>
          {valid ? (
            <dl className="divide-y divide-line rounded-xl border border-line text-sm">
              {[['UTC', d.toUTCString()], ['ISO 8601', d.toISOString()], ['Your time zone', d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })], ['Relative', rel(ms)]].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 px-3.5 py-2.5"><dt className="text-muted">{k}</dt><dd className="flex items-center gap-2 text-right font-mono text-[13px]">{v}{k !== 'Relative' && <CopyBtn text={v} label="" />}</dd></div>
              ))}
            </dl>
          ) : <p className="text-sm text-muted">Enter a number like 1700000000.</p>}
        </div>
        <div className="space-y-3">
          <Field label="Date and time (your time zone)"><Input type="datetime-local" step="1" value={dt} onChange={(e) => setDt(e.target.value)} /></Field>
          {okDt && (
            <dl className="divide-y divide-line rounded-xl border border-line text-sm">
              {[['Seconds', Math.floor(fromDt / 1000)], ['Milliseconds', fromDt.getTime()], ['ISO 8601 (UTC)', fromDt.toISOString()]].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 px-3.5 py-2.5"><dt className="text-muted">{k}</dt><dd className="flex items-center gap-2 font-mono text-[13px]">{String(v)}<CopyBtn text={String(v)} label="" /></dd></div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </div>
  )
}
