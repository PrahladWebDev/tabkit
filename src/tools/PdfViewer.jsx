import { useEffect, useRef, useState } from 'react'
import { Btn, Dropzone, Select } from '../components/UI.jsx'
import { openPdf, renderPage, pdfOk } from '../lib/pdf.js'

export default function PdfViewer() {
  const [doc, setDoc] = useState(null), [name, setName] = useState(''), [zoom, setZoom] = useState('1.2'), [err, setErr] = useState('')
  const box = useRef(null)
  const load = async ([f]) => { try { setDoc(await openPdf(f)); setName(f.name); setErr('') } catch { setErr('This PDF could not be opened. It may be damaged or password-protected.') } }
  useEffect(() => {
    if (!doc) return
    let live = true; const host = box.current; host.innerHTML = ''
    const n = Math.min(doc.numPages, 150), holders = []
    for (let i = 1; i <= n; i++) { const c = document.createElement('canvas'); c.className = 'mx-auto mb-4 block max-w-full bg-white shadow'; c.dataset.page = i; c.style.minHeight = '300px'; host.appendChild(c); holders.push(c) }
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !e.target.dataset.done && live) { e.target.dataset.done = '1'; renderPage(doc, +e.target.dataset.page, +zoom * 1.333, e.target).then(() => { e.target.style.minHeight = '' }).catch(() => {}) } }), { rootMargin: '600px' })
    holders.forEach((h) => io.observe(h))
    return () => { live = false; io.disconnect() }
  }, [doc, zoom])
  if (!doc) return <div className="space-y-3"><Dropzone accept={pdfOk} onFiles={load} title="Drop a PDF to read it" />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-soft px-4 py-3 text-sm"><span className="mr-auto truncate font-semibold">{name} <span className="font-normal text-muted">{doc.numPages} pages{doc.numPages > 150 ? ' (showing first 150)' : ''}</span></span><Select aria-label="Zoom" className="!w-32" value={zoom} onChange={(e) => setZoom(e.target.value)}><option value="0.8">80%</option><option value="1.2">120%</option><option value="1.6">160%</option><option value="2">200%</option></Select><Btn size="sm" onClick={() => setDoc(null)}>Open another</Btn></div>
      <div ref={box} className="max-h-[78vh] overflow-auto rounded-xl bg-soft p-4" />
    </div>
  )
}
