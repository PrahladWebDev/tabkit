import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import { Download, Eraser } from 'lucide-react'
import { Btn, Dropzone, Field, Input } from '../components/UI.jsx'
import { pdfOk } from '../lib/pdf.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const KEYS = [['title', 'Title'], ['author', 'Author'], ['subject', 'Subject'], ['keywords', 'Keywords'], ['creator', 'Creator app'], ['producer', 'Producer']]
export default function PdfMeta() {
  const [file, setFile] = useState(null), [doc, setDoc] = useState(null), [v, setV] = useState({}), [info, setInfo] = useState(null), [err, setErr] = useState('')
  const load = async ([f]) => {
    try {
      const d = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false })
      setDoc(d); setFile(f); setErr(''); setV({ title: d.getTitle() || '', author: d.getAuthor() || '', subject: d.getSubject() || '', keywords: d.getKeywords() || '', creator: d.getCreator() || '', producer: d.getProducer() || '' })
      setInfo({ pages: d.getPageCount(), created: d.getCreationDate()?.toLocaleString(), modified: d.getModificationDate()?.toLocaleString(), size: d.getPage(0).getSize() })
    } catch { setErr('This PDF could not be read. It may be damaged or password-protected.') }
  }
  const save = async (clear) => {
    const d = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false }), g = (k) => (clear ? '' : v[k])
    d.setTitle(g('title')); d.setAuthor(g('author')); d.setSubject(g('subject')); d.setKeywords(g('keywords') ? g('keywords').split(',').map((s) => s.trim()) : []); d.setCreator(g('creator')); d.setProducer(g('producer'))
    downloadBlob(new Blob([await d.save()], { type: 'application/pdf' }), `${baseName(file.name)}-${clear ? 'clean' : 'meta'}.pdf`)
  }
  if (!doc) return <div className="space-y-3"><Dropzone accept={pdfOk} onFiles={load} title="Drop a PDF to view or edit its properties" />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  const mm = (p) => Math.round((p / 72) * 25.4)
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)} · {info.pages} pages · {mm(info.size.width)}×{mm(info.size.height)} mm</span></span><Btn size="sm" onClick={() => setDoc(null)}>Choose another</Btn></div>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">{KEYS.map(([k, l]) => <Field key={k} label={l}><Input value={v[k] || ''} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} /></Field>)}</div>
      <p className="text-[13px] text-muted">Created: {info.created || 'not recorded'} · Modified: {info.modified || 'not recorded'}</p>
      <div className="flex flex-wrap gap-2"><Btn variant="primary" onClick={() => save(false)}><Download size={15} />Save changes</Btn><Btn onClick={() => save(true)}><Eraser size={15} />Clear all properties and save</Btn></div>
    </div>
  )
}
