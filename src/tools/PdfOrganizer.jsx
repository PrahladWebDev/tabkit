import { useEffect, useRef, useState } from 'react'
import { PDFDocument, degrees } from 'pdf-lib'
import { Copy, Download, RotateCcw, RotateCw, Trash2 } from 'lucide-react'
import { Btn, Dropzone } from '../components/UI.jsx'
import { openPdf, renderPage, pdfOk } from '../lib/pdf.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const HINT = {
  organize: 'Drag pages to reorder. Rotate, duplicate or delete any page, then save.',
  reorder: 'Drag the pages into the order you want, then save.',
  rotate: 'Rotate single pages with the arrows, or all of them with the buttons above.',
  duplicate: 'Press the copy button under a page to duplicate it, then save.',
  reverse: 'The pages are already reversed. Adjust anything else, then save.',
}
export default function PdfOrganizer({ focus = 'organize' }) {
  const [file, setFile] = useState(null)
  const [items, setItems] = useState([]), [thumbs, setThumbs] = useState([])
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const drag = useRef(null), uid = useRef(0)
  const mk = (src) => ({ id: ++uid.current, src, rot: 0 })

  const load = async ([f]) => {
    setErr(''); setBusy(true)
    try {
      const doc = await openPdf(f), n = doc.numPages, t = []
      setFile(f); setThumbs([])
      for (let i = 1; i <= n; i++) { const c = await renderPage(doc, i, 0.35); t.push(c.toDataURL('image/jpeg', 0.7)); if (i % 6 === 0 || i === n) setThumbs([...t]) }
      const base = Array.from({ length: n }, (_, i) => mk(i))
      setItems(focus === 'reverse' ? base.reverse() : base)
    } catch { setErr('This PDF could not be read. It may be damaged or password-protected.'); setFile(null) }
    setBusy(false)
  }
  const upd = (id, fn) => setItems((a) => a.map((x) => (x.id === id ? fn(x) : x)))
  const drop = (to) => { const from = drag.current; if (from == null || from === to) return; setItems((a) => { const b = [...a]; const [m] = b.splice(from, 1); b.splice(to, 0, m); return b }); drag.current = null }
  const save = async () => {
    setBusy(true)
    try {
      const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }), out = await PDFDocument.create()
      for (const it of items) { const [p] = await out.copyPages(src, [it.src]); if (it.rot) p.setRotation(degrees((((p.getRotation().angle + it.rot) % 360) + 360) % 360)); out.addPage(p) }
      const bytes = await out.save(); downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${baseName(file.name)}-edited.pdf`)
    } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  if (!file) return <div className="space-y-3"><Dropzone accept={pdfOk} onFiles={load} title="Drop a PDF here" hint={busy ? 'Reading pages…' : 'Pages are drawn on this device'} />{err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}</div>
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-soft p-3 text-sm">
        <span className="mr-auto truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)} · {items.length} pages</span></span>
        <Btn size="sm" onClick={() => setItems((a) => a.map((x) => ({ ...x, rot: (x.rot + 270) % 360 })))}><RotateCcw size={14} />All left</Btn>
        <Btn size="sm" onClick={() => setItems((a) => a.map((x) => ({ ...x, rot: (x.rot + 90) % 360 })))}><RotateCw size={14} />All right</Btn>
        <Btn size="sm" onClick={() => setItems((a) => [...a].reverse())}>Reverse order</Btn>
        <Btn size="sm" onClick={() => { setItems(Array.from({ length: thumbs.length }, (_, i) => mk(i))) }}>Reset</Btn>
      </div>
      <p className="text-[13px] text-muted">{HINT[focus]}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {items.map((it, i) => (
          <li key={it.id} draggable onDragStart={() => { drag.current = i }} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(i)} className="cursor-grab rounded-xl border border-line bg-surface p-2 active:cursor-grabbing">
            <div className="grid aspect-[3/4] place-items-center overflow-hidden rounded-lg bg-soft">
              {thumbs[it.src] ? <img src={thumbs[it.src]} alt={`Page ${it.src + 1}`} draggable={false} className="max-h-full max-w-full object-contain transition-transform" style={{ transform: `rotate(${it.rot}deg) scale(${it.rot % 180 ? 0.72 : 1})` }} /> : <span className="text-xs text-muted">…</span>}
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-muted">{i + 1}<span className="font-normal"> (p.{it.src + 1})</span></span>
              <span className="flex">
                <button aria-label="Rotate left" onClick={() => upd(it.id, (x) => ({ ...x, rot: (x.rot + 270) % 360 }))} className="cursor-pointer rounded p-1 hover:bg-soft"><RotateCcw size={14} /></button>
                <button aria-label="Rotate right" onClick={() => upd(it.id, (x) => ({ ...x, rot: (x.rot + 90) % 360 }))} className="cursor-pointer rounded p-1 hover:bg-soft"><RotateCw size={14} /></button>
                <button aria-label="Duplicate page" onClick={() => setItems((a) => { const b = [...a]; b.splice(i + 1, 0, { ...it, id: ++uid.current }); return b })} className="cursor-pointer rounded p-1 hover:bg-soft"><Copy size={14} /></button>
                <button aria-label="Delete page" onClick={() => setItems((a) => a.filter((x) => x.id !== it.id))} className="cursor-pointer rounded p-1 text-[#e03131] hover:bg-soft"><Trash2 size={14} /></button>
              </span>
            </div>
          </li>
        ))}
      </ul>
      {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
      <div className="flex gap-2"><Btn variant="primary" disabled={busy || !items.length} onClick={save}><Download size={15} />{busy ? 'Working…' : `Save PDF (${items.length} pages)`}</Btn><Btn onClick={() => setFile(null)}>Choose another</Btn></div>
    </div>
  )
}
