import { useEffect, useRef, useState } from 'react'
import { StandardFonts, rgb } from 'pdf-lib'
import { ChevronLeft, ChevronRight, Download, ImagePlus, PenLine, Trash2, Type, CalendarDays } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Range } from '../components/UI.jsx'
import { hexToRgb, loadLib, openPdf, pdfOk, renderPage, winAnsi } from '../lib/pdf.js'
import { baseName, downloadBlob } from '../lib/utils.js'

const SC = 1.25 // on-screen px per PDF point

function SignaturePad({ onDone, onCancel }) {
  const ref = useRef(null), drawing = useRef(false)
  const [color, setColor] = useState('#0b2a8a')
  useEffect(() => { const c = ref.current, x = c.getContext('2d'); x.lineWidth = 3.2; x.lineCap = 'round'; x.lineJoin = 'round' }, [])
  const pt = (e) => { const r = ref.current.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 600, ((e.clientY - r.top) / r.height) * 220] }
  const down = (e) => { drawing.current = true; const x = ref.current.getContext('2d'); x.strokeStyle = color; x.beginPath(); const [a, b] = pt(e); x.moveTo(a, b); ref.current.setPointerCapture(e.pointerId) }
  const move = (e) => { if (!drawing.current) return; const x = ref.current.getContext('2d'), [a, b] = pt(e); x.lineTo(a, b); x.stroke() }
  const done = () => {
    const c = ref.current, x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0
    for (let y = 0; y < c.height; y++) for (let xx = 0; xx < c.width; xx++) if (d[(y * c.width + xx) * 4 + 3] > 0) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    if (x1 <= x0) return onCancel()
    const t = document.createElement('canvas'); t.width = x1 - x0 + 8; t.height = y1 - y0 + 8; t.getContext('2d').drawImage(c, x0 - 4, y0 - 4, t.width, t.height, 0, 0, t.width, t.height); onDone(t.toDataURL('image/png'), t.width, t.height)
  }
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface p-3">
      <canvas ref={ref} width="600" height="220" className="w-full touch-none rounded-lg border border-dashed border-line bg-white" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drawing.current = false)} aria-label="Draw your signature here" />
      <div className="flex items-center gap-2"><input type="color" aria-label="Ink color" className="h-9 w-12" value={color} onChange={(e) => setColor(e.target.value)} /><Btn size="sm" onClick={() => ref.current.getContext('2d').clearRect(0, 0, 600, 220)}>Clear</Btn><span className="flex-1" /><Btn size="sm" onClick={onCancel}>Cancel</Btn><Btn size="sm" variant="primary" onClick={done}>Use signature</Btn></div>
    </div>
  )
}

