import { useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Dropzone } from '../components/UI.jsx'
import { loadLib, pdfOk } from '../lib/pdf.js'
import { baseName, downloadBlob } from '../lib/utils.js'

export default function PdfFlatten() {
  const [file, setFile] = useState(null), [n, setN] = useState(null), [err, setErr] = useState('')
  const load = async ([f]) => { try { const d = await loadLib(f); setN(d.getForm().getFields().length); setFile(f); setErr('') } catch { setErr('This PDF could not be read.') } }
  const go = async () => { const d = await loadLib(file); d.getForm().flatten(); downloadBlob(new Blob([await d.save()], { type: 'application/pdf' }), `${baseName(file.name)}-flattened.pdf`) }
  if (!file) return <div className="space-y-3"><Dropzone accept={pdfOk} onFiles={load} title="Drop a filled-in PDF form" />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  return (
    <div className="space-y-4">
      <p className="rounded-xl bg-soft px-4 py-3 text-sm"><b>{file.name}</b> has {n} form field{n === 1 ? '' : 's'}. {n ? 'Flattening turns their values into plain page content so they can no longer be edited.' : 'There is nothing to flatten in this file.'}</p>
      <div className="flex gap-2"><Btn variant="primary" disabled={!n} onClick={go}><Download size={15} />Flatten and download</Btn><Btn onClick={() => setFile(null)}>Choose another</Btn></div>
    </div>
  )
}
