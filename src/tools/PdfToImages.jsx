import { useState } from 'react'
import JSZip from 'jszip'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Select } from '../components/UI.jsx'
import { openPdf, renderPage, pdfOk } from '../lib/pdf.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

export default function PdfToImages() {
  const [file, setFile] = useState(null), [doc, setDoc] = useState(null)
  const [scale, setScale] = useState('2'), [fmt, setFmt] = useState('image/png')
  const [out, setOut] = useState([]), [prog, setProg] = useState(''), [err, setErr] = useState('')
  const load = async ([f]) => { try { setDoc(await openPdf(f)); setFile(f); setOut([]); setErr('') } catch { setErr('This PDF could not be read. It may be damaged or password-protected.') } }
  const go = async () => {
    setOut([]); const res = []
    for (let i = 1; i <= doc.numPages; i++) {
      setProg(`Rendering page ${i} of ${doc.numPages}…`)
      const c = await renderPage(doc, i, +scale * 1.333)
      if (fmt === 'image/jpeg') { const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, t.width, t.height); x.drawImage(c, 0, 0); res.push(await new Promise((r) => t.toBlob(r, fmt, 0.92))) } else res.push(await new Promise((r) => c.toBlob(r, fmt)))
      setOut(res.map((b, k) => ({ b, url: URL.createObjectURL(b), name: `${baseName(file.name)}-page-${k + 1}.${fmt === 'image/png' ? 'png' : 'jpg'}` })))
    }
    setProg('')
  }
  const zip = async () => { const z = new JSZip(); out.forEach((o) => z.file(o.name, o.b)); downloadBlob(await z.generateAsync({ type: 'blob' }), `${baseName(file.name)}-images.zip`) }
  if (!doc) return <div className="space-y-3"><Dropzone accept={pdfOk} onFiles={load} title="Drop a PDF here" />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4 rounded-xl bg-soft p-4">
        <span className="mr-auto truncate text-sm font-semibold">{file.name} <span className="font-normal text-muted">{doc.numPages} pages</span></span>
        <Field label="Quality" className="w-36"><Select value={scale} onChange={(e) => setScale(e.target.value)}><option value="1">Small (96 dpi)</option><option value="2">Standard (192 dpi)</option><option value="3">High (288 dpi)</option></Select></Field>
        <Field label="Format" className="w-28"><Select value={fmt} onChange={(e) => setFmt(e.target.value)}><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option></Select></Field>
        <Btn variant="primary" disabled={!!prog} onClick={go}>{prog || 'Convert'}</Btn><Btn onClick={() => { setDoc(null); setOut([]) }}>New</Btn>
      </div>
      {out.length > 0 && <>
        {!prog && <Btn variant="primary" onClick={zip}><Download size={15} />Download all as ZIP ({out.length})</Btn>}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{out.map((o) => <li key={o.name} className="rounded-xl border border-line bg-surface p-2"><img src={o.url} alt="" className="aspect-[3/4] w-full rounded-lg bg-soft object-contain" /><div className="mt-1.5 flex items-center justify-between text-xs"><span className="text-muted">{formatBytes(o.b.size)}</span><button className="cursor-pointer font-semibold text-accent" onClick={() => downloadBlob(o.b, o.name)}>Save</button></div></li>)}</ul></>}
    </div>
  )
}
