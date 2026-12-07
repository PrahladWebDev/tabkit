import { useEffect, useRef, useState } from 'react'
import { Btn, CopyBtn, Dropzone } from '../components/UI.jsx'

const hex = (r, g, b) => '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
export default function ColorFromImage() {
  const [file, setFile] = useState(null)
  const [pal, setPal] = useState([]), [picked, setPicked] = useState(null)
  const cv = useRef(null)
  useEffect(() => {
    if (!file) return
    let live = true
    createImageBitmap(file).then((b) => {
      if (!live) return
      const c = cv.current, k = Math.min(1, 900 / Math.max(b.width, b.height)); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k)
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, c.width, c.height)
      const d = x.getImageData(0, 0, c.width, c.height).data, bins = new Map()
      for (let i = 0; i < d.length; i += 16) { if (d[i + 3] < 128) continue; const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4); const e = bins.get(key) || [0, 0, 0, 0]; e[0] += d[i]; e[1] += d[i + 1]; e[2] += d[i + 2]; e[3]++; bins.set(key, e) }
      const all = [...bins.values()].sort((a, b) => b[3] - a[3]).map((e) => [Math.round(e[0] / e[3]), Math.round(e[1] / e[3]), Math.round(e[2] / e[3]), e[3]])
      const out = []; for (const c2 of all) { if (out.every((p) => Math.hypot(p[0] - c2[0], p[1] - c2[1], p[2] - c2[2]) > 48)) out.push(c2); if (out.length === 8) break }
      const tot = out.reduce((s, p) => s + p[3], 0); setPal(out.map((p) => ({ hex: hex(p[0], p[1], p[2]), pct: Math.round((p[3] / tot) * 100) })))
    })
    return () => { live = false }
  }, [file])
  const pick = (e) => { const c = cv.current, r = c.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * c.width), y = Math.floor(((e.clientY - r.top) / r.height) * c.height); const [R, G, B] = c.getContext('2d').getImageData(x, y, 1, 1).data; setPicked({ hex: hex(R, G, B), rgb: `rgb(${R}, ${G}, ${B})` }) }
  if (!file) return <Dropzone accept="image/*" onFiles={([f]) => setFile(f)} title="Drop an image to get its colors" />
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div><canvas ref={cv} onClick={pick} className="max-h-[60vh] w-full cursor-crosshair rounded-xl border border-line object-contain" /><p className="mt-2 text-[13px] text-muted">Click anywhere on the image to pick an exact pixel.</p></div>
        <div className="space-y-3">
          {picked && <div className="flex items-center gap-3 rounded-xl border border-line p-3"><span className="h-12 w-12 rounded-lg border border-line" style={{ background: picked.hex }} /><div className="min-w-0 flex-1 font-mono text-[13px]"><div>{picked.hex}</div><div className="text-muted">{picked.rgb}</div></div><CopyBtn text={picked.hex} label="" /></div>}
          <div className="label">Dominant colors</div>
          <ul className="space-y-1.5">{pal.map((p) => <li key={p.hex} className="flex items-center gap-3 rounded-xl bg-soft px-3 py-2"><span className="h-8 w-8 rounded-md border border-line" style={{ background: p.hex }} /><span className="flex-1 font-mono text-sm">{p.hex}</span><span className="text-xs text-muted">{p.pct}%</span><CopyBtn text={p.hex} label="" /></li>)}</ul>
        </div>
      </div>
      <Btn onClick={() => { setFile(null); setPal([]); setPicked(null) }}>Choose another image</Btn>
    </div>
  )
}
