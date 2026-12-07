import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { ArrowDown, ArrowUp, Download, X } from 'lucide-react'
import { Btn, Dropzone, Field, Select } from '../components/UI.jsx'
import { downloadBlob, formatBytes } from '../lib/utils.js'

async function toPng(file) {
  const b = await createImageBitmap(file)
  const c = document.createElement('canvas'); c.width = b.width; c.height = b.height
  c.getContext('2d').drawImage(b, 0, 0)
  return new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer())
}

export default function ImagesToPdf() {
  const [files, setFiles] = useState([])
  const [size, setSize] = useState('fit')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const move = (i, d) => setFiles((x) => { const a = [...x]; const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a })
  const build = async () => {
    setBusy(true); setErr('')
    try {
      const pdf = await PDFDocument.create()
      for (const f of files) {
        const img = f.type === 'image/jpeg' ? await pdf.embedJpg(await f.arrayBuffer()) : await pdf.embedPng(f.type === 'image/png' ? await f.arrayBuffer() : await toPng(f))
        if (size === 'fit') { pdf.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height }) }
        else {
          const [pw, ph] = size === 'a4' ? [595.28, 841.89] : [612, 792], m = 24
          const k = Math.min((pw - 2 * m) / img.width, (ph - 2 * m) / img.height)
          const w = img.width * k, h = img.height * k
          pdf.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h })
        }
      }
      downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), 'images.pdf')
    } catch { setErr('One of the images could not be added. Try re-saving it as JPG or PNG.') }
    setBusy(false)
  }
  return (
    <div className="space-y-4">
      <Dropzone accept="image/*" multiple onFiles={(f) => setFiles((x) => [...x, ...f])} title={files.length ? 'Add more images' : 'Drop images here'} hint="One image per page" />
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
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Page size" className="w-56"><Select value={size} onChange={(e) => setSize(e.target.value)}><option value="fit">Match each image</option><option value="a4">A4 with margin</option><option value="letter">US Letter with margin</option></Select></Field>
            <Btn variant="primary" disabled={busy} onClick={build}><Download size={15} />{busy ? 'Building…' : `Create PDF (${files.length} page${files.length > 1 ? 's' : ''})`}</Btn>
            <Btn onClick={() => setFiles([])}>Clear</Btn>
          </div>
          {err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
        </>
      )}
    </div>
  )
}
