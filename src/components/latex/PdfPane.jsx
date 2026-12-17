import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { pdfjs } from '../../lib/pdf.js'

const icon = 'cursor-pointer rounded-lg p-1.5 hover:bg-soft disabled:opacity-40'
// Shows the compiled PDF. Keeps the scroll place and the old pages on screen until the new ones are drawn.
export default forwardRef(function PdfPane({ data, onPick }, ref) {
  const box = useRef(null), host = useRef(null), st = useRef({ pages: [] }), pick = useRef(onPick)
  const [doc, setDoc] = useState(null), [zoom, setZoom] = useState(0), [page, setPage] = useState(1), [width, setWidth] = useState(0), [err, setErr] = useState('')
  pick.current = onPick

  useEffect(() => {
    if (!data) { setDoc(null); return }
    let live = true, task
    pdfjs().then((m) => { if (!live) return; task = m.getDocument({ data: data.slice() }); return task.promise }).then((d) => { if (live && d) { setDoc(d); setErr('') } }).catch(() => live && setErr('The PDF could not be shown. Download it to open it elsewhere.'))
    return () => { live = false; setTimeout(() => task?.destroy(), 1500) }
  }, [data])

  useEffect(() => {
    let t
    const ro = new ResizeObserver(([e]) => { clearTimeout(t); t = setTimeout(() => setWidth(Math.round(e.contentRect.width)), 120) })
    ro.observe(box.current)
    return () => { ro.disconnect(); clearTimeout(t) }
  }, [])

  useEffect(() => {
    const root = host.current
    if (!doc) { root.innerHTML = ''; st.current.pages = []; return }
    if (!width) return
    let live = true, io
    ;(async () => {
      const all = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)))
      if (!live) return
      const ratio = box.current.scrollHeight ? box.current.scrollTop / box.current.scrollHeight : 0, count = root.children.length
      st.current.pages = all.map((p, i) => {
        const base = p.getViewport({ scale: 1 }), scale = zoom || Math.max(0.2, (width - 32) / base.width), vp = p.getViewport({ scale })
        let el = root.children[i]
        if (!el) { el = document.createElement('div'); el.className = 'relative mx-auto mb-4 bg-white shadow'; root.appendChild(el) }
        el.dataset.page = i + 1
        el.style.width = `${vp.width}px`; el.style.height = `${vp.height}px`
        return { p, el, scale }
      })
      while (root.children.length > all.length) root.lastChild.remove()
      if (count && count !== all.length) box.current.scrollTop = ratio * box.current.scrollHeight
      io = new IntersectionObserver((es) => es.forEach(async (e) => {
        if (!e.isIntersecting || !live) return
        io.unobserve(e.target)
        const { p, el, scale } = st.current.pages[e.target.dataset.page - 1], dpr = Math.min(window.devicePixelRatio || 1, 2.5), vp = p.getViewport({ scale: scale * dpr })
        const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.className = 'block h-full w-full'
        try { await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise } catch { return }
        if (live) { el.querySelector('canvas')?.remove(); el.prepend(c) }
      }), { root: box.current, rootMargin: '800px' })
      st.current.pages.forEach(({ el }) => io.observe(el))
    })().catch(() => {})
    return () => { live = false; io?.disconnect() }
  }, [doc, zoom, width])

  useImperativeHandle(ref, () => ({
    show({ page: n, x, y, w, h }) {
      const pg = st.current.pages[n - 1]
      if (!pg) return
      const m = document.createElement('div')
      m.style.cssText = `position:absolute;left:${x * pg.scale - 4}px;top:${y * pg.scale - 3}px;width:${w * pg.scale + 8}px;height:${h * pg.scale + 6}px;background:#ffe45c80;border-radius:4px;transition:opacity .6s;pointer-events:none`
      pg.el.appendChild(m)
      box.current.scrollTo({ top: pg.el.offsetTop - box.current.offsetTop + y * pg.scale - box.current.clientHeight / 3, behavior: 'smooth' })
      setTimeout(() => { m.style.opacity = 0 }, 1400); setTimeout(() => m.remove(), 2100)
    },
  }))
  const dbl = (e) => {
    const el = e.target.closest('[data-page]')
    if (!el) return
    const r = el.getBoundingClientRect(), pg = st.current.pages[el.dataset.page - 1]
    window.getSelection()?.removeAllRanges()
    pick.current(+el.dataset.page, (e.clientX - r.left) / pg.scale, (e.clientY - r.top) / pg.scale)
  }
  const scroll = () => {
    const mid = box.current.getBoundingClientRect().top + box.current.clientHeight / 2
    const i = st.current.pages.findIndex(({ el }) => el.getBoundingClientRect().bottom >= mid)
    if (i >= 0) setPage(i + 1)
  }
  const step = (k) => setZoom(Math.min(4, Math.max(0.3, (zoom || st.current.pages[0]?.scale || 1) * k)))
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={`flex items-center gap-1 border-b border-line px-2 py-1 text-[13px] text-muted ${doc ? '' : 'hidden'}`}>
        <span className="mr-auto px-1 tabular-nums">Page {Math.min(page, doc?.numPages || 1)} of {doc?.numPages}</span>
        <button type="button" aria-label="Zoom out" className={icon} onClick={() => step(1 / 1.2)}><ZoomOut size={16} /></button>
        <button type="button" className={`${icon} px-2 ${zoom ? '' : 'font-semibold text-ink'}`} onClick={() => setZoom(0)}>Fit width</button>
        <button type="button" aria-label="Zoom in" className={icon} onClick={() => step(1.2)}><ZoomIn size={16} /></button>
      </div>
      {err && <p className="p-4 text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
      <div ref={box} onScroll={scroll} onDoubleClick={dbl} className="min-h-0 flex-1 overflow-auto bg-soft p-4" title={doc ? 'Double-click to jump to the source' : undefined}><div ref={host} /></div>
    </div>
  )
})
