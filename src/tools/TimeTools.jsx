import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, Flag } from 'lucide-react'
import { Btn, Field, Input } from '../components/UI.jsx'

const beep = () => { try { const c = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.25, 0.5].forEach((t) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.2, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.2); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.22) }); setTimeout(() => c.close(), 1500) } catch {} }
const fmt = (ms, cs = false) => { const t = Math.max(0, ms), h = Math.floor(t / 3600000), m = Math.floor((t % 3600000) / 60000), s = Math.floor((t % 60000) / 1000); return `${h ? h + ':' : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s).padStart(2, '0')}${cs ? '.' + String(Math.floor((t % 1000) / 10)).padStart(2, '0') : ''}` }
const Big = ({ children, sub }) => <div className="rounded-2xl bg-ink p-8 text-center text-bg"><div className="font-mono text-6xl font-extrabold tabular-nums sm:text-7xl">{children}</div>{sub && <div className="mt-2 text-sm opacity-70">{sub}</div>}</div>

function useTicker(running, cb) { const r = useRef(cb); r.current = cb; useEffect(() => { if (!running) return; const t = setInterval(() => r.current(), 50); return () => clearInterval(t) }, [running]) }

function Stopwatch() {
  const [run, setRun] = useState(false), [el, setEl] = useState(0), [laps, setLaps] = useState([]), t0 = useRef(0)
  useTicker(run, () => setEl(performance.now() - t0.current))
  const toggle = () => { if (!run) t0.current = performance.now() - el; else setEl(performance.now() - t0.current); setRun(!run) }
  return <div className="space-y-4"><Big>{fmt(el, true)}</Big><div className="flex justify-center gap-2"><Btn variant="primary" onClick={toggle}>{run ? <><Pause size={15} />Pause</> : <><Play size={15} />{el ? 'Resume' : 'Start'}</>}</Btn><Btn disabled={!run} onClick={() => setLaps((l) => [el, ...l])}><Flag size={15} />Lap</Btn><Btn onClick={() => { setRun(false); setEl(0); setLaps([]) }}><RotateCcw size={15} />Reset</Btn></div>
    {laps.length > 0 && <ol className="mx-auto max-w-sm divide-y divide-line rounded-xl border border-line bg-surface">{laps.map((l, i) => <li key={i} className="flex justify-between px-4 py-2 font-mono text-sm"><span className="text-muted">Lap {laps.length - i}</span><span>{fmt(l, true)}</span><span className="text-muted">+{fmt(l - (laps[i + 1] || 0), true)}</span></li>)}</ol>}</div>
}
function Timer({ pomodoro }) {
  const [mins, setMins] = useState(pomodoro ? '25' : '5'), [secs, setSecs] = useState('0'), [left, setLeft] = useState(null), [run, setRun] = useState(false), [phase, setPhase] = useState('Focus'), [done, setDone] = useState(0), end = useRef(0)
  const total = (pomodoro ? { Focus: 25, Break: 5, 'Long break': 15 }[phase] * 60 : +mins * 60 + +secs) * 1000
  const shown = left ?? total
  useTicker(run, () => { const r = end.current - Date.now(); if (r <= 0) { setRun(false); setLeft(0); beep(); if (pomodoro) { setDone((d) => d + (phase === 'Focus' ? 1 : 0)); setTimeout(() => { setPhase(phase === 'Focus' ? ((done + 1) % 4 === 0 ? 'Long break' : 'Break') : 'Focus'); setLeft(null) }, 800) } } else setLeft(r) })
  useEffect(() => { document.title = run ? `${fmt(shown)} · Tabkit` : document.title.replace(/^[\d:]+ · /, ''); return () => { document.title = document.title.replace(/^[\d:]+ · /, '') } }, [run, shown])
  const start = () => { end.current = Date.now() + (left && left > 0 ? left : total); setRun(true); setLeft(left && left > 0 ? left : total) }
  return <div className="space-y-4">{!pomodoro && <div className="flex max-w-xs gap-3"><Field label="Minutes"><Input type="number" min="0" value={mins} onChange={(e) => { setMins(e.target.value); setLeft(null) }} /></Field><Field label="Seconds"><Input type="number" min="0" max="59" value={secs} onChange={(e) => { setSecs(e.target.value); setLeft(null) }} /></Field></div>}
    <Big sub={pomodoro ? `${phase} · ${done} focus session${done === 1 ? '' : 's'} done` : left === 0 ? 'Time is up' : ''}>{fmt(shown + (run ? 999 : 0))}</Big>
    <div className="flex justify-center gap-2"><Btn variant="primary" disabled={total <= 0} onClick={run ? () => setRun(false) : start}>{run ? <><Pause size={15} />Pause</> : <><Play size={15} />{left ? 'Resume' : 'Start'}</>}</Btn><Btn onClick={() => { setRun(false); setLeft(null) }}><RotateCcw size={15} />Reset</Btn>{pomodoro && <Btn onClick={() => { setRun(false); setLeft(null); setPhase(phase === 'Focus' ? 'Break' : 'Focus') }}>Skip</Btn>}</div>
    <p className="text-center text-[13px] text-muted">Keep this tab open. A sound plays when time is up{pomodoro ? '. 25 min focus, 5 min break, a long break every fourth round.' : '.'}</p></div>
}
function Countdown() {
  const [d, setD] = useState(() => `${new Date().getFullYear() + 1}-01-01`), [t, setT] = useState('00:00'), [now, setNow] = useState(Date.now())
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i) }, [])
  const target = new Date(`${d}T${t || '00:00'}`).getTime(), diff = target - now, ok = !Number.isNaN(target)
  const parts = ok ? [['days', Math.floor(Math.abs(diff) / 864e5)], ['hours', Math.floor((Math.abs(diff) % 864e5) / 36e5)], ['minutes', Math.floor((Math.abs(diff) % 36e5) / 6e4)], ['seconds', Math.floor((Math.abs(diff) % 6e4) / 1e3)]] : []
  return <div className="space-y-4"><div className="grid max-w-md grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-3"><Field label="Date"><Input type="date" value={d} onChange={(e) => setD(e.target.value)} /></Field><Field label="Time"><Input type="time" value={t} onChange={(e) => setT(e.target.value)} /></Field></div>
    {ok && <><div className="grid grid-cols-4 gap-3">{parts.map(([l, v]) => <div key={l} className="rounded-2xl bg-ink p-4 text-center text-bg"><div className="font-mono text-4xl font-extrabold tabular-nums sm:text-5xl">{String(v).padStart(2, '0')}</div><div className="text-xs opacity-70">{l}</div></div>)}</div><p className="text-center text-sm text-muted">{diff >= 0 ? 'until' : 'since'} {new Date(target).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })}</p></>}</div>
}
export default function TimeTools({ mode }) { return { stopwatch: <Stopwatch />, timer: <Timer />, pomodoro: <Timer pomodoro />, countdown: <Countdown /> }[mode] }
