// Photo Studio's document: a size plus a list of layers, bottom first. Positions are layer centres in document pixels.
import { drawShape, drawText, layoutText, roundRect } from './draw.js'
import { isPlain } from './fx.js'
import { applyOp, canvas, copyOf, ctx, stroke, tip } from './ops.js'
import { uid } from './history.js'

const rad = (d) => (d * Math.PI) / 180
export const makeLayer = (type, extra) => ({ id: uid(), type, name: type, x: 0, y: 0, rot: 0, flipX: false, flipY: false, opacity: 100, blend: 'source-over', hidden: false, locked: false, ...extra })
export const imageLayer = (asset, id, extra) => makeLayer('image', { asset: id, name: asset.file?.name || 'Image', w: asset.w, h: asset.h, ops: [], look: {}, round: 0, border: 0, borderColor: '#ffffff', shadow: 0, ...extra })
export function sizeOf(l, doc) { if (l.type !== 'text') return { w: l.w, h: l.type === 'shape' && (l.shape === 'line' || l.shape === 'arrow') ? Math.max(l.strokeW * 2.4, 1) : l.h }; const m = layoutText(l, doc.w); return { w: m.w, h: m.h } }

// Document point -> 0–1 inside the layer, and the test for "is this point on the layer"
export function toLocal(l, size, x, y) {
  const a = rad(-l.rot), dx = x - l.x, dy = y - l.y
  let u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a)
  if (l.flipX) u = -u
  if (l.flipY) v = -v
  return [u / size.w + 0.5, v / size.h + 0.5]
}
export function corners(l, size) {
  const a = rad(l.rot), c = Math.cos(a), s = Math.sin(a)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]].map(([i, j]) => { const u = (i * size.w) / 2, v = (j * size.h) / 2; return [l.x + u * c - v * s, l.y + u * s + v * c] })
}
const scaleLayer = (l, k) => ({ ...l, ...(l.type === 'text' ? { size: l.size * k } : { w: l.w * k, h: l.h * k }), ...(l.type === 'shape' ? { strokeW: l.strokeW * k } : {}) })
// Wrap width is a share of the canvas, so it changes when the canvas does and the text keeps its line breaks.
const rewrap = (l, was, now) => (l.type === 'text' && l.wrap ? { wrap: (l.wrap * was) / now } : {})
// Turns and scales everything around the middle of the document, then cuts out `box`.
export function transformDoc(doc, { angle = 0, scale = 1, box }) {
  const a = rad(angle), c = Math.cos(a) * scale, s = Math.sin(a) * scale, mx = doc.w / 2, my = doc.h / 2
  const b = box || { x: 0, y: 0, w: doc.w, h: doc.h }
  return {
    ...doc, w: Math.max(1, Math.round(b.w)), h: Math.max(1, Math.round(b.h)),
    layers: doc.layers.map((l) => { const x = l.x - mx, y = l.y - my; return { ...scaleLayer(l, scale), x: x * c - y * s + mx - b.x, y: x * s + y * c + my - b.y, rot: (l.rot + angle) % 360, ...rewrap(l, doc.w * scale, b.w) } }),
  }
}
export const quarterTurn = (doc, dir) => transformDoc(doc, { angle: 90 * dir, box: { x: (doc.w - doc.h) / 2, y: (doc.h - doc.w) / 2, w: doc.h, h: doc.w } })
export const flipDoc = (doc, axis) => ({ ...doc, layers: doc.layers.map((l) => { const f = axis === 'x' ? 'flipX' : 'flipY'; return { ...l, [axis]: (axis === 'x' ? doc.w : doc.h) - l[axis], rot: -l.rot, ...(l.type === 'text' ? {} : { [f]: !l[f] }) } }) })
export const resizeDoc = (doc, w, h) => { const k = w / doc.w; return { ...doc, w, h, layers: doc.layers.map((l) => ({ ...scaleLayer(l, k), x: l.x * k, y: l.y * k })) } }
// New canvas shape; everything is scaled to fit inside and centred.
export const refitDoc = (doc, w, h) => { const k = Math.min(w / doc.w, h / doc.h), ox = (w - doc.w * k) / 2, oy = (h - doc.h * k) / 2; return { ...doc, w, h, layers: doc.layers.map((l) => ({ ...scaleLayer(l, k), x: l.x * k + ox, y: l.y * k + oy, ...rewrap(l, doc.w * k, w) })) } }
// How much to zoom in so a straightened picture leaves no empty corners
export const coverScale = (w, h, angle) => { const a = Math.abs(rad(angle)); return Math.max(Math.cos(a) + (Math.sin(a) * h) / w, Math.cos(a) + (Math.sin(a) * w) / h) }

