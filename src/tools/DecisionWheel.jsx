import { useEffect, useRef, useState } from 'react'
import { Btn, Textarea } from '../components/UI.jsx'

const COLORS = ['#2b4bff', '#e8890c', '#0f9d8a', '#d6336c', '#8e44ec', '#2f9e44', '#e03131', '#1c7ed6', '#f08c00', '#12b886']
export default function DecisionWheel() {
  const [raw, setRaw] = useState('Pizza\nTacos\nSushi\nCurry\nSalad')
  const [angle, setAngle] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winner, setWinner] = useState('')
  const cv = useRef(null)
  const items = raw.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 40)

  useEffect(() => {
    const c = cv.current, x = c.getContext('2d'), S = c.width, r = S / 2 - 6, n = items.length
    x.clearRect(0, 0, S, S)
    if (!n) return
    const step = (Math.PI * 2) / n
    items.forEach((t, i) => {
      const a = angle + i * step
      x.beginPath(); x.moveTo(S / 2, S / 2); x.arc(S / 2, S / 2, r, a, a + step); x.closePath()
      x.fillStyle = COLORS[i % COLORS.length]; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke()
      x.save(); x.translate(S / 2, S / 2); x.rotate(a + step / 2); x.fillStyle = '#fff'; x.font = '700 18px sans-serif'; x.textAlign = 'right'; x.textBaseline = 'middle'
      x.fillText(t.length > 18 ? t.slice(0, 17) + '…' : t, r - 14, 0); x.restore()
    })
    x.beginPath(); x.arc(S / 2, S / 2, 18, 0, 7); x.fillStyle = '#fff'; x.fill()
  }, [items.join('|'), angle])

  const spin = () => {
    if (spinning || items.length < 2) return
    setSpinning(true); setWinner('')
    const start = angle, total = Math.PI * 2 * (5 + Math.random() * 3) + Math.random() * Math.PI * 2, t0 = performance.now(), dur = 4500
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - (1 - p) ** 4, a = start + total * e
      setAngle(a)
      if (p < 1) requestAnimationFrame(tick)
      else {
        const n = items.length, step = (Math.PI * 2) / n, pointer = (((-Math.PI / 2 - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
        setWinner(items[Math.floor(pointer / step) % n]); setSpinning(false)
      }
    }
    requestAnimationFrame(tick)
  }
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
      <div className="relative mx-auto w-full max-w-[420px]">
        <div className="absolute left-1/2 top-0 z-10 h-0 w-0 -translate-x-1/2 border-x-[12px] border-t-[22px] border-x-transparent border-t-ink" />
        <canvas ref={cv} width="480" height="480" className="w-full" />
      </div>
      <div className="space-y-3">
        <label className="label" htmlFor="opts">Options, one per line</label>
        <Textarea id="opts" rows={9} value={raw} onChange={(e) => { setRaw(e.target.value); setWinner('') }} />
        <Btn variant="primary" className="w-full" onClick={spin} disabled={spinning || items.length < 2}>{spinning ? 'Spinning…' : 'Spin the wheel'}</Btn>
        {items.length < 2 && <p className="text-sm text-muted">Add at least two options.</p>}
        {winner && <div className="rounded-2xl bg-ink p-4 text-center text-bg" role="status"><div className="text-xs opacity-70">The wheel says</div><div className="font-display text-2xl font-extrabold">{winner}</div><button className="mt-2 cursor-pointer text-xs underline opacity-80" onClick={() => { setRaw(items.filter((i) => i !== winner).join('\n')); setWinner('') }}>Remove this option</button></div>}
      </div>
    </div>
  )
}
