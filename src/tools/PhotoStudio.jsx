import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignCenterHorizontal, AlignCenterVertical, ArrowDown, ArrowUp, Bandage, Blend, Brush, Copy, CopyPlus, Crop, Download, Droplets, Eraser, Eye, EyeOff, FlipHorizontal2, FlipVertical2, Frame, Grid2x2, Highlighter, ImagePlus,
  Lasso, Lock, LockOpen, Moon, MousePointer2, PaintBucket, Palette, RotateCcw, RotateCw, Scissors, Shapes, SlidersHorizontal, Stamp, Sun, Trash2, Type, Undo, WandSparkles, ZoomIn, ZoomOut,
} from 'lucide-react'
import { Btn, Dropzone, Field, Input, Select, Toggle } from '../components/UI.jsx'
import { AdjustPanel, FilterGrid } from '../components/studio/Look.jsx'
import { Chip, IconBtn, Section, Shell, Slide, Swatch, spaceFree, typing, useSize } from '../components/studio/Shell.jsx'
import { TextPanel } from '../components/studio/TextPanel.jsx'
import { createRemover, MAX_PIXELS, openImage } from '../lib/cutout.js'
import { dropProject, loadProject, peekProject, saveProject } from '../lib/studio/autosave.js'
import { BLENDS, EMOJIS, SHAPES, TEXT, loadFont } from '../lib/studio/draw.js'
import { createFx } from '../lib/studio/fx.js'
import { uid, useHistory } from '../lib/studio/history.js'
import { canvas, copyOf, findPatch } from '../lib/studio/ops.js'
import { corners, coverScale, createRenderer, flipDoc, imageLayer, makeLayer, quarterTurn, refitDoc, renderPhoto, resizeDoc, sizeOf, toLocal, transformDoc } from '../lib/studio/photo.js'
import { toast } from '../lib/toast.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const TOOLS = [
  ['move', 'Layers', MousePointer2], ['crop', 'Crop', Crop], ['adjust', 'Adjust', SlidersHorizontal], ['filter', 'Filters', Blend], ['retouch', 'Retouch', Bandage],
  ['cut', 'Cutout', Scissors], ['draw', 'Draw', Brush], ['text', 'Text', Type], ['shape', 'Shapes', Shapes], ['frame', 'Frame', Frame],
]
const RATIOS = [['Free', 0], ['Original', -1], ['1:1', 1], ['4:5', 4 / 5], ['3:4', 3 / 4], ['2:3', 2 / 3], ['9:16', 9 / 16], ['5:4', 5 / 4], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9]]
const SIZES = [['Instagram post', 1080, 1350], ['Square post', 1080, 1080], ['Story / Reel', 1080, 1920], ['YouTube thumbnail', 1280, 720], ['X post', 1600, 900], ['LinkedIn banner', 1584, 396], ['Facebook cover', 1640, 624], ['Passport 35 × 45 mm', 827, 1063], ['A4 portrait', 2480, 3508], ['Full HD', 1920, 1080]]
const RETOUCH = [['heal', 'Heal', Bandage, 'Paint over a spot, wire or blemish and let go. It is filled in from its surroundings.'], ['clone', 'Clone', Stamp, 'Copies one part of the photo onto another.'], ['blur', 'Blur', Droplets, 'Softens what you paint over.'], ['pixelate', 'Pixelate', Grid2x2, 'Hides faces, number plates or text.'], ['lighten', 'Lighten', Sun, 'Brightens what you paint over.'], ['darken', 'Darken', Moon, 'Darkens what you paint over.'], ['sponge', 'Fade color', Palette, 'Takes color out of what you paint over.']]
const CUTS = [['erase', 'Erase', Eraser], ['restore', 'Restore', Undo], ['lasso', 'Lasso', Lasso], ['wand', 'Wand', WandSparkles]]
const PENS = [['brush', 'Brush', Brush], ['marker', 'Highlighter', Highlighter], ['fill', 'Fill', PaintBucket], ['erase', 'Eraser', Eraser]]
const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }
const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
const PREVIEW = PHONE ? 1400 : 2000
const EMPTY = { w: 1, h: 1, bg: null, layers: [], frame: null }
const ERR = 'text-sm text-[#c92a2a] dark:text-[#ff8787]'
let gesture = 0

function checker(x, w, h) {
  const c = canvas(20, 20), g = c.getContext('2d')
  g.fillStyle = '#fff'; g.fillRect(0, 0, 20, 20); g.fillStyle = '#d9dde4'; g.fillRect(0, 0, 10, 10); g.fillRect(10, 10, 10, 10)
  x.fillStyle = x.createPattern(c, 'repeat'); x.fillRect(0, 0, w, h)
}
async function readAsset(file) {
  const full = await openImage(file)
  const k = Math.min(1, PREVIEW / Math.max(full.w, full.h))
  let c = full.canvas
  while (c.width / 2 > full.w * k) c = copyOf(c, c.width / 2, c.height / 2)
  return { file, w: full.w, h: full.h, reduced: full.reduced, canvas: k < 1 ? copyOf(c, full.w * k, full.h * k) : c }
}