function drawStroke(target, s) {
  if (s.k === 'fill') return applyOp(target, s)
  const W = target.width, H = target.height, R = Math.max(0.5, s.r * Math.max(W, H)), alpha = (s.alpha ?? 100) / 100
  const c = canvas(W, H), x = ctx(c)
  if (s.hard >= 95 || s.k === 'marker') {
    x.lineCap = x.lineJoin = 'round'; x.lineWidth = R * 2; x.strokeStyle = s.color; x.beginPath()
    const p = s.pts.map(([a, b]) => [a * W, b * H]); x.moveTo(...p[0])
    if (p.length === 1) x.lineTo(p[0][0] + 0.01, p[0][1])
    for (let i = 1; i < p.length; i++) x.quadraticCurveTo(...p[i - 1], (p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2)
    x.lineTo(...p.at(-1)); x.stroke()
  } else {
    const t = tip(s.hard)
    s.pts.forEach((b, i) => {
      const a = s.pts[i - 1] || b, dx = (b[0] - a[0]) * W, dy = (b[1] - a[1]) * H, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(0.5, R * 0.2)))
      for (let j = i ? 1 : n; j <= n; j++) x.drawImage(t, a[0] * W + (dx * j) / n - R, a[1] * H + (dy * j) / n - R, R * 2, R * 2)
    })
    x.globalCompositeOperation = 'source-in'; x.fillStyle = s.color; x.fillRect(0, 0, W, H)
  }
  const o = ctx(target); o.save(); o.globalAlpha = alpha; o.globalCompositeOperation = s.k === 'erase' ? 'destination-out' : 'source-over'; o.drawImage(c, 0, 0); o.restore()
}
const startsWith = (list, head) => head && head.length <= list.length && head.every((o, i) => o === list[i])

