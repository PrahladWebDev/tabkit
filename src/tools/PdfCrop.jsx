import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Select } from '../components/UI.jsx'
import { loadLib, MM, openPdf, pdfOk, renderPage } from '../lib/pdf.js'
import { baseName, downloadBlob } from '../lib/utils.js'

export default function PdfCrop() {
  const [file, setFile] = useState(null), [size, setSize] = useState(null), [unit, setUnit] = useState('mm')
  const [m, setM] = useState({ t: '10', r: '10', b: '10', l: '10' }), [err, setErr] = useState('')
  const cv = useRef(null)
  const load = async ([f]) => {
    try { const d = await openPdf(f), p = await d.getPage(1), vp = p.getViewport({ scale: 1 }); setFile(f); setSize([vp.width, vp.height]); setErr(''); setTimeout(() => renderPage(d, 1, 0.8, cv.current), 30) }
    catch { setErr('This PDF could not be read.') }
  }
  const k = unit === 'mm' ? MM : 1, pt = (key) => Math.max(0, (+m[key] || 0) * k)
  const set = (key, v) => setM((p) => ({ ...p, [key]: v }))
  const go = async () => {
    const d = await loadLib(file)
    d.getPages().forEach((p) => { const { width: w, height: h } = p.getSize(), x = pt('l'), y = pt('b'), cw = w - pt('l') - pt('r'), ch = h - pt('t') - pt('b'); if (cw > 10 && ch > 10) { p.setCropBox(x, y, cw, ch); p.setMediaBox(x, y, cw, ch) } })
    downloadBlob(new Blob([await d.save()], { type: 'application/pdf' }), `${baseName(file.name)}-cropped.pdf`)
  }
  if (!file) return <div className="space-y-3"><Dropzone accept={pdfOk} onFiles={load} title="Drop a PDF to crop its margins" />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="space-y-4">
        <Field label="Unit"><Select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="mm">Millimetres</option><option value="pt">Points (1/72 in)</option></Select></Field>
        <div className="grid grid-cols-2 gap-3">{[['t', 'Top'], ['r', 'Right'], ['b', 'Bottom'], ['l', 'Left']].map(([key, l]) => <Field key={key} label={`${l} (${unit})`}><Input type="number" min="0" value={m[key]} onChange={(e) => set(key, e.target.value)} /></Field>)}</div>
        <p className="text-[13px] text-muted">Applies to every page. The preview shows page 1; the cropped-away area is shaded.</p>
        <div className="flex gap-2"><Btn variant="primary" onClick={go}><Download size={15} />Crop and download</Btn><Btn onClick={() => setFile(null)}>New</Btn></div>
      </div>
      <div className="grid place-items-start overflow-auto rounded-xl border border-line bg-soft p-3">
        <div className="relative inline-block max-w-full"><canvas ref={cv} className="block max-w-full bg-white shadow" />
          {size && <div className="pointer-events-none absolute inset-0"><div className="absolute left-0 right-0 top-0 bg-ink/45" style={{ height: `${(pt('t') / size[1]) * 100}%` }} /><div className="absolute bottom-0 left-0 right-0 bg-ink/45" style={{ height: `${(pt('b') / size[1]) * 100}%` }} /><div className="absolute left-0 bg-ink/45" style={{ top: `${(pt('t') / size[1]) * 100}%`, bottom: `${(pt('b') / size[1]) * 100}%`, width: `${(pt('l') / size[0]) * 100}%` }} /><div className="absolute right-0 bg-ink/45" style={{ top: `${(pt('t') / size[1]) * 100}%`, bottom: `${(pt('b') / size[1]) * 100}%`, width: `${(pt('r') / size[0]) * 100}%` }} /></div>}</div>
      </div>
    </div>
  )
}