export default function PhotoStudio() {
  const hist = useHistory(EMPTY)
  const { doc, change } = hist
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(null)
  const [sel, setSel] = useState(null)
  const [tool, pickTool] = useState('move')
  const [mode, setMode] = useState({ retouch: 'heal', cut: 'erase', draw: 'brush' })
  const [o, setO] = useState({ size: 30, hard: 60, amount: 50, color: '#ff3b30', alpha: 100, tol: 25, near: true, keep: false, ratio: 0 })
  const [crop, setCrop] = useState(null) // { x, y, w, h, angle }
  const [full, setFull] = useState(false)
  const [before, setBefore] = useState(false)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [exp, setExp] = useState({ open: false, type: 'image/png', q: 92, scale: 100 })
  const [view, setView] = useState({ fit: true, k: 1, x: 0, y: 0 })
  const [blank, setBlank] = useState([1080, 1080])
  const [, redraw] = useState(0)
  const set = (p) => setO((v) => ({ ...v, ...p }))

  const assets = useRef({}), fx = useRef(null), rend = useRef(null), model = useRef(null)
  const holder = useRef(null), cv = useRef(null), over = useRef(null), ring = useRef(null)
  const act = useRef(null), points = useRef(new Map()), cloneFrom = useRef(null), space = useRef(false), addRef = useRef(null), swapRef = useRef(null)

  useEffect(() => { peekProject('photo').then(setSaved); return () => { model.current?.close(); fx.current?.close(); fx.current = null } }, [])
  if (!fx.current) { fx.current = createFx(); rend.current = createRenderer(assets.current, fx.current, PREVIEW) }

  const layer = doc.layers.find((l) => l.id === sel) || null
  // Adjust, filter, retouch and cutout need a picture: the selected one, or else the top one.
  const pic = layer?.type === 'image' ? layer : [...doc.layers].reverse().find((l) => l.type === 'image' && !l.hidden) || null

  const patch = useCallback((id, p, tag) => change((d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, ...(typeof p === 'function' ? p(l) : p) } : l)) }), tag && `${tag}:${id}`), [change])
  const addLayer = useCallback((l, at) => { change((d) => { const list = [...d.layers]; list.splice(at ?? list.length, 0, l); return { ...d, layers: list } }); setSel(l.id) }, [change])

  // ---------- opening ----------
  const begin = (d) => { hist.reset(d); setSel(d.layers.at(-1)?.id || null); setView((v) => ({ ...v, fit: true })); pickTool('move'); setCrop(null); setErr(''); setOpen(true) }
  const addFiles = async (files, fresh) => {
    setBusy('Opening…'); setErr('')
    const bad = []
    let d = fresh ? null : hist.live.current.now
    const news = []
    for (const f of files) {
      try {
        const a = await readAsset(f), id = uid(); assets.current[id] = a
        if (!d) d = { ...EMPTY, w: a.w, h: a.h }
        const k = !news.length && fresh ? 1 : Math.min(1, (d.w * 0.7) / a.w, (d.h * 0.7) / a.h)
        news.push(imageLayer(a, id, { x: d.w / 2, y: d.h / 2, w: a.w * k, h: a.h * k }))
      } catch { bad.push(f.name) }
    }
    if (news.length) { if (fresh) begin({ ...d, layers: news }); else { change((q) => ({ ...q, layers: [...q.layers, ...news] })); setSel(news.at(-1).id); pickTool('move') } }
    if (bad.length) setErr(`Could not open ${bad.join(', ')}. The file may be damaged, or this browser may not support its format (HEIC photos open only in Safari).`)
    setBusy('')
  }
  const resume = async () => {
    setBusy('Opening your last project…')
    const p = await loadProject('photo')
    try {
      if (!p) throw 0
      for (const id of Object.keys(p.files)) assets.current[id] = await readAsset(p.files[id])
      await Promise.all(p.doc.layers.filter((l) => l.type === 'text').map(loadFont))
      begin(p.doc)
    } catch { setErr('The saved project could not be opened.'); dropProject('photo'); setSaved(null) }
    setBusy('')
  }
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => { const ids = new Set(doc.layers.map((l) => l.asset).filter(Boolean)); saveProject('photo', doc, Object.fromEntries([...ids].map((id) => [id, assets.current[id].file]))) }, 1200)
    return () => clearTimeout(t)
  }, [doc, open])
  const close = () => { if (!window.confirm('Close this project? It is removed from this browser.')) return; dropProject('photo'); setSaved(null); setOpen(false); setFull(false); assets.current = {}; rend.current = createRenderer(assets.current, fx.current, PREVIEW); hist.reset(EMPTY) }

  // ---------- view ----------
  const size = useSize(holder, open)
  const pad = PHONE ? 14 : 28
  const fitK = Math.max(0.001, Math.min((size.w - pad * 2) / doc.w, (size.h - pad * 2) / doc.h))
  const vk = view.fit ? fitK : view.k, vx = view.fit ? (size.w - doc.w * fitK) / 2 : view.x, vy = view.fit ? (size.h - doc.h * fitK) / 2 : view.y
  const V = useRef(null); V.current = { k: vk, x: vx, y: vy }
  const zoomTo = useCallback((k, cx, cy) => {
    const v = V.current; k = Math.min(20, Math.max(fitK * 0.3, k))
    setView({ fit: false, k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k })
  }, [fitK])
  useEffect(() => {
    const el = over.current
    if (!el) return
    const h = (e) => { if (!(e.ctrlKey || e.metaKey || full)) return; e.preventDefault(); const b = el.getBoundingClientRect(); zoomTo(V.current.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.008 : 0.0015)), e.clientX - b.left, e.clientY - b.top) }
    el.addEventListener('wheel', h, { passive: false })
    return () => el.removeEventListener('wheel', h)
  }, [zoomTo, open, full])

  // ---------- drawing the stage ----------
  const paint = useCallback(() => {
    const c = cv.current
    if (!c || !size.w) return
    const r = Math.min(2, window.devicePixelRatio || 1), W = Math.round(size.w * r), H = Math.round(size.h * r)
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
    const x = c.getContext('2d'), { k, x: ox, y: oy } = V.current, d = hist.live.current.now
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H)
    const part = canvas(W, H), p = part.getContext('2d')
    p.setTransform(k * r, 0, 0, k * r, ox * r, oy * r); p.beginPath(); p.rect(0, 0, d.w, d.h); p.clip()
    if (crop?.angle) { const s = coverScale(d.w, d.h, crop.angle); p.translate(d.w / 2, d.h / 2); p.rotate((crop.angle * Math.PI) / 180); p.scale(s, s); p.translate(-d.w / 2, -d.h / 2) }
    rend.current.draw(p, d, before)
    x.save(); x.beginPath(); x.rect(ox * r, oy * r, d.w * k * r, d.h * k * r); x.clip(); checker(x, W, H); x.drawImage(part, 0, 0); x.restore()
  }, [size, crop, before])
  useEffect(paint)
  // Web fonts arrive late the first time they are used.
  const fontsKey = doc.layers.filter((l) => l.type === 'text').map((l) => l.font + l.bold + l.italic).join()
  useEffect(() => { let live = true; Promise.all(doc.layers.filter((l) => l.type === 'text').map(loadFont)).then(() => { if (live) redraw((n) => n + 1) }); return () => { live = false } }, [fontsKey])

  const setTool = (t) => { pickTool(t); setBefore(false); setExp((e) => ({ ...e, open: false })); setCrop(t === 'crop' ? { x: 0, y: 0, w: doc.w, h: doc.h, angle: 0 } : null); set({ ratio: 0 }) }
  // Undo can change the canvas size underneath an open crop box.
  useEffect(() => { if (tool === 'crop') setCrop({ x: 0, y: 0, w: doc.w, h: doc.h, angle: 0 }) }, [doc.w, doc.h])

  // ---------- pointer ----------
  const kind = tool === 'retouch' || tool === 'cut' || tool === 'draw' ? mode[tool] : ''
  const brushy = kind && !['lasso', 'wand', 'fill'].includes(kind)
  const where = (e) => { const b = over.current.getBoundingClientRect(), v = V.current, sx = e.clientX - b.left, sy = e.clientY - b.top; return { sx, sy, x: (sx - v.x) / v.k, y: (sy - v.y) / v.k } }
  const radius = () => (o.size * 0.7 + 1) / V.current.k // document pixels: the brush keeps its size on screen
  const ringAt = (e) => { const s = ring.current?.style; if (!s) return; const { sx, sy } = where(e), d = (o.size * 0.7 + 1) * 2; s.opacity = 1; s.width = s.height = `${d}px`; s.transform = `translate(${sx - d / 2}px, ${sy - d / 2}px)` }
  const hit = (p) => [...doc.layers].reverse().find((l) => { if (l.hidden || l.locked) return false; const s = sizeOf(l, doc), [u, v] = toLocal(l, s, p.x, p.y), e = 6 / V.current.k; return u > -e / s.w && u < 1 + e / s.w && v > -e / s.h && v < 1 + e / s.h && l.type !== 'paint' })
  const handleAt = (p) => {
    if (!layer || layer.locked || !showBox) return null
    const s = sizeOf(layer, doc), c = corners(layer, s), v = V.current, near = PHONE ? 22 : 12
    const on = ([x, y]) => Math.hypot(x * v.k + v.x - p.sx, y * v.k + v.y - p.sy) < near
    const a = (layer.rot * Math.PI) / 180, top = c[4]
    if (on([top[0] + (Math.sin(a) * 30) / v.k, top[1] - (Math.cos(a) * 30) / v.k])) return { t: 'turn' }
    const line = layer.shape === 'line' || layer.shape === 'arrow'
    for (let i = 0; i < 4; i++) if (!line && on(c[i])) return { t: 'scale', i }
    for (let i = 4; i < 8; i++) if ((layer.type === 'shape' || layer.type === 'image') && (!line || i % 2) && on(c[i])) return { t: 'side', i }
    return null
  }
  const cropHandle = (p) => {
    if (!crop) return null
    const v = V.current, near = PHONE ? 24 : 14, xs = [crop.x, crop.x + crop.w], ys = [crop.y, crop.y + crop.h]
    const l = Math.abs((p.x - xs[0]) * v.k) < near, r = Math.abs((p.x - xs[1]) * v.k) < near, t = Math.abs((p.y - ys[0]) * v.k) < near, b = Math.abs((p.y - ys[1]) * v.k) < near
    const inX = p.x > xs[0] - near / v.k && p.x < xs[1] + near / v.k, inY = p.y > ys[0] - near / v.k && p.y < ys[1] + near / v.k
    if ((l || r) && inY || (t || b) && inX) return { l: l && inY, r: r && !l && inY, t: t && inX, b: b && !t && inX }
    return inX && inY ? { move: true } : null
  }
  const pts01 = (l, p) => toLocal(l, l, p.x, p.y)
  const [lasso, setLasso] = useState(null)
  const [guides, setGuides] = useState([])

  const down = (e) => {
    if (e.button === 2) return
    over.current.setPointerCapture(e.pointerId)
    const p = where(e); points.current.set(e.pointerId, p)
    if (points.current.size === 2) { // pinch: drop whatever the first finger started
      cancel(); const [a, b] = [...points.current.values()], v = V.current
      act.current = { t: 'pinch', d: Math.hypot(a.sx - b.sx, a.sy - b.sy), mx: (a.sx + b.sx) / 2, my: (a.sy + b.sy) / 2, v: { ...v } }
      return
    }
    if (points.current.size > 2) return
    if (e.button === 1 || space.current) { act.current = { t: 'pan', p, v: { ...V.current } }; return }
    const tag = `#${++gesture}`
    if (tool === 'crop') { const h = cropHandle(p); if (h) act.current = { t: 'crop', h, p, c: crop }; return }
    if (tool === 'draw') return startDraw(p, tag)
    if (tool === 'retouch' || tool === 'cut') return startRetouch(e, p)
    const h = handleAt(p)
    if (h) { act.current = { ...h, p, l: layer, s: sizeOf(layer, doc), tag }; return }
    const l = hit(p)
    setSel(l?.id || null)
    // Outside the Layers tool the bottom photo stays put, so it is not dragged by accident.
    if (l && (l.type !== 'image' || (doc.layers.length > 1 && (tool === 'move' || l !== doc.layers[0])))) act.current = { t: 'move', p, l, tag }
    else if (!view.fit) act.current = { t: 'pan', p, v: { ...V.current } }
    if (l?.type === 'text' && e.detail > 1) pickTool('text')
  }
  const startDraw = (p, tag) => {
    // Drawing goes on its own layer, on top, so it can be hidden or removed later.
    let l = layer?.type === 'paint' && !layer.locked && !layer.hidden ? layer : [...doc.layers].reverse().find((q) => q.type === 'paint' && !q.locked && !q.hidden)
    if (!l && kind === 'erase') { toast('Nothing drawn yet'); return }
    if (!l) { l = makeLayer('paint', { name: 'Drawing', x: doc.w / 2, y: doc.h / 2, w: doc.w, h: doc.h, cw: doc.w, ch: doc.h, strokes: [] }); change((d) => ({ ...d, layers: [...d.layers, l] }), tag) }
    if (sel !== l.id) setSel(l.id)
    const [u, v] = pts01(l, p)
    if (kind === 'fill') { patchTag(l, { strokes: [...l.strokes, { k: 'fill', x: u, y: v, tol: o.tol, near: o.near, color: o.color }] }, tag); return }
    const s = { k: kind, r: radius() / Math.max(l.w, l.h), hard: o.hard, color: o.color, alpha: kind === 'marker' ? Math.min(45, o.alpha) : o.alpha, pts: [[u, v]] }
    act.current = { t: 'draw', l, s, tag }; rend.current.live(l, s); paint()
  }
  const patchTag = (l, p, tag) => change((d) => ({ ...d, layers: d.layers.map((q) => (q.id === l.id ? { ...q, ...p } : q)) }), tag)
  const startRetouch = (e, p) => {
    if (!pic) { toast('Add a photo first'); return }
    if (pic.locked) { toast('This layer is locked'); return }
    const [u, v] = pts01(pic, p)
    if (kind === 'wand') {
      if (u < 0 || v < 0 || u > 1 || v > 1) return
      patch(pic.id, (l) => ({ ops: [...l.ops, { k: 'wand', x: u, y: v, tol: o.tol, near: o.near }] })); return
    }
    if (kind === 'lasso') { act.current = { t: 'lasso', l: pic, pts: [[u, v]], line: [[p.x, p.y]] }; return }
    const op = { k: kind, r: radius() / Math.max(pic.w, pic.h), hard: o.hard, amount: o.amount, pts: [[u, v]] }
    if (kind === 'clone') {
      if (e.altKey || !cloneFrom.current || cloneFrom.current.l !== pic.id) { cloneFrom.current = { l: pic.id, u, v }; redraw((n) => n + 1); toast('Source set. Now paint where the copy should go.'); return }
      if (cloneFrom.current.dx == null) Object.assign(cloneFrom.current, { dx: cloneFrom.current.u - u, dy: cloneFrom.current.v - v })
      op.dx = cloneFrom.current.dx; op.dy = cloneFrom.current.dy
    }
    const b = rend.current.brush(pic, op); b.add(0)
    act.current = { t: 'retouch', l: pic, op, b }; paint()
  }
  const move = (e) => {
    if (brushy) ringAt(e)
    const p = where(e)
    if (points.current.has(e.pointerId)) points.current.set(e.pointerId, p)
    const a = act.current
    if (!a) { if (e.pointerType === 'mouse') hover(p); return }
    if (a.t === 'pinch') {
      if (points.current.size < 2) return
      const [f, g] = [...points.current.values()], d = Math.hypot(f.sx - g.sx, f.sy - g.sy), mx = (f.sx + g.sx) / 2, my = (f.sy + g.sy) / 2, k = Math.min(20, Math.max(fitK * 0.3, a.v.k * (d / a.d)))
      setView({ fit: false, k, x: mx - ((a.mx - a.v.x) / a.v.k) * k, y: my - ((a.my - a.v.y) / a.v.k) * k })
    } else if (a.t === 'pan') setView({ fit: false, k: a.v.k, x: a.v.x + p.sx - a.p.sx, y: a.v.y + p.sy - a.p.sy })
    else if (a.t === 'draw' || a.t === 'retouch') {
      const list = e.nativeEvent.getCoalescedEvents?.() || []
      for (const q of list.length ? list : [e]) { const s = a.s || a.op; s.pts.push(pts01(a.l, where(q))); a.b?.add(s.pts.length - 1) }
      if (!a.wait) { a.wait = true; requestAnimationFrame(() => { a.wait = false; paint() }) }
    } else if (a.t === 'lasso') { a.pts.push(pts01(a.l, p)); a.line.push([p.x, p.y]); setLasso([...a.line]) }
    else if (a.t === 'crop') dragCrop(a, p)
    else dragLayer(a, p, e.shiftKey)
  }
  const dragLayer = (a, p, shift) => {
    const { l } = a
    if (a.t === 'move') {
      let x = l.x + p.x - a.p.x, y = l.y + p.y - a.p.y
      if (Math.hypot(p.sx - a.p.sx, p.sy - a.p.sy) < 3 && !a.moved) return
      a.moved = true
      const s = sizeOf(l, doc), t = 7 / V.current.k, g = []
      const c = corners(l, s), hw = (Math.max(...c.map((q) => q[0])) - Math.min(...c.map((q) => q[0]))) / 2, hh = (Math.max(...c.map((q) => q[1])) - Math.min(...c.map((q) => q[1]))) / 2
      const near = (v, list) => list.find(([to]) => Math.abs(v - to) < t)
      const sx = near(x, [[doc.w / 2, doc.w / 2], [hw, 0], [doc.w - hw, doc.w]]), sy = near(y, [[doc.h / 2, doc.h / 2], [hh, 0], [doc.h - hh, doc.h]])
      if (sx) { x = sx[0]; g.push(['x', sx[1]]) }
      if (sy) { y = sy[0]; g.push(['y', sy[1]]) }
      setGuides(g); patch(l.id, { x, y }, a.tag)
    } else if (a.t === 'turn') {
      let r = (Math.atan2(p.y - l.y, p.x - l.x) * 180) / Math.PI + 90
      const step = shift ? 15 : 45, near = Math.round(r / step) * step
      if (shift || Math.abs(r - near) < 4) r = near
      patch(l.id, { rot: Math.round((((r + 180) % 360) + 360) % 360) - 180 }, a.tag)
    } else if (a.t === 'scale') {
      const opp = corners(l, a.s)[(a.i + 2) % 4], start = Math.hypot(a.p.x - opp[0], a.p.y - opp[1]), k = Math.max(0.02, Math.hypot(p.x - opp[0], p.y - opp[1]) / start)
      const next = { x: opp[0] + (l.x - opp[0]) * k, y: opp[1] + (l.y - opp[1]) * k }
      patch(l.id, l.type === 'text' ? { ...next, size: l.size * k } : { ...next, w: l.w * k, h: l.h * k }, a.tag)
    } else {
      const wide = a.i === 5 || a.i === 7, sign = a.i === 5 || a.i === 6 ? 1 : -1, r = ((l.rot + (wide ? 0 : 90)) * Math.PI) / 180, ux = Math.cos(r), uy = Math.sin(r)
      const d = ((p.x - a.p.x) * ux + (p.y - a.p.y) * uy) * sign, was = wide ? l.w : l.h, now = Math.max(4 / V.current.k, was + d), m = ((now - was) / 2) * sign
      patch(l.id, { [wide ? 'w' : 'h']: now, x: l.x + ux * m, y: l.y + uy * m }, a.tag)
    }
  }
  const ratioOf = (r) => (r === -1 ? doc.w / doc.h : r)
  const dragCrop = ({ h, p: s, c }, p) => {
    const dx = p.x - s.x, dy = p.y - s.y, ratio = ratioOf(o.ratio), min = 16 / V.current.k
    if (h.move) { setCrop({ ...c, x: Math.min(doc.w - c.w, Math.max(0, c.x + dx)), y: Math.min(doc.h - c.h, Math.max(0, c.y + dy)) }); return }
    let l = c.x, t = c.y, r = c.x + c.w, b = c.y + c.h
    if (h.l) l = Math.min(r - min, Math.max(0, l + dx)); if (h.r) r = Math.max(l + min, Math.min(doc.w, r + dx))
    if (h.t) t = Math.min(b - min, Math.max(0, t + dy)); if (h.b) b = Math.max(t + min, Math.min(doc.h, b + dy))
    if (ratio) {
      let w = r - l, q = b - t
      if ((h.l || h.r) && (h.t || h.b)) { if (w / q > ratio) w = q * ratio; else q = w / ratio } else if (h.l || h.r) q = w / ratio; else w = q * ratio
      const room = Math.min(1, (h.l ? r : doc.w - l) / w, (h.t ? b : doc.h - t) / q); w *= room; q *= room
      if (h.l) l = r - w; else r = l + w
      if (h.t) t = b - q; else b = t + q
    }
    setCrop({ ...c, x: l, y: t, w: r - l, h: b - t })
  }
  const pickRatio = (r) => {
    set({ ratio: r }); const q = ratioOf(r)
    if (q) { const w = Math.min(doc.w, doc.h * q), h = w / q; setCrop((c) => ({ ...c, x: (doc.w - w) / 2, y: (doc.h - h) / 2, w, h })) }
  }
  const up = (e) => {
    points.current.delete(e.pointerId)
    const a = act.current
    if (!a) return
    if (a.t === 'pinch') { if (!points.current.size) act.current = null; return }
    act.current = null; setGuides([])
    if (a.t === 'draw') {
      const strokes = [...a.l.strokes, a.s]; rend.current.done(a.l, strokes)
      patchTag(a.l, { strokes }, a.tag)
    } else if (a.t === 'retouch') {
      if (a.op.k === 'heal') Object.assign(a.op, findPatch(a.b.work, a.op))
      const ops = [...a.l.ops, a.op]; a.b.finish(ops); patch(a.l.id, { ops })
    } else if (a.t === 'lasso') { setLasso(null); if (a.pts.length > 5) patch(a.l.id, (l) => ({ ops: [...l.ops, { k: 'lasso', pts: a.pts, keep: o.keep }] })) }
  }
  const cancel = () => {
    const a = act.current; act.current = null; setLasso(null); setGuides([])
    if (a?.t === 'draw') { rend.current.live(a.l, null); paint() }
    if (a?.t === 'retouch') { rend.current.forget(new Set(doc.layers.filter((l) => l.id !== a.l.id).map((l) => l.id))); paint() }
  }
  const [cursor, setCursor] = useState('default')
  const hover = (p) => {
    let c = 'default'
    if (space.current) c = 'grab'
    else if (tool === 'crop') { const h = cropHandle(p); c = !h ? 'default' : h.move ? 'move' : (h.l && h.t) || (h.r && h.b) ? 'nwse-resize' : (h.r && h.t) || (h.l && h.b) ? 'nesw-resize' : h.l || h.r ? 'ew-resize' : 'ns-resize' }
    else if (kind) c = brushy ? 'none' : 'crosshair'
    else { const h = handleAt(p); c = h ? (h.t === 'turn' ? 'grab' : h.t === 'side' ? 'move' : 'nwse-resize') : hit(p) ? 'move' : 'default' }
    if (c !== cursor) setCursor(c)
  }

  // ---------- actions ----------
  const applyCrop = () => {
    if (!crop) return
    change((d) => transformDoc(d, { angle: crop.angle, scale: crop.angle ? coverScale(d.w, d.h, crop.angle) : 1, box: crop }))
    setCrop({ x: 0, y: 0, w: Math.round(crop.w), h: Math.round(crop.h), angle: 0 }); setView((v) => ({ ...v, fit: true }))
  }
  const refit = (fn) => { change(fn); setView((v) => ({ ...v, fit: true })) }
  const remove = () => { if (!layer) return; change((d) => ({ ...d, layers: d.layers.filter((l) => l.id !== layer.id) })); setSel(null) }
  const duplicate = () => { if (!layer) return; const off = Math.min(doc.w, doc.h) * 0.03; addLayer({ ...layer, id: uid(), name: `${layer.name} copy`, x: layer.x + off, y: layer.y + off }, doc.layers.indexOf(layer) + 1) }
  const shift = (l, by) => change((d) => { const i = d.layers.findIndex((q) => q.id === l.id), j = i + by; if (j < 0 || j >= d.layers.length) return d; const list = [...d.layers]; [list[i], list[j]] = [list[j], list[i]]; return { ...d, layers: list } })
  const addText = (extra = {}) => { addLayer(makeLayer('text', { ...TEXT, name: 'Text', size: doc.w * 0.09, x: doc.w / 2, y: doc.h / 2, ...extra })); if (!extra.emoji) pickTool('text') }
  const addShape = (shape) => { const s = Math.min(doc.w, doc.h) * 0.35, line = shape === 'line' || shape === 'arrow'; addLayer(makeLayer('shape', { name: SHAPES.find((q) => q[0] === shape)[1], shape, x: doc.w / 2, y: doc.h / 2, w: line ? s * 1.4 : s, h: shape === 'bubble' ? s * 0.75 : s, fillOn: true, fill: '#2b4bff', stroke: line ? '#ff3b30' : '#ffffff', strokeW: line ? s * 0.05 : 0, round: 0 })) }
  const setLook = (look, tag) => patch(pic.id, { look }, tag && `look-${tag}`)

  const cutBackground = async () => {
    const l = pic
    if (!l) return
    setErr(''); setBusy('Getting the cutout model ready…')
    model.current ||= createRemover((p) => { if (p.type === 'progress') setBusy(`Downloading the cutout model: ${formatBytes(p.loaded)} of ${formatBytes(p.total)}`) })
    try {
      await model.current.load(); setBusy('Finding the subject… This can take up to half a minute.')
      const r = await model.current.cut(copyOf(rend.current.entry(l).work))
      if (!r.found) toast('No clear subject found')
      else patch(l.id, (q) => ({ ops: [...q.ops, { k: 'mask', mask: r.mask, side: r.side }] }))
    } catch (e) { setErr(e.code === 'network' ? 'The cutout model could not be downloaded. Check your connection and try again.' : 'The background could not be removed on this device. Close other tabs and try again.') }
    setBusy('')
  }
  const blurBehind = () => {
    if (!pic) return
    // A blurred copy of the untouched photo goes under the cutout.
    addLayer({ ...pic, id: uid(), name: 'Blurred background', ops: pic.ops.filter((q) => !['mask', 'erase', 'lasso', 'wand', 'restore'].includes(q.k)), look: { ...pic.look, adj: { ...pic.look.adj, blur: 55 } }, shadow: 0 }, doc.layers.findIndex((l) => l.id === pic.id))
  }

  // ---------- saving ----------
  const outScale = Math.min(exp.scale / 100, Math.sqrt(MAX_PIXELS / (doc.w * doc.h)))
  const build = async (type) => {
    const real = {}
    for (const l of doc.layers) if (l.type === 'image' && !l.hidden && !real[l.asset]) real[l.asset] = { canvas: (await openImage(assets.current[l.asset].file)).canvas }
    await Promise.all(doc.layers.filter((l) => l.type === 'text').map(loadFont))
    let c = await renderPhoto(doc, real, fx.current, outScale)
    if (type === 'image/jpeg') { const f = canvas(c.width, c.height), x = f.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, f.width, f.height); x.drawImage(c, 0, 0); c = f }
    const blob = await new Promise((r) => c.toBlob(r, type, exp.q / 100))
    if (!blob) throw new Error('too big')
    return blob
  }
  const name = baseName(doc.layers.find((l) => l.type === 'image')?.name || 'design')
  const save = async () => {
    setErr(''); setBusy('Saving at full quality…'); await new Promise((r) => setTimeout(r, 30))
    try { const b = await build(exp.type); downloadBlob(b, `${name}-edited.${EXT[b.type] || 'png'}`); toast(`Saved, ${formatBytes(b.size)}`) } catch { setErr('The image could not be saved, probably because this device ran out of memory. Try a smaller size.') }
    setBusy('')
  }
  const copy = async () => {
    setErr(''); setBusy('Copying…')
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': build('image/png') })]); toast('Copied') } catch { setErr('This browser did not allow copying the image. Use Download instead.') }
    setBusy('')
  }

  // ---------- keyboard ----------
  const keys = useRef(null)
  keys.current = (e) => {
    if (!open || typing(e)) return
    const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey
    const stop = () => e.preventDefault()
    if (cmd && k === 'z') { stop(); e.shiftKey ? hist.redo() : hist.undo() } else if (cmd && k === 'y') { stop(); hist.redo() }
    else if (cmd && k === 'd' && layer) { stop(); duplicate() } else if (cmd && k === 's') { stop(); save() }
    else if (cmd || e.altKey) return
    else if ((k === 'delete' || k === 'backspace') && layer && !layer.locked) { stop(); remove() }
    else if (k.startsWith('arrow') && layer && !layer.locked && e.target.type !== 'range') { stop(); const n = e.shiftKey ? 10 : 1; patch(layer.id, (l) => ({ x: l.x + (k === 'arrowright' ? n : k === 'arrowleft' ? -n : 0), y: l.y + (k === 'arrowdown' ? n : k === 'arrowup' ? -n : 0) }), 'nudge') }
    else if (k === '[' || k === ']') set({ size: Math.min(100, Math.max(1, o.size + (k === ']' ? 5 : -5))) })
    else if (k === 'enter' && tool === 'crop' && e.target.tagName !== 'BUTTON') applyCrop()
    else if (k === 'escape') { if (exp.open) setExp({ ...exp, open: false }); else if (sel) setSel(null); else setFull(false) }
    else if (k === ' ' && spaceFree(e)) { stop(); space.current = true }
    else if (k === '0') setView((v) => ({ ...v, fit: true }))
    else { const t = { v: 'move', c: 'crop', a: 'adjust', f: 'filter', j: 'retouch', e: 'cut', b: 'draw', t: 'text', u: 'shape' }[k]; if (t) setTool(t) }
  }
  useEffect(() => {
    const d = (e) => keys.current(e), u = (e) => { if (e.key === ' ') space.current = false }
    const p = (e) => { if (e.clipboardData?.files?.length && holder.current) { const f = [...e.clipboardData.files].filter((q) => q.type.startsWith('image/')); if (f.length) paste.current(f) } }
    window.addEventListener('keydown', d); window.addEventListener('keyup', u); window.addEventListener('paste', p)
    return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); window.removeEventListener('paste', p) }
  }, [])
  const paste = useRef(null); paste.current = (f) => addFiles(f, false)

  const thumbKey = pic && tool === 'filter' ? `${pic.id}${pic.asset}` : ''
  const thumb = useMemo(() => (thumbKey ? copyOf(rend.current.entry(pic).work, 200, (200 * pic.h) / pic.w) : null), [thumbKey])

  if (!open) return (
    <div className="space-y-6">
      <Dropzone accept="image/*,.heic" multiple onFiles={(f) => addFiles(f, true)} title="Open photos to edit" hint="JPG, PNG, WebP, AVIF or SVG. Several photos open as layers" />
      {busy && <p className="text-sm text-muted" role="status">{busy}</p>}
      {err && <p className={ERR} role="alert">{err}</p>}
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Or start with an empty canvas" className="min-w-0 flex-1 basis-52"><Select value={blank.join('x')} onChange={(e) => setBlank(e.target.value.split('x').map(Number))}>{SIZES.map(([n, w, h]) => <option key={n} value={`${w}x${h}`}>{n} ({w} × {h})</option>)}</Select></Field>
        <Btn onClick={() => begin({ ...EMPTY, w: blank[0], h: blank[1], bg: '#ffffff' })}>Create canvas</Btn>
      </div>
      {saved && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-soft px-4 py-3 text-sm"><span>You have an unfinished project from {new Date(saved.at).toLocaleString()}.</span><span className="flex gap-2"><Btn size="sm" variant="primary" onClick={resume}>Continue</Btn><Btn size="sm" onClick={() => { dropProject('photo'); setSaved(null) }}>Discard</Btn></span></div>}
    </div>
  )

  const showBox = layer && !layer.hidden && ['move', 'text', 'shape', 'adjust', 'filter', 'frame'].includes(tool) && !before && layer.type !== 'paint'
  const box = showBox ? corners(layer, sizeOf(layer, doc)).map(([x, y]) => [x * vk + vx, y * vk + vy]) : null
  const Brushes = ({ amount }) => (<>
    <Slide label="Brush size" value={o.size} min={1} zero={30} onChange={(v) => set({ size: v })} />
    <Slide label="Edge hardness" value={o.hard} zero={60} onChange={(v) => set({ hard: v })} suffix="%" />
    {amount && <Slide label="Strength" value={o.amount} min={5} zero={50} onChange={(v) => set({ amount: v })} suffix="%" />}
  </>)
  const Wand = () => (<><Slide label="Color tolerance" value={o.tol} zero={25} onChange={(v) => set({ tol: v })} /><Toggle checked={o.near} onChange={(v) => set({ near: v })}>Only the connected area</Toggle></>)
  const choose = (list, group) => <div className="grid grid-cols-4 gap-1.5">{list.map(([id, n, I]) => <button key={id} type="button" aria-pressed={mode[group] === id} onClick={() => { setMode({ ...mode, [group]: id }); if (id !== 'clone') cloneFrom.current = null }} className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-0.5 py-2 text-[11.5px] font-semibold leading-tight ${mode[group] === id ? 'border-ink bg-ink text-bg' : 'border-line hover:border-ink/50'}`}><I size={17} />{n}</button>)}</div>
  const need = <p className="text-sm text-muted">Add a photo first. Use the image button in the top bar.</p>

  const layersPanel = (
    <Section title="Layers" right={<Btn size="sm" onClick={() => addRef.current.click()}><ImagePlus size={14} />Add image</Btn>}>
      <ul className="space-y-1">
        {[...doc.layers].reverse().map((l) => (
          <li key={l.id} className={`flex items-center gap-0.5 rounded-lg border ${l.id === sel ? 'border-accent bg-accent/10' : 'border-line'}`}>
            <button type="button" onClick={() => setSel(l.id)} className={`min-w-0 flex-1 cursor-pointer truncate px-2.5 py-2 text-left text-[13px] font-semibold ${l.hidden ? 'opacity-45' : ''}`}>{l.type === 'text' ? l.text || 'Text' : l.name}</button>
            <IconBtn label={l.locked ? 'Unlock layer' : 'Lock layer'} className="!h-8 !min-w-7 text-muted" onClick={() => patch(l.id, { locked: !l.locked })}>{l.locked ? <Lock size={14} /> : <LockOpen size={14} className="opacity-50" />}</IconBtn>
            <IconBtn label={l.hidden ? 'Show layer' : 'Hide layer'} className="!h-8 !min-w-7 text-muted" onClick={() => patch(l.id, { hidden: !l.hidden })}>{l.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconBtn>
          </li>
        ))}
      </ul>
      {!doc.layers.length && <p className="text-sm text-muted">Nothing here yet. Add an image, text or a shape.</p>}
    </Section>
  )
  const layerPanel = layer && (
    <>
      <Section title="Selected layer">
        <div className="flex flex-wrap gap-1">
          <IconBtn label="Bring forward" onClick={() => shift(layer, 1)}><ArrowUp size={16} /></IconBtn><IconBtn label="Send backward" onClick={() => shift(layer, -1)}><ArrowDown size={16} /></IconBtn>
          <IconBtn label="Flip left to right" onClick={() => patch(layer.id, { flipX: !layer.flipX })}><FlipHorizontal2 size={16} /></IconBtn><IconBtn label="Flip top to bottom" onClick={() => patch(layer.id, { flipY: !layer.flipY })}><FlipVertical2 size={16} /></IconBtn>
          <IconBtn label="Center left to right" onClick={() => patch(layer.id, { x: doc.w / 2 })}><AlignCenterVertical size={16} /></IconBtn><IconBtn label="Center top to bottom" onClick={() => patch(layer.id, { y: doc.h / 2 })}><AlignCenterHorizontal size={16} /></IconBtn>
          <IconBtn label="Duplicate" onClick={duplicate}><CopyPlus size={16} /></IconBtn><IconBtn label="Delete layer" disabled={layer.locked} onClick={remove}><Trash2 size={16} /></IconBtn>
        </div>
        <Slide label="Opacity" value={layer.opacity} zero={100} onChange={(v) => patch(layer.id, { opacity: v }, 'opacity')} suffix="%" />
        <Slide label="Rotation" value={Math.round(layer.rot)} min={-180} max={180} onChange={(v) => patch(layer.id, { rot: v }, 'rot')} suffix="°" />
        <Field label="Blend mode"><Select value={layer.blend} onChange={(e) => patch(layer.id, { blend: e.target.value })}>{BLENDS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Select></Field>
      </Section>
      {layer.type === 'image' && <Section title="Image style">
        <Slide label="Round corners" value={layer.round} onChange={(v) => patch(layer.id, { round: v }, 'round')} />
        <Slide label="Shadow" value={layer.shadow} onChange={(v) => patch(layer.id, { shadow: v }, 'shadow')} />
        <Slide label="Border" value={layer.border} onChange={(v) => patch(layer.id, { border: v }, 'border')} />
        {layer.border > 0 && <Swatch label="Border color" value={layer.borderColor} onChange={(v) => patch(layer.id, { borderColor: v }, 'bc')} />}
        <div className="flex flex-wrap gap-2">
          <Btn size="sm" onClick={() => { const k = Math.max(doc.w / layer.w, doc.h / layer.h); patch(layer.id, { w: layer.w * k, h: layer.h * k, x: doc.w / 2, y: doc.h / 2, rot: 0 }) }}>Fill canvas</Btn>
          <Btn size="sm" onClick={() => swapRef.current.click()}>Replace photo</Btn>
          {layer.ops.length > 0 && <Btn size="sm" onClick={() => patch(layer.id, { ops: [] })}>Undo all retouching</Btn>}
        </div>
      </Section>}
    </>
  )
  const shapeStyle = layer?.type === 'shape' && (
    <Section title="Shape style">
      {layer.shape !== 'line' && layer.shape !== 'arrow' && <><Toggle checked={layer.fillOn} onChange={(v) => patch(layer.id, { fillOn: v })}>Fill</Toggle>{layer.fillOn && <Swatch label="Fill color" value={layer.fill} onChange={(v) => patch(layer.id, { fill: v }, 'fill')} />}</>}
      <Slide label="Line thickness" value={+((layer.strokeW / Math.min(doc.w, doc.h)) * 100).toFixed(1)} max={15} step={0.1} zero={null} onChange={(v) => patch(layer.id, { strokeW: (v / 100) * Math.min(doc.w, doc.h) }, 'sw')} />
      <Swatch label="Line color" value={layer.stroke} onChange={(v) => patch(layer.id, { stroke: v }, 'stroke')} />
      {layer.shape === 'rect' && <Slide label="Round corners" value={layer.round} onChange={(v) => patch(layer.id, { round: v }, 'round')} />}
    </Section>
  )
  const frame = doc.frame || { size: 0, round: 0, color: '#ffffff' }

  const panel = exp.open ? (
    <Section title="Download">
      <Field label="Format"><Select value={exp.type} onChange={(e) => setExp({ ...exp, type: e.target.value })}><option value="image/png">PNG (best quality)</option><option value="image/jpeg">JPG (smaller)</option><option value="image/webp">WebP (smallest)</option></Select></Field>
      {exp.type !== 'image/png' && <Slide label="Quality" value={exp.q} min={30} zero={92} onChange={(v) => setExp({ ...exp, q: v })} suffix="%" />}
      <Slide label="Size" value={exp.scale} min={10} max={300} step={5} zero={100} onChange={(v) => setExp({ ...exp, scale: v })} suffix="%" />
      <p className="text-sm text-muted">{Math.round(doc.w * outScale)} × {Math.round(doc.h * outScale)} px{outScale < exp.scale / 100 ? ', the largest this browser can save' : ''}</p>
      {exp.type === 'image/jpeg' && !doc.bg && <p className="text-sm text-muted">See-through areas become white in a JPG.</p>}
      <div className="flex flex-wrap gap-2"><Btn variant="primary" disabled={!!busy} onClick={save}><Download size={15} />Download</Btn><Btn disabled={!!busy} onClick={copy}><Copy size={15} />Copy</Btn></div>
      <Btn size="sm" onClick={close}>Close project</Btn>
    </Section>
  ) : tool === 'move' ? <>{layersPanel}{layerPanel}{shapeStyle}<Section title="Canvas"><Toggle checked={!!doc.bg} onChange={(v) => change((d) => ({ ...d, bg: v ? '#ffffff' : null }))}>Background color</Toggle>{doc.bg && <Swatch label="Color" value={doc.bg} onChange={(v) => change((d) => ({ ...d, bg: v }), 'bg')} />}<p className="text-[13px] text-muted">{doc.w} × {doc.h} px</p></Section></>
    : tool === 'crop' && crop ? (<>
      <Section title="Crop">
        <div className="flex flex-wrap gap-1.5">{RATIOS.map(([n, r]) => <Chip key={n} on={o.ratio === r} onClick={() => pickRatio(r)}>{n}</Chip>)}</div>
        <Slide label="Straighten" value={crop.angle} min={-45} max={45} step={0.5} onChange={(v) => setCrop({ ...crop, angle: v })} suffix="°" />
        <p className="text-[13px] text-muted">{Math.round(crop.w)} × {Math.round(crop.h)} px</p>
        <Btn variant="primary" className="w-full" onClick={applyCrop}>Apply crop</Btn>
      </Section>
      <Section title="Turn and flip"><div className="flex flex-wrap gap-1">
        <IconBtn label="Turn left" onClick={() => refit((d) => quarterTurn(d, -1))}><RotateCcw size={17} /></IconBtn><IconBtn label="Turn right" onClick={() => refit((d) => quarterTurn(d, 1))}><RotateCw size={17} /></IconBtn>
        <IconBtn label="Flip left to right" onClick={() => change((d) => flipDoc(d, 'x'))}><FlipHorizontal2 size={17} /></IconBtn><IconBtn label="Flip top to bottom" onClick={() => change((d) => flipDoc(d, 'y'))}><FlipVertical2 size={17} /></IconBtn>
      </div></Section>
      <Resize key={`${doc.w}x${doc.h}`} doc={doc} onApply={(w, h) => refit((d) => resizeDoc(d, w, h))} onPreset={(w, h) => refit((d) => ({ ...refitDoc(d, w, h), bg: d.bg || '#ffffff' }))} />
    </>)
    : tool === 'adjust' ? (pic ? <AdjustPanel look={pic.look} onChange={setLook} /> : need)
    : tool === 'filter' ? (pic ? <FilterGrid look={pic.look} onChange={setLook} source={thumb} fx={fx.current} /> : need)
    : tool === 'retouch' ? (pic ? <Section title="Retouch">{choose(RETOUCH, 'retouch')}<p className="text-[13px] text-muted">{RETOUCH.find((r) => r[0] === kind)[3]}{kind === 'clone' && (cloneFrom.current ? ' Paint now.' : ' Tap the spot to copy from first.')}</p>{kind === 'clone' && cloneFrom.current && <Btn size="sm" onClick={() => { cloneFrom.current = null; redraw((n) => n + 1) }}>Pick a new source</Btn>}{Brushes({ amount: !['heal', 'clone'].includes(kind) })}</Section> : need)
    : tool === 'cut' ? (pic ? <>
      <Section title="Remove background"><Btn variant="primary" className="w-full" disabled={!!busy} onClick={cutBackground}><Scissors size={15} />Remove background</Btn><p className="text-[13px] text-muted">Runs on this device. The first use downloads about 60 to 70 MB.</p>
        <div className="flex flex-wrap gap-2"><Btn size="sm" onClick={blurBehind}>Blurred background</Btn><Btn size="sm" onClick={() => change((d) => ({ ...d, bg: d.bg ? null : '#ffffff' }))}>{doc.bg ? 'See-through canvas' : 'White canvas'}</Btn></div>{doc.bg && <Swatch label="Canvas color" value={doc.bg} onChange={(v) => change((d) => ({ ...d, bg: v }), 'bg')} />}</Section>
      <Section title="By hand">{choose(CUTS, 'cut')}{kind === 'lasso' ? <><p className="text-[13px] text-muted">Draw around an area.</p><Toggle checked={o.keep} onChange={(v) => set({ keep: v })}>Keep the inside, remove the rest</Toggle></> : kind === 'wand' ? <><p className="text-[13px] text-muted">Tap a color to remove it.</p>{Wand()}</> : Brushes({})}</Section>
    </> : need)
    : tool === 'draw' ? <Section title="Draw">{choose(PENS, 'draw')}{kind !== 'erase' && <Swatch label="Color" value={o.color} onChange={(v) => set({ color: v })} />}{kind === 'fill' ? <><p className="text-[13px] text-muted">Tap inside a shape you have drawn to fill it.</p>{Wand()}</> : <>{Brushes({})}{kind === 'brush' && <Slide label="Opacity" value={o.alpha} min={5} zero={100} onChange={(v) => set({ alpha: v })} suffix="%" />}</>}</Section>
    : tool === 'text' ? <><Btn variant={layer?.type === 'text' ? 'ghost' : 'primary'} className="w-full" onClick={() => addText()}><Type size={15} />Add text</Btn>{layer?.type === 'text' && <><TextPanel item={layer} W={doc.w} onChange={(p, tag) => patch(layer.id, p, tag)} />{layerPanel}</>}</>
    : tool === 'shape' ? <>
      <Section title="Add a shape"><div className="flex flex-wrap gap-1.5">{SHAPES.map(([id, n]) => <Chip key={id} onClick={() => addShape(id)}>{n}</Chip>)}</div></Section>{shapeStyle}
      <Section title="Stickers"><div className="grid grid-cols-7 gap-1">{EMOJIS.map((e) => <button key={e} type="button" aria-label={`Add ${e}`} onClick={() => addText({ text: e, name: e, shadow: 0, size: Math.min(doc.w, doc.h) * 0.2, emoji: true, bold: false })} className="aspect-square cursor-pointer rounded-lg text-2xl hover:bg-soft">{e}</button>)}</div></Section>{layerPanel}</>
    : <Section title="Frame">
      <Slide label="Border width" value={frame.size} onChange={(v) => change((d) => ({ ...d, frame: { ...frame, size: v } }), 'fs')} /><Slide label="Round corners" value={frame.round} onChange={(v) => change((d) => ({ ...d, frame: { ...frame, round: v } }), 'fr')} />
      <Swatch label="Border color" value={frame.color} onChange={(v) => change((d) => ({ ...d, frame: { ...frame, color: v } }), 'fc')} />{doc.frame && <Btn size="sm" onClick={() => change((d) => ({ ...d, frame: null }))}>Remove frame</Btn>}
      <p className="text-[13px] text-muted">For a vignette, use Adjust, then Effects.</p></Section>

  const stage = (
    <div ref={holder} className="absolute inset-0 overflow-hidden bg-soft">
      <canvas ref={cv} className="absolute inset-0 h-full w-full" />
      <div ref={over} data-stage className="absolute inset-0 touch-none select-none" style={{ cursor }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => { points.current.delete(e.pointerId); cancel() }} onPointerLeave={() => { if (ring.current) ring.current.style.opacity = 0 }}
        onContextMenu={(e) => e.preventDefault()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles([...e.dataTransfer.files], false) }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {box && <g fill="none" stroke="var(--accent)" strokeWidth="1.5">
            <polygon points={box.slice(0, 4).map((p) => p.join()).join(' ')} />
            {!layer.locked && <><line x1={box[4][0]} y1={box[4][1]} x2={box[4][0] + Math.sin((layer.rot * Math.PI) / 180) * 30} y2={box[4][1] - Math.cos((layer.rot * Math.PI) / 180) * 30} />
              <circle cx={box[4][0] + Math.sin((layer.rot * Math.PI) / 180) * 30} cy={box[4][1] - Math.cos((layer.rot * Math.PI) / 180) * 30} r="6.5" fill="#fff" />
              {box.map((p, i) => (i < 4 ? !['line', 'arrow'].includes(layer.shape) : (layer.type === 'shape' || layer.type === 'image') && (!['line', 'arrow'].includes(layer.shape) || i % 2)) && <circle key={i} cx={p[0]} cy={p[1]} r={i < 4 ? 6.5 : 4.5} fill="#fff" />)}</>}
          </g>}
          {guides.map(([a, v]) => (a === 'x' ? <line key={a} x1={v * vk + vx} x2={v * vk + vx} y1="0" y2="100%" stroke="#ff2d95" /> : <line key={a} y1={v * vk + vy} y2={v * vk + vy} x1="0" x2="100%" stroke="#ff2d95" />))}
          {lasso && <polygon points={lasso.map(([x, y]) => `${x * vk + vx},${y * vk + vy}`).join(' ')} fill="rgba(43,75,255,.15)" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="5 4" />}
          {crop && (() => { const x = crop.x * vk + vx, y = crop.y * vk + vy, w = crop.w * vk, h = crop.h * vk; return <>
            <path d={`M0 0H${size.w}V${size.h}H0ZM${x} ${y}V${y + h}H${x + w}V${y}Z`} fill="rgba(8,12,22,.58)" fillRule="evenodd" />
            <path d={`M${x + w / 3} ${y}v${h}M${x + (w * 2) / 3} ${y}v${h}M${x} ${y + h / 3}h${w}M${x} ${y + (h * 2) / 3}h${w}`} stroke="rgba(255,255,255,.45)" />
            <rect x={x} y={y} width={w} height={h} fill="none" stroke="#fff" strokeWidth="1.5" />
            {[[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]].map(([a, b, i, j]) => <path key={`${i}${j}`} d={`M${a + 20 * i} ${b}H${a}V${b + 20 * j}`} fill="none" stroke="#fff" strokeWidth="5" />)}</> })()}
        </svg>
        <div ref={ring} className={`pointer-events-none absolute left-0 top-0 rounded-full border-2 border-white opacity-0 shadow-[0_0_0_1.5px_rgba(0,0,0,.7)] ${brushy ? '' : 'hidden'}`} />
      </div>
      {(busy || err) && <div className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13px] shadow-lg" role={err ? 'alert' : 'status'}><span className={err ? ERR : busy ? 'animate-pulse' : ''}>{err || busy}</span>{err && <button type="button" className="cursor-pointer font-semibold" onClick={() => setErr('')}>OK</button>}</div>}
      {before && <span className="absolute left-3 top-3 rounded-lg bg-ink px-2.5 py-1 text-[12px] font-semibold text-bg">Before</span>}
    </div>
  )
  const mid = [size.w / 2, size.h / 2]
  return (
    <>
      <Shell tools={TOOLS} tool={exp.open ? '' : tool} setTool={setTool} hist={hist} full={full} setFull={setFull} stage={stage} panel={panel} bar={<>
        <IconBtn label="Add image" onClick={() => addRef.current.click()}><ImagePlus size={17} /></IconBtn>
        <IconBtn label="Show the original" on={before} onClick={() => setBefore(!before)}>{before ? <EyeOff size={17} /> : <Eye size={17} />}</IconBtn>
        <span className="flex-1" />
        <IconBtn label="Zoom out" onClick={() => zoomTo(vk / 1.3, ...mid)}><ZoomOut size={17} /></IconBtn>
        <button type="button" title="Fit to screen" aria-label="Fit to screen" onClick={() => setView({ ...view, fit: true })} className="hidden w-12 cursor-pointer rounded-lg py-1.5 text-center font-mono text-[12px] hover:bg-soft @md:block">{Math.round(vk * 100)}%</button>
        <IconBtn label="Zoom in" onClick={() => zoomTo(vk * 1.3, ...mid)}><ZoomIn size={17} /></IconBtn>
        <Btn size="sm" variant="primary" onClick={() => setExp({ ...exp, open: !exp.open })}><Download size={15} /><span className="hidden @md:inline">Export</span></Btn>
      </>} />
      <input ref={addRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles([...e.target.files], false); e.target.value = '' }} />
      <input ref={swapRef} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files[0]; e.target.value = ''
        if (!f || !layer) return
        try { const a = await readAsset(f), id = uid(); assets.current[id] = a; const k = Math.max(layer.w / a.w, layer.h / a.h); patch(layer.id, { asset: id, name: f.name, w: a.w * k, h: a.h * k, ops: [] }) } catch { setErr('That photo could not be opened.') }
      }} />
      <p className="mt-3 text-[13px] text-muted">Your project is kept in this browser until you close it. Shortcuts: Ctrl Z undo, Ctrl D duplicate, [ and ] brush size, Space to pan, Ctrl and scroll to zoom.</p>
    </>
  )
}

function Resize({ doc, onApply, onPreset }) {
  const [w, setW] = useState(doc.w), [h, setH] = useState(doc.h)
  const ok = w >= 1 && h >= 1 && w * h <= MAX_PIXELS
  return (
    <Section title="Resize">
      <div className="grid grid-cols-2 gap-2">
        <Field label="Width"><Input type="number" min="1" value={w} onChange={(e) => { const v = Math.round(+e.target.value); setW(v); setH(Math.max(1, Math.round((v * doc.h) / doc.w))) }} /></Field>
        <Field label="Height"><Input type="number" min="1" value={h} onChange={(e) => { const v = Math.round(+e.target.value); setH(v); setW(Math.max(1, Math.round((v * doc.w) / doc.h))) }} /></Field>
      </div>
      {!ok && <p className="text-[13px] text-muted">Pick a size of up to 16 megapixels.</p>}
      <Btn size="sm" disabled={!ok || (w === doc.w && h === doc.h)} onClick={() => onApply(w, h)}>Resize</Btn>
      <Field label="Or fit it onto a ready-made size"><Select value="" onChange={(e) => { const s = SIZES[e.target.value]; if (s) onPreset(s[1], s[2]) }}><option value="">Choose a size</option>{SIZES.map(([n, a, b], i) => <option key={n} value={i}>{n} ({a} × {b})</option>)}</Select></Field>
    </Section>
  )
}
