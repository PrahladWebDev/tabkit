import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Range, Seg } from '../components/UI.jsx'
import { openPdf, renderPage, pdfOk } from '../lib/pdf.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

export default function PdfCompress() {
  const [file, setFile] = useState(null)
  const [mode, setMode] = useState('strong'), [dpi, setDpi] = useState(110), [q, setQ] = useState(65)
  const [res, setRes] = useState(null), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const go = async () => {
    setErr(''); setRes(null)
    try {
      if (mode === 'light') {
        setBusy('Re-packing…'); const d = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false }); const b = await d.save({ useObjectStreams: true }); setRes({ blob: new Blob([b], { type: 'application/pdf' }) })
      } else {
        const src = await openPdf(file), out = await PDFDocument.create()
        for (let i = 1; i <= src.numPages; i++) {
          setBusy(`Page ${i} of ${src.numPages}…`)
          const page = await src.getPage(i), vp = page.getViewport({ scale: 1 }), c = await renderPage(src, i, dpi / 72)
          const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, t.width, t.height); x.drawImage(c, 0, 0)
          const jpg = await new Promise((r) => t.toBlob(r, 'image/jpeg', q / 100)), img = await out.embedJpg(await jpg.arrayBuffer())
          const p = out.addPage([vp.width, vp.height]); p.drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height })
        }
        const b = await out.save(); setRes({ blob: new Blob([b], { type: 'application/pdf' }) })
      }
    } catch (e) { setErr('Could not process this PDF. It may be damaged or encrypted.') }
    setBusy('')
  }
  if (!file) return <Dropzone accept={pdfOk} onFiles={([f]) => { setFile(f); setRes(null) }} title="Drop a PDF to shrink" />
  const smaller = res && res.blob.size < file.size
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)}</span></span><Btn size="sm" onClick={() => setFile(null)}>Choose another</Btn></div>
      <Seg value={mode} onChange={(m) => { setMode(m); setRes(null) }} options={[['strong', 'Strong (pages become images)'], ['light', 'Light (keeps text)']]} />
      {mode === 'strong' ? (
        <div className="grid max-w-xl gap-4 sm:grid-cols-2"><Range label="Resolution" value={dpi} onChange={setDpi} min={50} max={200} step={10} suffix=" dpi" /><Range label="Image quality" value={q} onChange={setQ} min={20} max={95} suffix="%" />
          <p className="text-[13px] text-muted sm:col-span-2">Each page is turned into a picture. This cuts scans and image-heavy PDFs a lot, but text can no longer be selected or searched.</p></div>
      ) : <p className="text-[13px] text-muted">Re-saves the file with a tighter structure. Text stays selectable, but savings are usually small unless the PDF was written inefficiently.</p>}
      <Btn variant="primary" disabled={!!busy} onClick={go}>{busy || 'Compress PDF'}</Btn>
      {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
      {res && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold">{formatBytes(file.size)} → {formatBytes(res.blob.size)} <span className={smaller ? 'text-[#2f9e44]' : 'text-[#e03131]'}>({smaller ? '−' : '+'}{Math.abs(Math.round((1 - res.blob.size / file.size) * 100))}%)</span></p>
          {!smaller && <p className="w-full text-[13px] text-muted">The result is not smaller. Try “Strong” with a lower resolution, or keep your original.</p>}
          <Btn variant="primary" size="sm" className="ml-auto" onClick={() => downloadBlob(res.blob, `${baseName(file.name)}-compressed.pdf`)}><Download size={14} />Download</Btn>
        </div>
      )}
    </div>
  )
}
