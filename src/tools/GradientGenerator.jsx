import { useMemo, useState } from 'react'
import { Plus, Shuffle, X } from 'lucide-react'
import { Btn, CopyBtn, Range, Seg } from '../components/UI.jsx'

const PRESETS = [
  [['#2b4bff', 0], ['#ffe45c', 100]], [['#ff6b6b', 0], ['#845ef7', 100]], [['#12b886', 0], ['#4dabf7', 100]],
  [['#ff922b', 0], ['#e64980', 100]], [['#0b1220', 0], ['#3b5bdb', 100]],
]
const rand = () => '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')

export default function GradientGenerator() {
  const [type, setType] = useState('linear')
  const [angle, setAngle] = useState(135)
  const [stops, setStops] = useState(PRESETS[0])
  const css = useMemo(() => {
    const s = [...stops].sort((a, b) => a[1] - b[1]).map(([c, p]) => `${c} ${p}%`).join(', ')
    return type === 'linear' ? `linear-gradient(${angle}deg, ${s})` : type === 'radial' ? `radial-gradient(circle at center, ${s})` : `conic-gradient(from ${angle}deg at 50% 50%, ${s})`
  }, [type, angle, stops])
  const set = (i, k, v) => setStops((s) => s.map((x, j) => (j === i ? (k === 0 ? [v, x[1]] : [x[0], v]) : x)))
  const out = `background: ${css};`
  return (
    <div className="space-y-5">
      <div className="h-56 rounded-2xl border border-line" style={{ background: css }} role="img" aria-label="Gradient preview" />
      <div className="flex flex-wrap items-center gap-4">
        <Seg value={type} onChange={setType} options={[['linear', 'Linear'], ['radial', 'Radial'], ['conic', 'Conic']]} />
        {type !== 'radial' && <div className="w-56"><Range label="Angle" value={angle} onChange={setAngle} min={0} max={360} suffix="°" /></div>}
        <div className="ml-auto flex gap-2">
          <Btn size="sm" onClick={() => setStops([[rand(), 0], [rand(), 100]])}><Shuffle size={14} />Random</Btn>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p, i) => <button key={i} aria-label={`Preset ${i + 1}`} onClick={() => setStops(p)} className="h-9 w-16 cursor-pointer rounded-lg border border-line" style={{ background: `linear-gradient(90deg, ${p[0][0]}, ${p[1][0]})` }} />)}
      </div>
      <div className="space-y-2">
        {stops.map(([c, p], i) => (
          <div key={i} className="flex items-center gap-3">
            <input type="color" aria-label={`Stop ${i + 1} color`} className="h-10 w-12" value={c} onChange={(e) => set(i, 0, e.target.value)} />
            <input type="range" aria-label={`Stop ${i + 1} position`} className="flex-1" min={0} max={100} value={p} onChange={(e) => set(i, 1, +e.target.value)} />
            <span className="w-12 text-right font-mono text-sm">{p}%</span>
            <button aria-label="Remove stop" disabled={stops.length <= 2} onClick={() => setStops((s) => s.filter((_, j) => j !== i))} className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-soft disabled:opacity-30"><X size={16} /></button>
          </div>
        ))}
        {stops.length < 6 && <Btn size="sm" onClick={() => setStops((s) => [...s, [rand(), 50]])}><Plus size={14} />Add color stop</Btn>}
      </div>
      <div className="flex items-start justify-between gap-3 rounded-xl bg-soft p-4">
        <code className="break-all font-mono text-[13px]">{out}</code><CopyBtn text={out} />
      </div>
    </div>
  )
}
