import { useState } from 'react'
import { PDFDocument } from 'pdf-lib'
import JSZip from 'jszip'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Seg } from '../components/UI.jsx'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

function parseRange(str, total) {
  const set = new Set()
  for (const part of str.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/)
    let a, b
    if (m) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : total } else if (/^\d+$/.test(part)) a = b = +part
    else throw new Error(`“${part}” is not a valid page or range.`)
    if (a < 1 || b > total || a > b) throw new Error(`“${part}” is outside this document (1–${total}).`)
    for (let i = a; i <= b; i++) set.add(i - 1)
  }
  if (!set.size) throw new Error('Enter at least one page, like 1-3, 5.')
  return [...set].sort((x, y) => x - y)
}

export default function PdfSplit({ start = 'extract' }) {
  const [file, setFile] = useState(null)
  const [doc, setDoc] = useState(null)
  const [mode, setMode] = useState(start)
  const [range, setRange] = useState('1')
  const [err, setErr] = useState('')
  const load = async ([f]) => {
    try { const d = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true }); setFile(f); setDoc(d); setRange('1'); setErr('') }
    catch { setErr('This PDF could not be read. It may be damaged or password-protected.') }
  }
  const total = doc?.getPageCount() || 0
  const go = async () => {
    setErr('')
    try {
      const name = baseName(file.name)
      if (mode === 'each') {
        const z = new JSZip()
        for (let i = 0; i < total; i++) { const o = await PDFDocument.create(); const [p] = await o.copyPages(doc, [i]); o.addPage(p); z.file(`${name}-page-${i + 1}.pdf`, await o.save()) }
        downloadBlob(await z.generateAsync({ type: 'blob' }), `${name}-pages.zip`); return
      }
      const pick = parseRange(range, total)
      const keep = mode === 'extract' ? pick : [...Array(total).keys()].filter((i) => !pick.includes(i))
      if (!keep.length) throw new Error('That would delete every page.')
      const o = await PDFDocument.create()
      ;(await o.copyPages(doc, keep)).forEach((p) => o.addPage(p))
      downloadBlob(new Blob([await o.save()], { type: 'application/pdf' }), `${name}-${mode === 'extract' ? 'extract' : 'edited'}.pdf`)
    } catch (e) { setErr(e.message) }
  }
  if (!doc) return <div className="space-y-3"><Dropzone accept="application/pdf,.pdf" onFiles={load} title="Drop a PDF here" />{err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}</div>
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{total} pages, {formatBytes(file.size)}</span></span><Btn size="sm" onClick={() => setDoc(null)}>Choose another</Btn></div>
      <Seg value={mode} onChange={setMode} options={[['extract', 'Extract pages'], ['delete', 'Delete pages'], ['each', 'Split every page']]} />
      {mode !== 'each' && <Field label={`Pages (1–${total}), for example 1-3, 5, 8-`} className="max-w-md"><Input className="font-mono" value={range} onChange={(e) => setRange(e.target.value)} /></Field>}
      {mode === 'each' && <p className="text-sm text-muted">Creates one PDF per page and downloads them together as a ZIP.</p>}
      {err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
      <Btn variant="primary" onClick={go}><Download size={15} />{mode === 'each' ? 'Split and download ZIP' : mode === 'extract' ? 'Extract and download' : 'Delete and download'}</Btn>
    </div>
  )
}
