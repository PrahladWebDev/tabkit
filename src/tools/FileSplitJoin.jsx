import { useState } from 'react'
import JSZip from 'jszip'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input } from '../components/UI.jsx'
import { downloadBlob, formatBytes } from '../lib/utils.js'

const natural = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })

export default function FileSplitJoin({ mode = 'split' }) {
  const [file, setFile] = useState(null)
  const [parts, setParts] = useState([])
  const [mb, setMb] = useState('10')
  const [out, setOut] = useState('')
  const [err, setErr] = useState('')

  if (mode === 'join') {
    const join = () => {
      if (parts.length < 2) return setErr('Add at least two parts.')
      const name = out.trim() || parts[0].name.replace(/\.part\d+$|\.\d{3}$|\.\d+$/i, '') || 'joined-file'
      downloadBlob(new Blob(parts), name); setErr('')
    }
    return (
      <div className="space-y-4">
        <Dropzone multiple onFiles={(f) => setParts((p) => [...p, ...f].sort(natural))} title="Drop all the parts" hint="Parts are joined in name order (part001, part002…)" />
        {parts.length > 0 && (
          <>
            <ol className="divide-y divide-line rounded-xl border border-line bg-surface text-sm">
              {parts.map((f, i) => <li key={i} className="flex justify-between gap-3 px-4 py-2"><span className="truncate"><span className="mr-3 font-mono text-muted">{i + 1}</span>{f.name}</span><span className="text-muted">{formatBytes(f.size)}</span></li>)}
            </ol>
            <Field label="Output file name (include the extension, like movie.mp4)" className="max-w-md"><Input value={out} onChange={(e) => setOut(e.target.value)} placeholder="auto" /></Field>
            {err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
            <div className="flex gap-2"><Btn variant="primary" onClick={join}><Download size={15} />Join and download</Btn><Btn onClick={() => setParts([])}>Clear</Btn></div>
          </>
        )}
      </div>
    )
  }

  const n = file ? Math.ceil(file.size / (Math.max(0.01, +mb || 1) * 1048576)) : 0
  const split = async () => {
    const size = Math.max(0.01, +mb) * 1048576
    if (!(size > 0)) return setErr('Enter a part size.')
    if (n > 999) return setErr('That would create more than 999 parts. Use a bigger part size.')
    const z = new JSZip()
    for (let i = 0; i < n; i++) z.file(`${file.name}.part${String(i + 1).padStart(3, '0')}`, file.slice(i * size, Math.min(file.size, (i + 1) * size)))
    downloadBlob(await z.generateAsync({ type: 'blob', compression: 'STORE' }), `${file.name}-parts.zip`); setErr('')
  }
  return (
    <div className="space-y-4">
      {!file ? <Dropzone onFiles={([f]) => setFile(f)} title="Drop a file to split" /> : (
        <>
          <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)}</span></span><Btn size="sm" onClick={() => setFile(null)}>Choose another</Btn></div>
          <Field label="Part size (MB)" className="max-w-xs"><Input type="number" min="0.01" step="any" value={mb} onChange={(e) => setMb(e.target.value)} /></Field>
          <p className="text-sm text-muted">{n} part{n === 1 ? '' : 's'} will be created and downloaded in one ZIP. To rebuild the file, use the File Joiner.</p>
          {err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
          <Btn variant="primary" onClick={split}><Download size={15} />Split and download ZIP</Btn>
        </>
      )}
    </div>
  )
}
