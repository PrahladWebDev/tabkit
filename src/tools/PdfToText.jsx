import { useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, CopyBtn, Dropzone, Textarea } from '../components/UI.jsx'
import { openPdf, pdfOk } from '../lib/pdf.js'
import { baseName, downloadBlob } from '../lib/utils.js'

export default function PdfToText() {
  const [text, setText] = useState(''), [name, setName] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const load = async ([f]) => {
    setErr(''); setText(''); setName(f.name)
    try {
      const doc = await openPdf(f), pages = []
      for (let i = 1; i <= doc.numPages; i++) {
        setBusy(`Reading page ${i} of ${doc.numPages}…`)
        const tc = await (await doc.getPage(i)).getTextContent(); let line = '', y = null, out = []
        for (const it of tc.items) { if (!('str' in it)) continue; const yy = Math.round(it.transform[5]); if (y !== null && Math.abs(yy - y) > 3) { out.push(line); line = '' } line += it.str + (it.hasEOL ? '' : ''); y = yy }
        out.push(line); pages.push(`--- Page ${i} ---\n${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}`)
      }
      const all = pages.join('\n\n'); setText(all); if (!all.replace(/--- Page \d+ ---/g, '').trim()) setErr('No text found. This looks like a scanned PDF (pictures of pages). It needs OCR, which this tool does not do.')
    } catch { setErr('This PDF could not be read. It may be damaged or password-protected.') }
    setBusy('')
  }
  return (
    <div className="space-y-4">
      <Dropzone accept={pdfOk} onFiles={load} title={name || 'Drop a PDF here'} hint={busy || 'Text is extracted on this device'} />
      {err && <p className="text-sm text-[#b8620a]" role="alert">{err}</p>}
      {text && <><div className="flex gap-2"><CopyBtn text={text} /><Btn size="sm" onClick={() => downloadBlob(new Blob([text], { type: 'text/plain' }), `${baseName(name)}.txt`)}><Download size={14} />Save .txt</Btn></div><Textarea readOnly className="h-96 w-full !font-sans" value={text} /></>}
    </div>
  )
}
