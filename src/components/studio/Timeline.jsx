import { useEffect, useMemo, useRef, useState } from 'react'
import { Image as Pic, Music, Type, Video } from 'lucide-react'
import { clipDur, spansOf } from '../../lib/studio/video.js'

const EDGE = 12
let drags = 0
// Puts overlapping items on separate rows.
function lanes(items) {
  const ends = [], row = {}
  for (const o of [...items].sort((a, b) => a.start - b.start)) { let i = ends.findIndex((e) => e <= o.start + 0.001); if (i < 0) i = ends.length; ends[i] = o.end; row[o.id] = i }
  return { row, n: Math.max(1, ends.length) }
}
function Wave({ asset, item, w, h }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current, W = Math.min(2000, Math.max(1, Math.round(w))), x = c.getContext('2d'); c.width = W; c.height = h
    const pk = asset?.peaks
    if (!pk) return
    x.fillStyle = 'rgba(255,255,255,.75)'
    const from = item.in || 0, len = (item.end - item.start) * item.speed
    for (let i = 0; i < W; i += 2) { const v = pk[Math.floor((from + (i / W) * len) * 20)] || 0, q = Math.max(1, v * h * 0.9); x.fillRect(i, (h - q) / 2, 1.3, q) }
  }, [asset?.peaks, item.in, item.start, item.end, item.speed, w, h])
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
}

