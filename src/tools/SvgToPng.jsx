import { useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Select, Textarea } from '../components/UI.jsx'
import { downloadBlob } from '../lib/utils.js'

export default function SvgToPng() {
  const [svg, setSvg] = useState('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#2b4bff"/><path d="M38 62l16 16 30-34" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>')
  const [scale, setScale] = useState('4'), [bg, setBg] = useState('none'), [fmt, setFmt] = useState('image/png'), [err, setErr] = useState('')
  const url = (() => { try { return URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) } catch { return '' } })()
  const dims = () => { const d = new DOMParser().parseFromString(svg, 'image/svg+xml'), r = d.documentElement; if (r.nodeName !== 'svg') throw new Error('That is not valid SVG.'); const vb = (r.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number); const w = parseFloat(r.getAttribute('width')) || vb[2] || 300, h = parseFloat(r.getAttribute('height')) || vb[3] || 150; return [w, h] }
  const go = async () => {
    try {
      const [w, h] = dims(), k = +scale, img = new Image()
      const x = new Blob([svg.includes('xmlns') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')], { type: 'image/svg+xml' }), u = URL.createObjectURL(x)
      await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('The browser could not render this SVG.')); img.src = u })
      const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const ctx = c.getContext('2d')
      if (bg !== 'none') { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height) } else if (fmt === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height) }
      ctx.drawImage(img, 0, 0, c.width, c.height); c.toBlob((b) => downloadBlob(b, `image.${fmt === 'image/png' ? 'png' : fmt === 'image/jpeg' ? 'jpg' : 'webp'}`), fmt, 0.95); setErr('')
    } catch (e) { setErr(e.message) }
  }
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-3">
        <Textarea className="h-72 w-full" value={svg} onChange={(e) => setSvg(e.target.value)} aria-label="SVG code" />
        <Dropzone accept=".svg,image/svg+xml" onFiles={async ([f]) => setSvg(await f.text())} title="Or drop an .svg file" />
      </div>
      <div className="space-y-4">
        <div className="grid h-56 place-items-center rounded-xl border border-line bg-[repeating-conic-gradient(var(--soft)_0%_25%,transparent_0%_50%)] [background-size:16px_16px] p-4"><img src={url} alt="SVG preview" className="max-h-full max-w-full" /></div>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Scale"><Select value={scale} onChange={(e) => setScale(e.target.value)}>{['1', '2', '3', '4', '8'].map((s) => <option key={s} value={s}>{s}×</option>)}</Select></Field>
          <Field label="Format"><Select value={fmt} onChange={(e) => setFmt(e.target.value)}><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></Select></Field>
          <Field label="Background"><Select value={bg === 'none' ? 'none' : 'c'} onChange={(e) => setBg(e.target.value === 'none' ? 'none' : '#ffffff')}><option value="none">Transparent</option><option value="c">Color</option></Select></Field>
        </div>
        {bg !== 'none' && <input type="color" className="h-10 w-24" value={bg} onChange={(e) => setBg(e.target.value)} aria-label="Background color" />}
        <Btn variant="primary" onClick={go}><Download size={15} />Convert and download</Btn>
        {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
      </div>
    </div>
  )
}
