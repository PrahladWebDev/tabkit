import { useState } from 'react'
import { Btn } from '../components/UI.jsx'

function Pick({ label, onPick }) {
  return (
    <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-surface p-6 text-center hover:border-accent/60">
      <span className="font-display text-lg font-semibold">{label}</span><span className="text-sm text-muted">Click to choose an image</span>
      <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; if (f) onPick(URL.createObjectURL(f)); e.target.value = '' }} />
    </label>
  )
}
export default function ImageCompare() {
  const [a, setA] = useState(null)
  const [b, setB] = useState(null)
  const [pct, setPct] = useState(50)
  if (!a || !b) return (
    <div className="grid gap-4 sm:grid-cols-2">
      {a ? <img src={a} alt="Before" className="max-h-60 rounded-xl" /> : <Pick label="Before image" onPick={setA} />}
      {b ? <img src={b} alt="After" className="max-h-60 rounded-xl" /> : <Pick label="After image" onPick={setB} />}
    </div>
  )
  return (
    <div className="space-y-4">
      <div className="relative mx-auto w-fit max-w-full select-none overflow-hidden rounded-xl border border-line">
        <img src={b} alt="After" className="block max-h-[70vh] max-w-full" draggable="false" />
        <img src={a} alt="Before" className="absolute inset-0 h-full w-full object-fill" style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }} draggable="false" />
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.4)]" style={{ left: `${pct}%` }} />
        <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">Before</span>
        <span className="absolute right-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">After</span>
      </div>
      <input type="range" min="0" max="100" value={pct} onChange={(e) => setPct(+e.target.value)} className="w-full" aria-label="Slide to compare" />
      <Btn size="sm" onClick={() => { setA(null); setB(null) }}>Choose new images</Btn>
    </div>
  )
}
