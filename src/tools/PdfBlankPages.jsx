import { useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Select } from '../components/UI.jsx'
import { pdfOk } from '../lib/pdf.js'
import { addBlankPages } from '../lib/batch4-pdf.js'
import { baseName, downloadBlob } from '../lib/utils.js'

export default function PdfBlankPages() {
  const [file, setFile] = useState(null), [mode, setMode] = useState('list-after'), [list, setList] = useState('1'), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [note, setNote] = useState('')
  const needsList = mode.startsWith('list')
  const go = async () => {
    setBusy(true); setErr(''); setNote('')
    try {
      const r = await addBlankPages(new Uint8Array(await file.arrayBuffer()), mode, list)
      if (!r.bytes) setNote('This PDF already has an even number of pages, so nothing was added.')
      else { downloadBlob(new Blob([r.bytes], { type: 'application/pdf' }), `${baseName(file.name)}-blank-pages.pdf`); setNote(`Added ${r.added} blank ${r.added === 1 ? 'page' : 'pages'}. The new file has ${r.total} pages.`) }
    } catch (e) { setErr(e.message && !/PDF|parse|Expected/i.test(e.message) ? e.message : 'Could not process this PDF.') }
    setBusy(false)
  }
  if (!file) return <Dropzone accept={pdfOk} onFiles={([f]) => setFile(f)} title="Drop a PDF to add blank pages" />
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name}</span><Btn size="sm" onClick={() => { setFile(null); setNote('') }}>Choose another</Btn></div>
      <div className="grid max-w-xl gap-4 sm:grid-cols-2">
        <Field label="Where to add blank pages">
          <Select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="list-after">After the pages I list</option><option value="list-before">Before the pages I list</option>
            <option value="every-after">After every page</option><option value="every-before">Before every page</option>
            <option value="start">At the start</option><option value="end">At the end</option>
            <option value="even">At the end, only if the page count is odd</option>
          </Select>
        </Field>
        {needsList && <Field label="Page numbers"><Input value={list} onChange={(e) => setList(e.target.value)} placeholder="3, 7, 10-12" /></Field>}
      </div>
      <p className="max-w-xl text-[13px] text-muted">Each blank page matches the size of the page next to it. The last option is handy before double-sided printing.</p>
      {err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
      {note && <p className="text-sm text-muted">{note}</p>}
      <Btn variant="primary" disabled={busy} onClick={go}><Download size={15} />{busy ? 'Working…' : 'Add pages and download'}</Btn>
    </div>
  )
}
