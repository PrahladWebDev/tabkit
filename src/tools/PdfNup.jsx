import { useState } from 'react'
import { PDFDocument, rgb } from 'pdf-lib'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Select, Toggle } from '../components/UI.jsx'
import { pdfOk } from '../lib/pdf.js'
import { baseName, downloadBlob } from '../lib/utils.js'

const SIZES = { A4: [595.28, 841.89], Letter: [612, 792] }
export default function PdfNup() {
  const [file, setFile] = useState(null), [o, setO] = useState({ layout: '2x1', size: 'A4', border: true }), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  const go = async () => {
    setBusy(true); setErr('')
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }), out = await PDFDocument.create()
      const [cols, rows] = o.layout.split('x').map(Number), per = cols * rows, n = src.getPageCount()
      const [pw, ph] = SIZES[o.size], [W, H] = cols > rows ? [ph, pw] : [pw, ph], g = 14, cw = (W - g * (cols + 1)) / cols, ch = (H - g * (rows + 1)) / rows
      const emb = await out.embedPages(src.getPages())
      for (let s = 0; s < n; s += per) {
        const sheet = out.addPage([W, H])
        for (let k = 0; k < per && s + k < n; k++) {
          const e = emb[s + k], sc = Math.min(cw / e.width, ch / e.height), w = e.width * sc, h = e.height * sc, c = k % cols, r = Math.floor(k / cols)
          const x = g + c * (cw + g) + (cw - w) / 2, y = H - g - (r + 1) * ch - r * g + (ch - h) / 2
          sheet.drawPage(e, { x, y, width: w, height: h }); if (o.border) sheet.drawRectangle({ x, y, width: w, height: h, borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.5 })
        }
      }
      downloadBlob(new Blob([await out.save()], { type: 'application/pdf' }), `${baseName(file.name)}-${o.layout}.pdf`)
    } catch { setErr('Could not process this PDF.') }
    setBusy(false)
  }
  if (!file) return <Dropzone accept={pdfOk} onFiles={([f]) => setFile(f)} title="Drop a PDF to put several pages on one sheet" />
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name}</span><Btn size="sm" onClick={() => setFile(null)}>Choose another</Btn></div>
      <div className="grid max-w-xl gap-4 sm:grid-cols-2">
        <Field label="Pages per sheet"><Select value={o.layout} onChange={(e) => set('layout', e.target.value)}><option value="2x1">2 (side by side)</option><option value="1x2">2 (stacked)</option><option value="2x2">4</option><option value="3x2">6</option><option value="3x3">9</option></Select></Field>
        <Field label="Sheet size"><Select value={o.size} onChange={(e) => set('size', e.target.value)}><option>A4</option><option>Letter</option></Select></Field>
        <Toggle checked={o.border} onChange={(v) => set('border', v)}>Draw a thin border around each page</Toggle>
      </div>
      {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
      <Btn variant="primary" disabled={busy} onClick={go}><Download size={15} />{busy ? 'Working…' : 'Create and download'}</Btn>
    </div>
  )
}
