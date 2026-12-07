import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Field, Input, Select } from '../components/UI.jsx'
import { downloadBlob } from '../lib/utils.js'

export default function PlaceholderImage() {
  const [o, setO] = useState({ w: '800', h: '450', bg: '#cfd6e4', fg: '#44506a', text: '', fmt: 'image/png' })
  const cv = useRef(null)
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  const w = Math.min(4000, Math.max(8, +o.w || 8)), h = Math.min(4000, Math.max(8, +o.h || 8))
  useEffect(() => {
    const c = cv.current; c.width = w; c.height = h; const x = c.getContext('2d')
    x.fillStyle = o.bg; x.fillRect(0, 0, w, h); x.strokeStyle = o.fg; x.globalAlpha = 0.25; x.lineWidth = Math.max(1, w / 400); x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke(); x.globalAlpha = 1
    const t = o.text || `${w} × ${h}`, fs = Math.max(10, Math.min(w / (t.length * 0.62), h / 3)); x.fillStyle = o.fg; x.font = `700 ${fs}px "Instrument Sans Variable", system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h / 2)
  }, [o, w, h])
  const save = () => cv.current.toBlob((b) => downloadBlob(b, `placeholder-${w}x${h}.${o.fmt === 'image/png' ? 'png' : o.fmt === 'image/jpeg' ? 'jpg' : 'webp'}`), o.fmt, 0.92)
  const svg = () => downloadBlob(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${o.bg}"/><text x="50%" y="50%" fill="${o.fg}" font-family="sans-serif" font-size="${Math.round(Math.min(w / 8, h / 3))}" font-weight="700" text-anchor="middle" dominant-baseline="middle">${(o.text || `${w} × ${h}`).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`], { type: 'image/svg+xml' }), `placeholder-${w}x${h}.svg`)
  return (
    <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3"><Field label="Width"><Input type="number" value={o.w} onChange={(e) => set('w', e.target.value)} /></Field><Field label="Height"><Input type="number" value={o.h} onChange={(e) => set('h', e.target.value)} /></Field></div>
        <div className="grid grid-cols-2 gap-3"><Field label="Background"><input type="color" className="h-10 w-full" value={o.bg} onChange={(e) => set('bg', e.target.value)} /></Field><Field label="Text"><input type="color" className="h-10 w-full" value={o.fg} onChange={(e) => set('fg', e.target.value)} /></Field></div>
        <Field label="Label (blank = size)"><Input value={o.text} onChange={(e) => set('text', e.target.value)} /></Field>
        <Field label="Raster format"><Select value={o.fmt} onChange={(e) => set('fmt', e.target.value)}><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></Select></Field>
        <div className="flex gap-2"><Btn variant="primary" className="flex-1" onClick={save}><Download size={15} />Image</Btn><Btn className="flex-1" onClick={svg}><Download size={15} />SVG</Btn></div>
      </div>
      <div className="grid place-items-center rounded-xl border border-line bg-soft p-3"><canvas ref={cv} className="max-h-[60vh] max-w-full" style={{ width: 'auto', height: 'auto' }} /></div>
    </div>
  )
}