export default function PdfEditor() {
  const [file, setFile] = useState(null), [doc, setDoc] = useState(null), [pg, setPg] = useState(1)
  const [items, setItems] = useState([]), [sel, setSel] = useState(null), [pad, setPad] = useState(false), [dim, setDim] = useState({ w: 0, h: 0 }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const cv = useRef(null), drag = useRef(null), imgIn = useRef(null), uid = useRef(0)

  const load = async ([f]) => { try { const d = await openPdf(f); setDoc(d); setFile(f); setPg(1); setItems([]); setErr('') } catch { setErr('This PDF could not be read. It may be damaged or password-protected.') } }
  useEffect(() => { if (!doc) return; (async () => { const p = await doc.getPage(pg); if (p.rotate) setErr('This page is rotated. Edits may land in the wrong place, so rotate it first with the PDF Organizer.'); else setErr(''); const c = await renderPage(doc, pg, SC, cv.current); setDim({ w: c.width / SC, h: c.height / SC }) })() }, [doc, pg])

  const add = (it) => { const id = ++uid.current; setItems((a) => [...a, { id, page: pg, x: dim.w / 2 - (it.w || 80) / 2, y: dim.h / 2 - (it.h || 20) / 2, ...it }]); setSel(id) }
  const upd = (id, p) => setItems((a) => a.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const cur = items.find((x) => x.id === sel)
  const onDown = (e, it) => { e.stopPropagation(); setSel(it.id); drag.current = { id: it.id, ox: e.clientX / SC - it.x, oy: e.clientY / SC - it.y }; e.currentTarget.setPointerCapture(e.pointerId) }
  const onMove = (e) => { const d = drag.current; if (d) upd(d.id, { x: Math.max(0, Math.min(dim.w - 10, e.clientX / SC - d.ox)), y: Math.max(0, Math.min(dim.h - 10, e.clientY / SC - d.oy)) }) }
  const pickImg = ([f]) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const w = Math.min(160, im.width); add({ type: 'image', src: r.result, w, h: (w * im.height) / im.width }) }; im.src = r.result }; r.readAsDataURL(f) }

  const save = async () => {
    setBusy(true)
    try {
      const out = await loadLib(file), font = await out.embedFont(StandardFonts.Helvetica), pages = out.getPages()
      for (const it of items) {
        const p = pages[it.page - 1], H = p.getSize().height
        if (it.type === 'text') { const fs = it.size; p.drawText(winAnsi(it.text), { x: it.x, y: H - it.y - fs * 0.86, size: fs, font, color: rgb(...hexToRgb(it.color)) }) }
        else { const img = it.src.startsWith('data:image/png') ? await out.embedPng(it.src) : await out.embedJpg(it.src); p.drawImage(img, { x: it.x, y: H - it.y - it.h, width: it.w, height: it.h }) }
      }
      downloadBlob(new Blob([await out.save()], { type: 'application/pdf' }), `${baseName(file.name)}-edited.pdf`)
    } catch (e) { setErr('Could not save: ' + e.message) }
    setBusy(false)
  }
  if (!doc) return <div className="space-y-3"><Dropzone accept={pdfOk} onFiles={load} title="Drop a PDF to fill in or sign" />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  const mine = items.filter((x) => x.page === pg)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-soft p-3">
        <Btn size="sm" variant="primary" onClick={() => add({ type: 'text', text: 'Text', size: 14, color: '#111111', w: 60, h: 16 })}><Type size={14} />Add text</Btn>
        <Btn size="sm" onClick={() => add({ type: 'text', text: new Date().toLocaleDateString('en-GB'), size: 12, color: '#111111', w: 70, h: 14 })}><CalendarDays size={14} />Add date</Btn>
        <Btn size="sm" onClick={() => setPad(true)}><PenLine size={14} />Signature</Btn>
        <Btn size="sm" onClick={() => imgIn.current.click()}><ImagePlus size={14} />Image</Btn>
        <input ref={imgIn} type="file" hidden accept="image/png,image/jpeg" onChange={(e) => { if (e.target.files[0]) pickImg(e.target.files); e.target.value = '' }} />
        <span className="ml-auto flex items-center gap-1 text-sm"><Btn size="sm" disabled={pg <= 1} onClick={() => setPg(pg - 1)} aria-label="Previous page"><ChevronLeft size={14} /></Btn>Page {pg} / {doc.numPages}<Btn size="sm" disabled={pg >= doc.numPages} onClick={() => setPg(pg + 1)} aria-label="Next page"><ChevronRight size={14} /></Btn></span>
      </div>
      {pad && <SignaturePad onCancel={() => setPad(false)} onDone={(src, w, h) => { setPad(false); const k = 150 / w; add({ type: 'image', src, w: 150, h: h * k }) }} />}
      {err && <p className="text-sm text-[#b8620a]" role="alert">{err}</p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div className="overflow-auto rounded-xl border border-line bg-soft p-3" onPointerDown={() => setSel(null)}>
          <div className="relative mx-auto inline-block bg-white shadow" style={{ width: dim.w * SC || undefined }} onPointerMove={onMove} onPointerUp={() => (drag.current = null)}>
            <canvas ref={cv} className="block" />
            {mine.map((it) => (
              <div key={it.id} onPointerDown={(e) => onDown(e, it)} className={`absolute cursor-move touch-none select-none ${sel === it.id ? 'outline outline-2 outline-accent' : 'hover:outline hover:outline-1 hover:outline-accent/60'}`} style={{ left: it.x * SC, top: it.y * SC, width: it.type === 'image' ? it.w * SC : undefined }}>
                {it.type === 'image' ? <img src={it.src} alt="" draggable={false} className="block w-full" /> : <span className="block whitespace-pre font-sans" style={{ fontSize: it.size * SC, lineHeight: 1, color: it.color, fontFamily: 'Helvetica, Arial, sans-serif' }}>{it.text}</span>}
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {cur ? (
            <div className="space-y-3 rounded-xl border border-line bg-surface p-3">
              {cur.type === 'text' ? (<><Field label="Text"><Input value={cur.text} onChange={(e) => upd(cur.id, { text: e.target.value })} /></Field><Range label="Size" value={cur.size} onChange={(v) => upd(cur.id, { size: v })} min={6} max={60} /><input type="color" aria-label="Text color" className="h-9 w-full" value={cur.color} onChange={(e) => upd(cur.id, { color: e.target.value })} /></>)
                : <Range label="Width" value={Math.round(cur.w)} onChange={(v) => upd(cur.id, { w: v, h: (cur.h / cur.w) * v })} min={20} max={Math.round(dim.w)} />}
              <Btn size="sm" className="w-full" onClick={() => { setItems((a) => a.filter((x) => x.id !== cur.id)); setSel(null) }}><Trash2 size={14} />Remove</Btn>
            </div>
          ) : <p className="rounded-xl bg-soft p-3 text-[13px] text-muted">Add text, a date, a signature or an image, then drag it into place. Click an item to change it.</p>}
          <Btn variant="primary" className="w-full" disabled={busy || !items.length} onClick={save}><Download size={15} />{busy ? 'Saving…' : `Save PDF (${items.length} edits)`}</Btn>
          <Btn className="w-full" onClick={() => setDoc(null)}>Choose another PDF</Btn>
          <p className="text-[13px] text-muted">Text uses Helvetica, so Latin characters only. Edits are drawn on top of the page; existing content is not changed.</p>
        </div>
      </div>
    </div>
  )
}
