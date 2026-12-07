import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { ArrowDown, ArrowUp, Download, X } from 'lucide-react'
import { Btn, Dropzone } from '../components/UI.jsx'
import { downloadBlob, formatBytes } from '../lib/utils.js'

export default function PdfMerge() {
  const [files, setFiles] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const add = (f) => setFiles((x) => [...x, ...f])
  const move = (i, d) => setFiles((x) => { const a = [...x]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a })
  const merge = async () => {
    setBusy(true); setErr('')
    try {
      const out = await PDFDocument.create()
      for (const f of files) {
        const src = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true })
        ;(await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p))
      }
      downloadBlob(new Blob([await out.save()], { type: 'application/pdf' }), 'merged.pdf')
    } catch { setErr('One of the files could not be read. It may be damaged or password-protected.') }
    setBusy(false)
  }
  return (
    <div className="space-y-4">
      <Dropzone accept="application/pdf,.pdf" multiple onFiles={add} title={files.length ? 'Add more PDFs' : 'Drop PDFs here'} hint="You can reorder them next" />
      {files.length > 0 && (
        <>
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {files.map((f, i) => (
              <li key={f.name + i} className="flex items-center gap-2 p-3">
                <span className="w-6 text-center font-mono text-sm text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{f.name}<span className="ml-2 font-normal text-muted">{formatBytes(f.size)}</span></span>
                <button aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="cursor-pointer rounded-lg p-1.5 hover:bg-soft disabled:opacity-30"><ArrowUp size={16} /></button>
                <button aria-label="Move down" disabled={i === files.length - 1} onClick={() => move(i, 1)} className="cursor-pointer rounded-lg p-1.5 hover:bg-soft disabled:opacity-30"><ArrowDown size={16} /></button>
                <button aria-label="Remove" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} className="cursor-pointer rounded-lg p-1.5 hover:bg-soft"><X size={16} /></button>
              </li>
            ))}
          </ul>
          {err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
          <div className="flex gap-2"><Btn variant="primary" disabled={files.length < 2 || busy} onClick={merge}><Download size={15} />{busy ? 'Merging…' : `Merge ${files.length} PDFs`}</Btn><Btn onClick={() => setFiles([])}>Clear</Btn></div>
          {files.length < 2 && <p className="text-sm text-muted">Add at least two PDFs to merge.</p>}
        </>
      )}
    </div>
  )
}
