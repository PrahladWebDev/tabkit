import { useEffect, useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Btn, Field, Input, Select } from '../components/UI.jsx'
import { useLocal } from '../lib/store.js'

const ZONES = (() => { try { return Intl.supportedValuesOf('timeZone') } catch { return ['UTC', 'Asia/Kolkata', 'America/New_York', 'Europe/London', 'Asia/Tokyo', 'Australia/Sydney'] } })()
const here = Intl.DateTimeFormat().resolvedOptions().timeZone
const fmt = (d, tz, o) => new Intl.DateTimeFormat(undefined, { timeZone: tz, ...o }).format(d)
const offset = (d, tz) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(d).find((x) => x.type === 'timeZoneName'); return p?.value || '' }
const label = (z) => z.replace(/_/g, ' ').replace('/', ' · ')
const zoneTime = (dt, tz) => { // interpret a local "YYYY-MM-DDTHH:mm" in tz, return Date
  const [d, t] = dt.split('T'), [y, mo, da] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number)
  let guess = Date.UTC(y, mo - 1, da, h, mi)
  for (let i = 0; i < 2; i++) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess)).map((x) => [x.type, x.value])); const as = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute); guess += Date.UTC(y, mo - 1, da, h, mi) - as }
  return new Date(guess)
}
export default function WorldTime({ mode = 'clock' }) {
  const [zones, setZones] = useLocal('tk-zones', [here, 'UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo'])
  const [add, setAdd] = useState('Asia/Dubai'), [now, setNow] = useState(new Date())
  const [from, setFrom] = useState(here), [dt, setDt] = useState(() => { const d = new Date(); d.setMinutes(0, 0, 0); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00` })
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t) }, [])
  const base = useMemo(() => (mode === 'convert' ? zoneTime(dt, from) : now), [mode, dt, from, now])
  const opts = <>{ZONES.map((z) => <option key={z} value={z}>{label(z)}</option>)}</>
  return (
    <div className="space-y-5">
      {mode === 'convert' && <div className="grid max-w-2xl gap-3 sm:grid-cols-2"><Field label="Date and time"><Input type="datetime-local" value={dt} onChange={(e) => setDt(e.target.value)} /></Field><Field label="In this time zone"><Select value={from} onChange={(e) => setFrom(e.target.value)}>{opts}</Select></Field></div>}
      <ul className="grid gap-3 sm:grid-cols-2">{zones.map((z) => <li key={z} className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4"><div className="min-w-0 flex-1"><div className="truncate font-semibold">{label(z)}{z === here && <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-bold text-accent">you</span>}</div><div className="text-[13px] text-muted">{fmt(base, z, { weekday: 'short', day: 'numeric', month: 'short' })} · {offset(base, z)}</div></div><div className="font-mono text-2xl font-bold tabular-nums">{fmt(base, z, { hour: '2-digit', minute: '2-digit', ...(mode === 'clock' ? { second: '2-digit' } : {}), hour12: false })}</div><button aria-label={`Remove ${z}`} className="cursor-pointer rounded p-1 text-muted hover:bg-soft" onClick={() => setZones(zones.filter((x) => x !== z))}><X size={15} /></button></li>)}</ul>
      <div className="flex max-w-lg items-end gap-2"><Field label="Add a place" className="flex-1"><Select value={add} onChange={(e) => setAdd(e.target.value)}>{opts}</Select></Field><Btn onClick={() => !zones.includes(add) && setZones([...zones, add])}><Plus size={15} />Add</Btn></div>
    </div>
  )
}
