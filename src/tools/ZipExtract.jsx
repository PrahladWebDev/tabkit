import { useState } from 'react'
import JSZip from 'jszip'
import { Download, File as FileIcon } from 'lucide-react'
import { Btn, Dropzone } from '../components/UI.jsx'
import { downloadBlob, formatBytes } from '../lib/utils.js'

export default function ZipExtract() {
  const [zip, setZip] = useState(null)
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const load = async ([f]) => {
    try { setZip(await JSZip.loadAsync(f)); setName(f.name); setErr('') } catch { setErr('This does not look like a valid ZIP file, or it is password-protected.') }
  }
  const entries = zip ? Object.values(zip.files).filter((e) => !e.dir) : []
  const save = async (e) => downloadBlob(await e.async('blob'), e.name.split('/').pop())
  const saveAll = async () => { for (const e of entries) { await save(e); await new Promise((r) => setTimeout(r, 250)) } }
  if (!zip) return <div className="space-y-3"><Dropzone accept=".zip,application/zip" onFiles={load} title="Drop a ZIP file here" />{err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}</div>
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-soft px-4 py-3 text-sm"><span className="font-semibold">{name} <span className="font-normal text-muted">{entries.length} files</span></span><div className="flex gap-2"><Btn size="sm" variant="primary" onClick={saveAll}><Download size={14} />Save all files</Btn><Btn size="sm" onClick={() => setZip(null)}>Choose another</Btn></div></div>
      <ul className="max-h-[28rem] divide-y divide-line overflow-auto rounded-xl border border-line bg-surface">
        {entries.map((e) => (
          <li key={e.name} className="flex items-center gap-3 px-3 py-2">
            <FileIcon size={16} className="shrink-0 text-muted" />
            <span className="min-w-0 flex-1 truncate text-sm font-semibold" title={e.name}>{e.name}</span>
            <span className="text-[13px] text-muted">{formatBytes(e._data?.uncompressedSize)}</span>
            <Btn size="sm" onClick={() => save(e)}><Download size={14} />Save</Btn>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-muted">“Save all files” downloads each file one after another. Your browser may ask to allow multiple downloads.</p>
    </div>
  )
}
