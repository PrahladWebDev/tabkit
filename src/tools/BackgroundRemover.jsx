import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Brush, Copy, Download, Eraser, Hand, Play, Redo2, Square, Trash2, Undo2, ZoomIn, ZoomOut } from 'lucide-react'
import { Btn, Dropzone, Field, Range, Seg, Select, Toggle } from '../components/UI.jsx'
import { bounds, createPreview, createRemover, drawBackground, exportImage, openImage, thumbnail } from '../lib/cutout.js'
import { buildZip, isImage } from '../lib/imagesort.js'
import { toast } from '../lib/toast.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const ERR = 'text-sm text-[#c92a2a] dark:text-[#ff8787]'
const COLORS = [['#ffffff', 'White'], ['#000000', 'Black'], ['#e5e7eb', 'Light grey'], ['#2b6fd6', 'Blue'], ['#d92d20', 'Red'], ['#12b886', 'Green'], ['#ffe45c', 'Yellow']]
const ZOOMS = [1, 1.5, 2, 3, 4]
const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }
const CHECKER = { background: 'repeating-conic-gradient(#d3d7de 0 25%, #fff 0 50%) 0 0 / 20px 20px' }
const NO_STROKES = []
let nextId = 1

// The picture itself: background, cutout and brush, stacked and scaled together.
function Stage({ item, view, bg, clean, crop, onStroke }) {
  const [tool, setTool] = useState('move') // move | erase | restore
  const [size, setSize] = useState(20)
  const [zoom, setZoom] = useState(0)
  const [show, setShow] = useState('result')
  const [box, setBox] = useState(null)
  const bgRef = useRef(null), holder = useRef(null), under = useRef(null), ring = useRef(null), stroke = useRef(null)
  const { preview } = view, W = preview.out.width, H = preview.out.height
  const { strokes, redo } = item
  const painting = tool !== 'move' && show === 'result'

  useEffect(() => {
    const c = preview.out, o = preview.source
    c.className = 'pointer-events-none absolute inset-0 h-full w-full'
    o.className = 'pointer-events-none absolute inset-0 h-full w-full'
    holder.current.replaceChildren(c); under.current.replaceChildren(o)
  }, [preview])
  useEffect(() => { preview.render(strokes, clean); setBox(crop ? bounds(preview.out) : null) }, [preview, strokes, clean, crop])
  useEffect(() => {
    const c = bgRef.current; c.width = W; c.height = H
    drawBackground(c.getContext('2d'), bg, preview.colors, W, H)
  }, [preview, bg, W, H])

  const undo = useCallback(() => { if (strokes.length) onStroke(strokes.slice(0, -1), [...redo, strokes.at(-1)]) }, [strokes, redo, onStroke])
  const again = useCallback(() => { if (redo.length) onStroke([...strokes, redo.at(-1)], redo.slice(0, -1)) }, [strokes, redo, onStroke])
  useEffect(() => {
    const h = (e) => {
      if (!(e.ctrlKey || e.metaKey) || stroke.current || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') return
      const k = e.key.toLowerCase()
      if (k === 'z') { e.preventDefault(); e.shiftKey ? again() : undo() } else if (k === 'y') { e.preventDefault(); again() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [undo, again])

  // Size follows the screen, not the image, so zooming in gives a finer brush.
  const at = (e) => { const b = e.currentTarget.getBoundingClientRect(); return { p: [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height], r: (size * 0.75 + 2) / Math.max(b.width, b.height) } }
  const moveRing = (e) => {
    const b = e.currentTarget.getBoundingClientRect(), d = (size * 0.75 + 2) * 2, s = ring.current.style
    s.opacity = 1; s.width = s.height = `${d}px`; s.transform = `translate(${e.clientX - b.left - d / 2}px, ${e.clientY - b.top - d / 2}px)`
  }
  const down = (e) => {
    if (!painting || e.button || stroke.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const { p, r } = at(e)
    stroke.current = { id: e.pointerId, mode: tool, r, points: [p] }
    preview.touch(tool, r, p, p, clean); moveRing(e)
  }
  const move = (e) => {
    if (!painting) return
    moveRing(e)
    const s = stroke.current
    if (!s || s.id !== e.pointerId) return
    const { p } = at(e)
    preview.touch(s.mode, s.r, s.points.at(-1), p, clean); s.points.push(p)
  }
  const up = (e) => {
    const s = stroke.current
    if (!s || s.id !== e.pointerId) return
    stroke.current = null
    onStroke([...strokes, { mode: s.mode, r: s.r, points: s.points }], [])
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Seg value={show} onChange={setShow} options={[['result', 'Result'], ['original', 'Original']]} />
        <div className="ml-auto flex gap-1">
          <Btn size="sm" aria-label="Zoom out" disabled={!zoom} onClick={() => setZoom(zoom - 1)}><ZoomOut size={15} /></Btn>
          <Btn size="sm" aria-label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}><ZoomIn size={15} /></Btn>
        </div>
      </div>
      <div className="max-h-[70vh] overflow-auto rounded-xl border border-line bg-soft">
        <div
          data-stage onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { ring.current.style.opacity = 0 }}
          className={`relative mx-auto select-none overflow-hidden ${painting ? 'cursor-none touch-none' : ''}`}
          style={{ ...CHECKER, aspectRatio: `${W} / ${H}`, width: `calc(min(100%, ${(70 * W) / H}vh) * ${ZOOMS[zoom]})` }}
        >
          <canvas ref={bgRef} className="pointer-events-none absolute inset-0 h-full w-full" />
          {/* A faint original shows what the Restore brush can bring back */}
          <div ref={under} style={{ opacity: show === 'original' ? 1 : tool === 'restore' ? 0.4 : 0 }} className="absolute inset-0" />
          <div ref={holder} role="img" aria-label={`${item.file.name} without its background`} className={show === 'original' ? 'invisible' : ''} />
          {box && show === 'result' && <div className="pointer-events-none absolute border-2 border-dashed border-accent" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }} />}
          <div ref={ring} className={`pointer-events-none absolute left-0 top-0 rounded-full border-2 border-white opacity-0 shadow-[0_0_0_1.5px_rgba(0,0,0,.7)] ${painting ? '' : 'hidden'}`} />
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Seg value={tool} onChange={(t) => { setTool(t); setShow('result') }} options={[
          ['move', <span key="m" className="flex items-center gap-1.5"><Hand size={14} />Move</span>],
          ['erase', <span key="e" className="flex items-center gap-1.5"><Eraser size={14} />Erase</span>],
          ['restore', <span key="r" className="flex items-center gap-1.5"><Brush size={14} />Restore</span>],
        ]} />
        <div className="flex gap-1">
          <Btn size="sm" aria-label="Undo" disabled={!strokes.length} onClick={undo}><Undo2 size={15} /></Btn>
          <Btn size="sm" aria-label="Redo" disabled={!redo.length} onClick={again}><Redo2 size={15} /></Btn>
        </div>
        {tool !== 'move' && <div className="w-44"><Range label="Brush size" value={size} onChange={setSize} min={1} max={100} /></div>}
      </div>
      {!item.found && !strokes.length && <p className="text-sm text-muted">No clear subject was found in this picture. Pick Restore and paint over what you want to keep.</p>}
    </div>
  )
}

export default function BackgroundRemover() {
  const [items, setItems] = useState([]) // { id, file, state: todo | done | bad, mask, side, found, thumb, w, h, reduced, strokes, redo }
  const [openId, setOpenId] = useState(null)
  const [view, setView] = useState(null) // { id, preview }
  const [phase, setPhase] = useState('idle') // idle | loading | starting | working
  const [dl, setDl] = useState(null)
  const [ready, setReady] = useState(false)
  const [paused, setPaused] = useState(false)
  const [saving, setSaving] = useState('')
  const [err, setErr] = useState('')
  const [clean, setClean] = useState(10)
  const [crop, setCrop] = useState(false)
  const [format, setFormat] = useState('image/png')
  const [bgType, setBgType] = useState('none')
  const [color, setColor] = useState('#ffffff')
  const [soften, setSoften] = useState(35)
  const [bgImage, setBgImage] = useState(null)
  const model = useRef(null), run = useRef(0)

  useEffect(() => () => { run.current++; model.current?.close(); model.current = null }, [])

  const add = useCallback((list) => {
    const f = [...list].filter(isImage)
    setErr(f.length ? '' : 'No images found there.')
    if (!f.length) return
    setPaused(false)
    setItems((x) => [...x, ...f.map((file) => ({ id: nextId++, file, state: 'todo', strokes: NO_STROKES, redo: NO_STROKES }))])
  }, [])
  const patch = useCallback((id, p) => setItems((x) => x.map((i) => (i.id === id ? { ...i, ...p } : i))), [])

  const todo = items.filter((x) => x.state === 'todo'), done = items.filter((x) => x.state === 'done')
  const item = done.find((x) => x.id === openId) || done[0]
  const busy = phase !== 'idle'

  const start = async () => {
    const me = ++run.current, live = () => run.current === me
    setErr(''); setPaused(false); setDl(null); setPhase(ready ? 'working' : 'loading')
    model.current ||= createRemover((p) => {
      if (p.type === 'progress') setDl(p)
      else setPhase((s) => (s === 'loading' ? 'starting' : s))
    })
    const m = model.current
    try { await m.load() } catch (e) {
      if (live()) { setPhase('idle'); setPaused(true); setErr(e.code === 'network' ? 'The cutout model could not be downloaded. Check your connection and try again.' : 'The cutout model could not start in this browser. Update the browser, or try on another device.') }
      return
    }
    if (!live()) return
    setReady(true); setPhase('working')
    for (const it of todo) {
      if (!live()) return
      let img
      try { img = await openImage(it.file, true) } catch { patch(it.id, { state: 'bad' }); continue }
      try {
        const result = await m.cut(img.canvas)
        if (!live()) return
        patch(it.id, { ...result, state: 'done', w: img.w, h: img.h, reduced: img.reduced, thumb: thumbnail(img.canvas, result) })
      } catch {
        if (live()) { setPaused(true); setErr('This device ran out of memory while working. Close other tabs and press Continue.') }
        break
      }
    }
    if (live()) setPhase('idle')
  }
  const stop = () => { run.current++; setPhase('idle'); setPaused(true) }
  // The first run waits for a click because of the download. After that, new images start on their own.
  useEffect(() => { if (ready && !busy && !paused && todo.length) start() })

  const itemId = item?.id, itemFile = item?.file, itemMask = item?.mask
  useEffect(() => {
    if (!itemMask) { setView(null); return }
    let live = true
    openImage(itemFile, true).then(({ canvas }) => { if (live) setView({ id: itemId, preview: createPreview(canvas, { mask: itemMask, side: Math.sqrt(itemMask.length) }) }) })
      .catch(() => { if (live) setErr('This image can no longer be read. Add it again.') })
    return () => { live = false }
  }, [itemId, itemFile, itemMask])

  const bg = useMemo(() => ({ type: bgType, color, blur: soften, image: bgImage }), [bgType, color, soften, bgImage])
  const pickBg = async (f) => {
    if (!f) return
    try { setBgImage((await openImage(f, true)).canvas); setBgType('image'); setErr('') } catch { setErr('That background image could not be opened.') }
  }
  const make = (it, type = format) => exportImage(it.file, it, it.strokes, { clean, bg, crop, format: type })
  const nameOf = (it, blob) => `${baseName(it.file.name)}-${bgType === 'none' ? 'no-bg' : 'new-bg'}.${EXT[blob.type] || 'png'}`
  const guard = async (label, work) => {
    setErr(''); setSaving(label)
    try { await work() } catch { setErr('The image could not be saved, probably because this device ran out of memory. Close other tabs and try again.') }
    setSaving('')
  }
  const save = () => guard('one', async () => { const b = await make(item); downloadBlob(b, nameOf(item, b)) })
  const copy = async () => {
    setErr(''); setSaving('copy')
    // Safari only allows copying when the promise is handed over right on the click.
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': make(item, 'image/png') })]); toast('Copied') }
    catch { setErr('This browser did not allow copying the image. Use Download instead.') }
    setSaving('')
  }
  const saveAll = () => guard('all', async () => {
    const files = []
    for (const [i, it] of done.entries()) {
      setSaving(`all ${i + 1}`)
      const b = await make(it)
      files.push(new File([b], nameOf(it, b), { type: b.type }))
    }
    downloadBlob(await buildZip([{ name: 'cutouts', files }]), 'cutouts.zip')
  })
  const clear = () => { stop(); setPaused(false); setItems([]); setOpenId(null); setErr('') }

  const finished = items.length - todo.length
  const pct = phase === 'loading' ? (dl ? (dl.loaded / dl.total) * 100 : 0) : phase === 'starting' ? 100 : items.length ? (finished / items.length) * 100 : 0
  const status = phase === 'loading' ? (dl ? `Downloading the model: ${formatBytes(dl.loaded)} of ${formatBytes(dl.total)}` : 'Getting the model ready…')
    : phase === 'starting' ? 'Starting the model…' : items.length > 1 ? `Working on image ${Math.min(finished + 1, items.length)} of ${items.length}` : 'Finding the subject… This can take up to half a minute on a slower device.'

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" multiple onFiles={add} title={items.length ? 'Add more images' : 'Drop images here'} hint="JPG, PNG, WebP, AVIF or SVG, one or many" />

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          {busy ? <Btn variant="primary" onClick={stop}><Square size={15} />Stop</Btn>
            : todo.length > 0 && <Btn variant="primary" onClick={start}><Play size={15} />{finished ? `Continue (${todo.length} left)` : todo.length > 1 ? `Remove ${todo.length} backgrounds` : 'Remove background'}</Btn>}
          <Btn onClick={clear} disabled={!!saving}><Trash2 size={15} />Clear</Btn>
          <span className="text-sm text-muted">{items.length} image{items.length > 1 ? 's' : ''}, {formatBytes(items.reduce((s, x) => s + x.file.size, 0))}</span>
        </div>
      )}
      {todo.length > 0 && !ready && !busy && <p className="text-sm text-muted">The first use downloads about 60 to 70 MB, which your browser keeps for next time. Your images stay on this device.</p>}
      {busy && (
        <div role="status">
          <div className="h-2 overflow-hidden rounded-full bg-soft"><div className={`h-full bg-accent transition-[width] ${phase === 'starting' || (phase === 'working' && items.length === 1) ? 'animate-pulse' : ''}`} style={{ width: `${phase === 'working' && items.length === 1 ? 100 : pct}%` }} /></div>
          <p className="mt-1.5 text-sm text-muted">{status}</p>
        </div>
      )}
      {err && <p className={ERR} role="alert">{err}</p>}

      {items.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto p-1">
          {items.map((x) => (
            <li key={x.id} className="shrink-0">
              <button type="button" disabled={x.state !== 'done'} onClick={() => setOpenId(x.id)} title={x.file.name} aria-label={x.file.name} aria-current={x.id === itemId}
                className={`grid h-20 w-20 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 p-1 text-center text-[11px] text-muted disabled:cursor-default ${x.id === itemId ? 'border-accent' : 'border-line'}`} style={x.thumb ? CHECKER : undefined}>
                {x.thumb ? <img src={x.thumb} alt="" className="max-h-[68px] max-w-full" /> : x.state === 'bad' ? 'Can’t open' : 'Waiting'}
              </button>
            </li>
          ))}
        </ul>
      )}
      {items.some((x) => x.state === 'bad') && <p className={ERR}>Could not open: {items.filter((x) => x.state === 'bad').map((x) => x.file.name).join(', ')}. The file may be damaged, or this browser may not support its format (HEIC photos open only in Safari).</p>}

      {item && (view?.id === item.id ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Stage key={item.id} item={item} view={view} bg={bg} clean={clean} crop={crop} onStroke={(strokes, redo) => patch(item.id, { strokes, redo })} />
          <div className="space-y-5">
            <div>
              <span className="label">Background</span>
              <Seg value={bgType} onChange={setBgType} options={[['none', 'None'], ['color', 'Color'], ['image', 'Image'], ['blur', 'Blur']]} />
              {bgType === 'color' && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {COLORS.map(([c, n]) => <button key={c} type="button" aria-label={n} title={n} aria-pressed={color === c} onClick={() => setColor(c)} className={`h-8 w-8 cursor-pointer rounded-full border ${color === c ? 'border-transparent outline-2 outline-offset-2 outline-accent' : 'border-line'}`} style={{ background: c }} />)}
                  <input type="color" aria-label="Custom color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12" />
                </div>
              )}
              {bgType === 'image' && (
                <label className="btn btn-ghost btn-sm mt-3">{bgImage ? 'Change image' : 'Choose an image'}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pickBg(e.target.files[0]); e.target.value = '' }} />
                </label>
              )}
              {bgType === 'blur' && <div className="mt-3"><Range label="Blur amount" value={soften} onChange={setSoften} min={0} max={100} suffix="%" /></div>}
            </div>
            <Range label="Clean up edges" value={clean} onChange={setClean} min={0} max={100} suffix="%" />
            <Toggle checked={crop} onChange={setCrop}>Crop to the subject</Toggle>
            <Field label="Save as">
              <Select value={format} onChange={(e) => setFormat(e.target.value)}>
                <option value="image/png">PNG</option><option value="image/webp">WebP (smaller)</option><option value="image/jpeg">JPG</option>
              </Select>
            </Field>
            {format === 'image/jpeg' && bgType === 'none' && <p className="text-sm text-muted">JPG cannot be see-through, so the background will be white.</p>}
            {done.length > 1 && <p className="text-sm text-muted">These settings apply to every image. Brush strokes belong to one image.</p>}
            <div className="flex flex-wrap gap-2">
              <Btn variant="primary" disabled={!!saving} onClick={save}><Download size={15} />{saving === 'one' ? 'Saving…' : 'Download'}</Btn>
              <Btn disabled={!!saving} onClick={copy}><Copy size={15} />{saving === 'copy' ? 'Copying…' : 'Copy'}</Btn>
              {done.length > 1 && <Btn disabled={!!saving || busy} onClick={saveAll}><Download size={15} />{saving.startsWith('all') ? `Saving ${saving.slice(4) || 1} of ${done.length}…` : `All ${done.length} as ZIP`}</Btn>}
            </div>
            <p className="text-sm text-muted">{item.w} × {item.h} px{item.reduced ? ', reduced because the original is over 16 megapixels' : ', full size'}{crop ? ', before cropping' : ''}</p>
          </div>
        </div>
      ) : <p className="py-10 text-center text-sm text-muted">Opening image…</p>)}
    </div>
  )
}