export function Timeline({ p, t, z, len, sel, setSel, assets, change, seek, scrub, scroller }) {
  const [drop, setDrop] = useState(null)
  const drag = useRef(null), body = useRef(null)
  const spans = spansOf(p.clips), over = useMemo(() => lanes(p.over), [p.over]), snd = useMemo(() => lanes(p.sounds), [p.sounds])
  const width = Math.max(len * z + 160, 200)
  const step = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((s) => s * z >= 60) || 1200
  const timeAt = (e) => (e.clientX - body.current.getBoundingClientRect().left) / z
  const snaps = (id) => [0, t, ...spans.flatMap((s) => [s.start, s.end]), ...[...p.over, ...p.sounds].filter((o) => o.id !== id).flatMap((o) => [o.start, o.end])]
  const snap = (v, list) => { const n = list.reduce((b, q) => (Math.abs(q - v) < Math.abs(b - v) ? q : b), Infinity); return Math.abs(n - v) * z < 8 ? n : v }

  const start = (e, kind, item, part) => {
    if (e.button) return
    e.stopPropagation()
    const was = sel === item.id
    setSel(item.id)
    // On a touch screen the first tap selects; only a selected item can be dragged, so swiping still scrolls the timeline.
    if (e.pointerType !== 'mouse' && !was) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { kind, part, item, x: e.clientX, at: timeAt(e), tag: `#t${++drags}`, list: snaps(item.id), span: spans.find((s) => s.clip === item) }
  }
  const move = (e) => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.abs(e.clientX - d.x) < 4) return
    d.moved = true
    const dt = timeAt(e) - d.at, { item, part } = d, a = assets[item.asset]
    if (d.kind === 'clips') {
      if (part === 'move') { const at = timeAt(e), i = spans.findIndex((s) => at < (s.start + s.end) / 2); setDrop(i < 0 ? spans.length : i); return }
      const edit = (q) => change((c) => ({ ...c, clips: c.clips.map((k) => (k.id === item.id ? { ...k, ...q } : k)) }), d.tag)
      const still = item.kind === 'image'
      if (part === 'l') edit(still ? { out: Math.max(0.2, item.out - dt) } : { in: Math.min(item.out - 0.1 * item.speed, Math.max(0, item.in + dt * item.speed)) })
      else { const end = snap(d.span.end + dt, d.list.filter((q) => q !== d.span.end)); edit({ out: Math.min(still ? 600 : a.dur, Math.max(item.in + 0.1 * item.speed, item.in + (end - d.span.start) * item.speed)) }) }
      return
    }
    const edit = (q) => change((c) => ({ ...c, [d.kind]: c[d.kind].map((k) => (k.id === item.id ? { ...k, ...q } : k)) }), d.tag)
    const timed = item.type !== 'text' && item.kind !== 'image', sp = item.speed || 1
    if (part === 'move') { const l = item.end - item.start; let s = snap(item.start + dt, d.list); if (s === item.start + dt) s = snap(item.end + dt, d.list) - l; s = Math.max(0, s); edit({ start: s, end: s + l }) }
    else if (part === 'l') { const s = Math.min(item.end - 0.1, Math.max(timed ? item.start - item.in / sp : 0, 0, snap(item.start + dt, d.list))); edit({ start: s, ...(timed ? { in: Math.max(0, item.in + (s - item.start) * sp) } : {}) }) }
    else edit({ end: Math.max(item.start + 0.1, Math.min(timed ? item.start + (a.dur - item.in) / sp : Infinity, snap(item.end + dt, d.list))) })
  }
  const end = () => {
    const d = drag.current; drag.current = null
    if (d?.moved && d.part === 'move' && d.kind === 'clips' && drop !== null) change((c) => { const i = c.clips.findIndex((k) => k.id === d.item.id), to = drop > i ? drop - 1 : drop; if (i < 0 || to === i) return c; const l = [...c.clips]; l.splice(to, 0, l.splice(i, 1)[0]); return { ...c, clips: l } })
    setDrop(null)
  }
  const handlers = (kind, item, part) => ({ onPointerDown: (e) => start(e, kind, item, part), onPointerMove: move, onPointerUp: end, onPointerCancel: end })
  const grips = (kind, item) => sel === item.id && ['l', 'r'].map((s) => <span key={s} {...handlers(kind, item, s)} aria-hidden="true" className={`absolute inset-y-0 z-10 grid cursor-ew-resize touch-none place-items-center bg-accent ${s === 'l' ? 'left-0 rounded-l-md' : 'right-0 rounded-r-md'}`} style={{ width: EDGE }}><i className="h-4 w-0.5 rounded bg-white" /></span>)
  const bar = (kind, o, row, color, icon, label, extra) => {
    const w = Math.max(6, (o.end - o.start) * z)
    return (
      <div key={o.id} role="button" tabIndex={-1} aria-label={label} title={label} {...handlers(kind, o, 'move')} className={`absolute h-8 cursor-grab overflow-hidden rounded-md text-[11.5px] font-semibold text-white ${sel === o.id ? 'touch-none outline-2 outline-accent' : ''}`} style={{ left: o.start * z, width: w, top: row * 36, background: color }}>
        {extra?.(w)}<span className="pointer-events-none absolute inset-y-0 left-4 flex items-center gap-1 whitespace-nowrap [text-shadow:0_1px_2px_rgba(0,0,0,.6)]">{icon}{label}</span>{grips(kind, o)}
      </div>
    )
  }
  const scrubbing = useRef(false)
  return (
    <div ref={scroller} data-timeline className="relative max-h-[230px] overflow-auto overscroll-x-contain bg-bg" onPointerDown={(e) => { if (e.target === e.currentTarget || e.target.dataset.empty) setSel(null) }}>
      <div ref={body} className="relative ml-3 select-none pb-3" style={{ width }}>
        <div className="sticky top-0 z-20 h-7 cursor-pointer touch-none bg-bg"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); scrubbing.current = true; scrub(true); seek(timeAt(e)) }} onPointerMove={(e) => scrubbing.current && seek(timeAt(e))} onPointerUp={() => { scrubbing.current = false; scrub(false) }} onPointerCancel={() => { scrubbing.current = false; scrub(false) }}>
          {Array.from({ length: Math.floor(width / z / step) + 1 }, (_, i) => <span key={i} className="pointer-events-none absolute bottom-0 h-2 border-l border-muted/50 font-mono text-[10px] text-muted" style={{ left: i * step * z }}><span className="absolute -top-3.5 left-1">{step < 1 ? `${+(i * step).toFixed(2)}s` : `${Math.floor((i * step) / 60)}:${String((i * step) % 60).padStart(2, '0')}`}</span></span>)}
        </div>
        <div data-empty="1" className="relative mt-1 h-16">
          {spans.map((s) => {
            const c = s.clip, a = assets[c.asset], w = clipDur(c) * z, n = Math.max(1, Math.ceil(w / 84))
            return (
              <div key={c.id} role="button" tabIndex={-1} aria-label={`Clip ${s.i + 1}: ${c.name}`} title={c.name} {...handlers('clips', c, 'move')} className={`absolute top-0 h-16 cursor-grab overflow-hidden rounded-md bg-[#26334d] ${sel === c.id ? 'z-[5] touch-none outline-2 outline-accent' : ''}`} style={{ left: s.start * z, width: Math.max(6, w - 2) }}>
                <div className="pointer-events-none flex h-full">{a?.thumbs?.length > 0 && Array.from({ length: Math.min(n, 200) }, (_, i) => <img key={i} alt="" draggable={false} src={a.thumbs[Math.min(a.thumbs.length - 1, Math.floor(((c.in + ((i + 0.5) / n) * (c.out - c.in)) / (a.dur || 1)) * a.thumbs.length))] || a.thumbs[0]} className="h-full w-[84px] max-w-none shrink-0 object-cover" />)}</div>
                <span className="pointer-events-none absolute bottom-1 left-4 flex gap-1 rounded bg-black/60 px-1 text-[10.5px] font-semibold text-white">{clipDur(c).toFixed(1)}s{c.speed !== 1 && ` · ${c.speed}×`}{c.kind === 'video' && !c.volume && ' · muted'}</span>
                {grips('clips', c)}
              </div>
            )
          })}
          {spans.filter((s) => s.over > 0).map((s) => <span key={s.clip.id} aria-hidden="true" className="pointer-events-none absolute top-0 z-[6] h-16 rounded-sm bg-[repeating-linear-gradient(45deg,rgba(255,228,92,.55)_0_4px,transparent_4px_8px)]" style={{ left: s.start * z, width: s.over * z }} />)}
          {drop !== null && <span className="pointer-events-none absolute -top-1 z-10 h-[72px] w-1 rounded bg-accent" style={{ left: (spans[drop] ? spans[drop].start : spans.at(-1).end) * z - 2 }} />}
        </div>
        {p.over.length > 0 && <div data-empty="1" className="relative mt-2" style={{ height: over.n * 36 }}>{p.over.map((o) => bar('over', o, over.row[o.id], o.type === 'text' ? '#8e44ec' : '#d6336c', o.type === 'text' ? <Type size={12} /> : o.kind === 'image' ? <Pic size={12} /> : <Video size={12} />, o.type === 'text' ? o.text.replace(/\n/g, ' ') : o.name))}</div>}
        {p.sounds.length > 0 && <div data-empty="1" className="relative mt-2" style={{ height: snd.n * 36 }}>{p.sounds.map((o) => bar('sounds', o, snd.row[o.id], '#0f9d8a', <Music size={12} />, o.name, (w) => <Wave asset={assets[o.asset]} item={o} w={w} h={32} />))}</div>}
        <div className="pointer-events-none absolute inset-y-0 z-30 w-px bg-[#e03131]" style={{ left: t * z }}><span className="absolute -left-[5px] top-0 h-3 w-[11px] rounded-sm bg-[#e03131]" /></div>
      </div>
    </div>
  )
}
