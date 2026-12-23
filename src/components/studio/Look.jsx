import { useEffect, useRef, useState } from 'react'
import { ADJUST, FILTERS, MIX, curveTable } from '../../lib/studio/fx.js'
import { Chip, Section, Slide } from './Shell.jsx'

// Filter previews, drawn from the picture that is being edited
export function FilterGrid({ look, onChange, source, fx }) {
  const box = useRef(null)
  useEffect(() => {
    if (!source || !fx) return
    const k = Math.max(120 / source.width, 90 / source.height), w = source.width * k, h = source.height * k
    const small = document.createElement('canvas'); small.width = 120; small.height = 90
    small.getContext('2d').drawImage(source, (120 - w) / 2, (90 - h) / 2, w, h)
    box.current?.querySelectorAll('canvas').forEach((c, i) => { const x = c.getContext('2d'); x.clearRect(0, 0, 120, 90); x.drawImage(i ? fx.render(small, 120, 90, { filter: FILTERS[i][0], adj: {} }) : small, 0, 0) })
  }, [source, fx])
  const cur = look.filter || 'none'
  return (
    <Section title="Filters">
      {cur !== 'none' && <Slide label="Strength" value={look.strength ?? 100} zero={100} onChange={(v) => onChange({ ...look, strength: v }, 'strength')} suffix="%" />}
      <div ref={box} className="grid grid-cols-3 gap-2">
        {FILTERS.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={cur === id} onClick={() => onChange({ ...look, filter: id, strength: 100 })} className={`cursor-pointer overflow-hidden rounded-lg border-2 text-[12px] font-semibold ${cur === id ? 'border-accent' : 'border-line hover:border-ink/40'}`}>
            <canvas width={120} height={90} className="block w-full bg-soft" /><span className="block truncate px-1 py-1">{name}</span>
          </button>
        ))}
      </div>
    </Section>
  )
}

const CH = [['rgb', 'All', 'var(--ink)'], ['r', 'Red', '#e03131'], ['g', 'Green', '#2f9e44'], ['b', 'Blue', '#2b4bff']]
function Curves({ look, onChange }) {
  const [ch, setCh] = useState('rgb')
  const svg = useRef(null), drag = useRef(null)
  const pts = look.curves?.[ch] || [[0, 0], [1, 1]]
  const save = (p, tag) => onChange({ ...look, curves: { ...look.curves, [ch]: p } }, tag)
  const at = (e) => { const b = svg.current.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)), Math.min(1, Math.max(0, 1 - (e.clientY - b.top) / b.height))] }
  const down = (e) => {
    const p = at(e)
    let i = pts.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.09)
    let list = pts
    if (i < 0) { list = [...pts, p].sort((a, b) => a[0] - b[0]); i = list.indexOf(p) }
    drag.current = { i, tag: `#c${Date.now()}` }; svg.current.setPointerCapture(e.pointerId)
    if (list !== pts) save(list, drag.current.tag)
  }
  const move = (e) => {
    const d = drag.current
    if (!d) return
    const p = at(e), n = pts.length, ends = d.i === 0 || d.i === n - 1
    if (!ends || n < 2) p[0] = Math.min(pts[d.i + 1][0] - 0.02, Math.max(pts[d.i - 1][0] + 0.02, p[0])); else p[0] = pts[d.i][0]
    save(pts.map((q, j) => (j === d.i ? p : q)), d.tag)
  }
  const table = curveTable(pts), col = CH.find((c) => c[0] === ch)[2]
  return (
    <Section title="Curves" right={look.curves && <button type="button" className="cursor-pointer text-[13px] font-semibold text-accent" onClick={() => onChange({ ...look, curves: undefined })}>Reset</button>}>
      <div className="flex gap-1.5">{CH.map(([id, n]) => <Chip key={id} on={ch === id} onClick={() => setCh(id)}>{n}</Chip>)}</div>
      <svg ref={svg} viewBox="0 0 100 100" onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
        onDoubleClick={(e) => { const p = at(e), i = pts.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.09); if (i > 0 && i < pts.length - 1) save(pts.filter((_, j) => j !== i)) }}
        className="block aspect-square w-full max-w-[280px] cursor-crosshair touch-none overflow-visible rounded-lg border border-line bg-soft" role="img" aria-label="Tone curve">
        <path d="M25 0V100M50 0V100M75 0V100M0 25H100M0 50H100M0 75H100M0 100L100 0" stroke="var(--line)" strokeWidth=".6" fill="none" />
        <path d={`M${[...table].map((y, i) => `${((i / 255) * 100).toFixed(1)} ${(100 - (y / 255) * 100).toFixed(1)}`).join('L')}`} fill="none" stroke={col} strokeWidth="1.6" />
        {pts.map((p, i) => <circle key={i} cx={p[0] * 100} cy={100 - p[1] * 100} r="3" fill="var(--surface)" stroke={col} strokeWidth="1.4" />)}
      </svg>
      <p className="text-[12.5px] text-muted">Tap to add a point, drag to bend, double-click a point to remove it.</p>
    </Section>
  )
}
function Mixer({ look, onChange }) {
  const [i, setI] = useState(0)
  const mix = look.mixer || MIX.map(() => [0, 0, 0])
  const set = (j, v) => onChange({ ...look, mixer: mix.map((m, a) => (a === i ? m.map((x, b) => (b === j ? v : x)) : m)) }, `mix${i}${j}`)
  return (
    <Section title="Color mixer">
      <div className="flex gap-2">{MIX.map(([n, c], j) => <button key={n} type="button" aria-label={n} title={n} aria-pressed={i === j} onClick={() => setI(j)} className={`h-8 w-8 cursor-pointer rounded-full ${i === j ? 'outline-2 outline-offset-2 outline-ink' : ''}`} style={{ background: c }} />)}</div>
      {['Hue', 'Saturation', 'Luminance'].map((n, j) => <Slide key={n} label={`${MIX[i][0]} ${n.toLowerCase()}`} value={mix[i][j]} min={-100} onChange={(v) => set(j, v)} />)}
    </Section>
  )
}
// onChange(look, tag)
export function AdjustPanel({ look, onChange }) {
  const adj = look.adj || {}
  return (
    <>
      {ADJUST.map(([title, list], i) => (
        <Section key={title} title={title} right={i === 0 && <button type="button" className="cursor-pointer text-[13px] font-semibold text-accent" onClick={() => onChange({ ...look, adj: {}, curves: undefined, mixer: undefined })}>Reset all</button>}>
          {list.map(([k, n, min = -100]) => (k === 'focus' && !adj.blur ? null : <Slide key={k} label={n} value={adj[k] || 0} min={min} onChange={(v) => onChange({ ...look, adj: { ...adj, [k]: v } }, k)} />))}
        </Section>
      ))}
      <Curves look={look} onChange={onChange} />
      <Mixer look={look} onChange={onChange} />
    </>
  )
}