// assets: { id: { canvas } }. `side` caps the size of painted layers.
export function createRenderer(assets, fx, side) {
  const cache = new Map()
  const entry = (l) => {
    const base = assets[l.asset]?.canvas
    let e = cache.get(l.id)
    if (!e || e.base !== base) { e = { base, ops: [], work: base, v: 0 }; cache.set(l.id, e) }
    if (e.ops !== l.ops) {
      if (!startsWith(l.ops, e.ops)) { e.work = base; e.ops = [] }
      const todo = l.ops.slice(e.ops.length)
      if (todo.length && e.work === base) e.work = copyOf(base)
      todo.forEach((o) => applyOp(e.work, o, base))
      e.ops = l.ops; e.v++
    }
    return e
  }
  const pixels = (l) => { // retouched and colour-corrected, before rounding
    const e = entry(l)
    if (!e.base) return null
    const key = isPlain(l.look) ? '' : JSON.stringify(l.look)
    if (e.key !== key || e.seen !== e.v) {
      if (key) {
        const s = fx.render(e.work, e.work.width, e.work.height, l.look)
        if (!e.toned || e.toned.width !== e.work.width || e.toned.height !== e.work.height) e.toned = canvas(e.work.width, e.work.height)
        const x = ctx(e.toned); x.globalCompositeOperation = 'copy'; x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-over'
      } else e.toned = null
      e.key = key; e.seen = e.v
    }
    return e.toned || e.work
  }
  const painted = (l) => {
    let e = cache.get(l.id)
    if (!e) { const k = Math.min(1, side / Math.max(l.cw, l.ch)); e = { work: canvas(l.cw * k, l.ch * k), ops: [] }; cache.set(l.id, e) }
    if (e.ops !== l.strokes) {
      if (!startsWith(l.strokes, e.ops)) { e.work = canvas(e.work.width, e.work.height); e.ops = [] }
      l.strokes.slice(e.ops.length).forEach((s) => drawStroke(e.work, s)); e.ops = l.strokes
    }
    if (e.live) { const c = copyOf(e.work); drawStroke(c, e.live); return c }
    return e.work
  }
  const drawLayer = (x, l, doc, raw) => {
    const t = x.getTransform(), k = Math.hypot(t.a, t.b)
    x.save(); x.translate(l.x, l.y); x.rotate(rad(l.rot)); x.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1)
    x.globalAlpha = l.opacity / 100; x.globalCompositeOperation = l.blend; x.imageSmoothingQuality = 'high'
    if (l.type === 'image') {
      let c = raw ? assets[l.asset]?.canvas : pixels(l)
      if (c) {
        const r = ((l.round || 0) / 200) * Math.min(l.w, l.h)
        if (r) { const o = canvas(c.width, c.height), ox = ctx(o), q = c.width / l.w; ox.translate(c.width / 2, c.height / 2); roundRect(ox, -c.width / 2, -c.height / 2, c.width, c.height, r * q); ox.clip(); ox.drawImage(c, -c.width / 2, -c.height / 2); c = o }
        if (l.shadow) { const b = (l.shadow / 100) * Math.max(l.w, l.h) * 0.08 * k; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = b; x.shadowOffsetY = b * 0.35 }
        x.drawImage(c, -l.w / 2, -l.h / 2, l.w, l.h); x.shadowColor = 'transparent'
        if (l.border) { const b = (l.border / 100) * Math.min(l.w, l.h) * 0.2; x.lineWidth = b; x.strokeStyle = l.borderColor; roundRect(x, -l.w / 2 + b / 2, -l.h / 2 + b / 2, l.w - b, l.h - b, Math.max(0, r - b / 2)); x.stroke() }
      }
    } else if (l.type === 'paint') x.drawImage(painted(l), -l.w / 2, -l.h / 2, l.w, l.h)
    else if (l.type === 'text') drawText(x, l, doc.w)
    else drawShape(x, l)
    x.restore()
  }
  return {
    entry, painted, pixels,
    // `x` must already be scaled so that one unit is one document pixel.
    draw(x, doc, raw = false) {
      if (doc.bg) { x.fillStyle = doc.bg; x.fillRect(0, 0, doc.w, doc.h) }
      for (const l of doc.layers) if (!l.hidden) drawLayer(x, l, doc, raw)
      const f = doc.frame, m = Math.min(doc.w, doc.h)
      if (raw || !f || (!f.size && !f.round)) return
      const b = (f.size / 100) * m * 0.25, r = (f.round / 200) * (m - b * 2)
      if (b) { x.fillStyle = f.color; roundRect(x, b, b, doc.w - b * 2, doc.h - b * 2, r); x.rect(-1, -1, doc.w + 2, doc.h + 2); x.fill('evenodd') } else { x.globalCompositeOperation = 'destination-in'; roundRect(x, 0, 0, doc.w, doc.h, r); x.fill(); x.globalCompositeOperation = 'source-over' }
    },
    // Paints on an image while the pointer moves. finish(ops) keeps the result under the new list of edits.
    brush(l, op) {
      const e = entry(l), before = op.k === 'heal' ? copyOf(e.work) : null
      if (e.work === e.base) e.work = copyOf(e.base)
      const s = stroke(e.work, op, e.base)
      return { add: (i) => { s.add(i); e.v++ }, finish: (ops) => { if (before) { e.work = before; applyOp(e.work, op, e.base) } e.ops = ops; e.v++ }, work: before || e.work }
    },
    live(l, s) { painted(l); cache.get(l.id).live = s },
    done(l, strokes) { const e = cache.get(l.id); if (e.live) drawStroke(e.work, e.live); e.live = null; e.ops = strokes },
    forget(ids) { for (const id of cache.keys()) if (!ids.has(id)) cache.delete(id) },
  }
}

export async function renderPhoto(doc, assets, fx, scale) {
  const c = canvas(doc.w * scale, doc.h * scale), x = ctx(c)
  x.scale(c.width / doc.w, c.height / doc.h)
  createRenderer(assets, fx, 6000).draw(x, doc)
  return c
}
