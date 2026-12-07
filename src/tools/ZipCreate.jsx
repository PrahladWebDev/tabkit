import { useState } from 'react'
import JSZip from 'jszip'
import { Download, X } from 'lucide-react'
import { Btn, Dropzone, Field, Input } from '../components/UI.jsx'
import { downloadBlob, formatBytes } from '../lib/utils.js'

export default function ZipCreate() {
  const [files, setFiles] = useState([])
  const [name, setName] = useState('archive')
  const [busy, setBusy] = useState(false)
  const total = files.reduce((s, f) => s + f.size, 0)
  const go = async () => {
    setBusy(true)
    const z = new JSZip(); files.forEach((f) => z.file(f.name, f))
    downloadBlob(await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } }), `${name.trim() || 'archive'}.zip`)
    setBusy(false)
  }
  return (
    <div className="space-y-4">
      <Dropzone multiple onFiles={(f) => setFiles((x) => [...x, ...f])} title={files.length ? 'Add more files' : 'Drop files here'} hint="Any type, any number" />
      {files.length > 0 && (
        <>
          <ul className="max-h-72 divide-y divide-line overflow-auto rounded-xl border border-line bg-surface">
            {files.map((f, i) => (
              <li key={f.name + i} className="flex items-center gap-3 px-3 py-2"><span className="min-w-0 flex-1 truncate text-sm font-semibold">{f.name}</span><span className="text-[13px] text-muted">{formatBytes(f.size)}</span><button aria-label={`Remove ${f.name}`} onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} className="cursor-pointer rounded-lg p-1.5 hover:bg-soft"><X size={15} /></button></li>
            ))}
          </ul>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="ZIP name" className="w-56"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Btn variant="primary" disabled={busy} onClick={go}><Download size={15} />{busy ? 'Zipping…' : `Create ZIP (${files.length} files, ${formatBytes(total)})`}</Btn>
            <Btn onClick={() => setFiles([])}>Clear</Btn>
          </div>
        </>
      )}
    </div>
  )
}
