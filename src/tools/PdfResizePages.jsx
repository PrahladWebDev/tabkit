import { useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Select } from '../components/UI.jsx'
import { pdfOk } from '../lib/pdf.js'
import { PAGE_SIZES, resizePages } from '../lib/batch4-pdf.js'
import { baseName, downloadBlob } from '../lib/utils.js'

export default function PdfResizePages() {
  const [file, setFile] = useState(null), [size, setSize] = useState('A4'), [orient, setOrient] = useState('auto'), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [note, setNote] = useState('')
  const go = async () => {
    setBusy(true); setErr(''); setNote('')
    try {
      const r = await resizePages(new Uint8Array(await file.arrayBuffer()), size, orient)
      downloadBlob(new Blob([r.bytes], { type: 'application/pdf' }), `${baseName(file.name)}-${size.toLowerCase()}.pdf`); setNote(`Resized ${r.pages} ${r.pages === 1 ? 'page' : 'pages'} to ${size}.`)
    } catch { setErr('Could not process this PDF.') }
    setBusy(false)
  }
  if (!file) return <Dropzone accept={pdfOk} onFiles={([f]) => setFile(f)} title="Drop a PDF to change its page size" />
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name}</span><Btn size="sm" onClick={() => { setFile(null); setNote('') }}>Choose another</Btn></div>
      <div className="grid max-w-xl gap-4 sm:grid-cols-2">
        <Field label="Page size"><Select value={size} onChange={(e) => setSize(e.target.value)}>{Object.keys(PAGE_SIZES).map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Field label="Orientation"><Select value={orient} onChange={(e) => setOrient(e.target.value)}><option value="auto">Keep each page’s orientation</option><option value="portrait">All portrait</option><option value="landscape">All landscape</option></Select></Field>
      </div>
      <p className="max-w-xl text-[13px] text-muted">Pages are scaled to fit and centered, never cropped. Text stays sharp, but links and form fields inside the pages are flattened.</p>
      {err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
      {note && <p className="text-sm text-muted">{note}</p>}
      <Btn variant="primary" disabled={busy} onClick={go}><Download size={15} />{busy ? 'Working…' : 'Resize and download'}</Btn>
    </div>
  )
}
