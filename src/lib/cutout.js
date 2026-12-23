// Background Remover: talks to the model worker, and turns its mask into a clean cutout.
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
const ctx2d = (c, read) => { const x = c.getContext('2d', read ? { willReadFrequently: true } : undefined); x.imageSmoothingQuality = 'high'; return x }

export const MAX_PIXELS = 16e6 // iOS refuses canvases a little above this
const PREVIEW = 1600

// ---------- model ----------
const phone = () => navigator.userAgentData?.mobile ?? (/Android|iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1))
const GPU_LIMIT = 40_000 // a stuck GPU driver never answers, so give up and use the CPU

// Best setup first. When one fails, the next is tried, and stays in use until the page is closed.
export function createRemover(onProgress) {
  const plans = phone() ? [{ gpu: true, side: 512 }, { gpu: false, side: 512 }] : [{ gpu: true, side: 1024 }, { gpu: false, side: 1024 }, { gpu: false, side: 512 }]
  let at = 0, worker = null, loading = null, count = 0, dead = false
  const waiting = new Map()
  const drop = (message, code) => {
    worker?.terminate(); worker = null; loading = null
    const all = [...waiting.values()]; waiting.clear()
    all.forEach((p) => p.reject(Object.assign(new Error(message), { code })))
  }
  const call = (job, args, transfer = []) => {
    if (dead) return Promise.reject(Object.assign(new Error('closed'), { code: 'closed' }))
    if (!worker) {
      worker = new Worker(new URL('../workers/cutout.worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        if (data.type === 'progress' || data.type === 'starting') return onProgress(data)
        const p = waiting.get(data.id); waiting.delete(data.id)
        if (data.type === 'done') p?.resolve(data.result)
        else p?.reject(Object.assign(new Error(data.message), { code: data.code }))
      }
      worker.onerror = (e) => { e.preventDefault?.(); drop('worker', 'setup') }
    }
    const id = ++count
    return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ id, job, ...args }, transfer) })
  }
  const attempt = async (work) => {
    for (;;) {
      try { return await work(plans[at]) } catch (e) {
        if (e.code !== 'setup' || at === plans.length - 1) { if (e.code === 'setup') drop('failed', 'closed'); throw e }
        drop('restart', 'closed'); at++
      }
    }
  }
  const load = (plan) => {
    if (!loading) { loading = call('load', { gpu: plan.gpu }); loading.catch(() => { loading = null }) }
    return loading
  }
  return {
    load: () => attempt(load),
    cut: (source) => attempt(async (plan) => {
      await load(plan)
      const px = modelInput(source, plan.side)
      const job = call('cut', { data: px.buffer, side: plan.side }, [px.buffer])
      if (!plan.gpu) return job
      let t
      const late = new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('timeout'), { code: 'setup' })), GPU_LIMIT) })
      job.catch(() => {})
      try { return await Promise.race([job, late]) } finally { clearTimeout(t) }
    }),
    close: () => { dead = true; drop('closed', 'closed') },
  }
}

// ---------- reading images ----------
async function decode(file) {
  try { return await createImageBitmap(file) } catch { /* SVG and a few others only load through <img> */ }
  const url = URL.createObjectURL(file.type ? file : new Blob([file], { type: /\.svg$/i.test(file.name) ? 'image/svg+xml' : '' }))
  try { const img = new Image(); img.src = url; await img.decode(); return img } finally { URL.revokeObjectURL(url) }
}
// Halving step by step keeps detail that one big shrink would skip over in some browsers.
function shrink(src, sw, sh, w, h) {
  let c = src
  while (sw / 2 > w && sh / 2 > h) {
    const next = canvas(sw / 2, sh / 2)
    ctx2d(next).drawImage(c, 0, 0, sw, sh, 0, 0, next.width, next.height)
    c = next; sw = next.width; sh = next.height
  }
  const out = canvas(w, h)
  ctx2d(out, true).drawImage(c, 0, 0, sw, sh, 0, 0, out.width, out.height)
  return out
}
// The image as a canvas, at full size (up to MAX_PIXELS) or small enough for the on-screen preview.
export async function openImage(file, preview = false) {
  const src = await decode(file)
  const w0 = src.naturalWidth || src.width || 1024, h0 = src.naturalHeight || src.height || 1024
  const full = Math.min(1, Math.sqrt(MAX_PIXELS / (w0 * h0)))
  const w = Math.max(1, Math.round(w0 * full)), h = Math.max(1, Math.round(h0 * full))
  const k = preview ? Math.min(1, PREVIEW / Math.max(w, h)) : 1
  const c = shrink(src, w0, h0, w * k, h * k)
  src.close?.()
  return { canvas: c, w, h, reduced: full < 1 }
}
function modelInput(source, side) {
  const c = shrink(source, source.width, source.height, side, side), x = ctx2d(c, true)
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#808080'; x.fillRect(0, 0, side, side) // see-through areas become plain grey
  return x.getImageData(0, 0, side, side).data
}

// ---------- mask and brush ----------
export function maskCanvas({ mask, side }) {
  const c = canvas(side, side), x = ctx2d(c), im = x.createImageData(side, side), d = im.data
  for (let i = 0; i < mask.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = mask[i]; d[i * 4 + 3] = 255 }
  x.putImageData(im, 0, 0)
  return c
}
const stamps = {}
function stamp(mode) {
  if (stamps[mode]) return stamps[mode]
  const c = canvas(128, 128), x = ctx2d(c), v = mode === 'erase' ? 0 : 255, g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, `rgba(${v},${v},${v},1)`); g.addColorStop(0.75, `rgba(${v},${v},${v},1)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`)
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  return (stamps[mode] = c)
}
// Positions run from 0 to 1 across the image, and r is a share of its longer side, so a stroke fits any size.
export function brush(x, mode, r, from, to, W, H) {
  const R = r * Math.max(W, H), dx = (to[0] - from[0]) * W, dy = (to[1] - from[1]) * H
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(0.5, R * 0.25))), s = stamp(mode)
  for (let i = 1; i <= n; i++) x.drawImage(s, from[0] * W + (dx * i) / n - R, from[1] * H + (dy * i) / n - R, R * 2, R * 2)
}
export function drawMask(x, mask, strokes, W, H, top = 0) {
  x.setTransform(1, 0, 0, 1, 0, -top)
  x.drawImage(mask, 0, 0, W, H)
  for (const s of strokes) s.points.forEach((p, i) => brush(x, s.mode, s.r, s.points[i - 1] || p, p, W, H))
  x.setTransform(1, 0, 0, 1, 0, 0)
}

// ---------- edge colours ----------
function blur(src, w, h, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length)
  const pass = (a, b, len, lines, step, next) => {
    for (let l = 0; l < lines; l++) {
      const o = l * next
      let sum = 0, n = 0
      for (let i = 0; i < r && i < len; i++) { sum += a[o + i * step]; n++ }
      for (let i = 0; i < len; i++) {
        if (i + r < len) { sum += a[o + (i + r) * step]; n++ }
        if (i - r - 1 >= 0) { sum -= a[o + (i - r - 1) * step]; n-- }
        b[o + i * step] = sum / n
      }
    }
  }
  pass(src, tmp, w, h, 1, w); pass(tmp, out, h, w, w, 1)
  return out
}
// Soft edges such as hair hold a mix of subject and background colour. This estimates both colours around every
// pixel ("blur fusion", Forte 2021), so the old background can be taken out of the mix. Colours change slowly,
// so a small copy is enough for any image size.
export function edgeColors(source, mask) {
  const k = Math.min(1, 512 / Math.max(source.width, source.height))
  const small = shrink(source, source.width, source.height, source.width * k, source.height * k), w = small.width, h = small.height, n = w * h
  const px = ctx2d(small, true).getImageData(0, 0, w, h).data
  const mc = canvas(w, h), mx = ctx2d(mc, true); mx.drawImage(mask, 0, 0, w, h)
  const md = mx.getImageData(0, 0, w, h).data
  const a = new Float32Array(n), b = new Float32Array(n)
  for (let i = 0; i < n; i++) { a[i] = md[i * 4] / 255; b[i] = 1 - a[i] }
  const fg = new ImageData(w, h), bg = new ImageData(w, h)
  const wide = 45, tight = 3, aw = blur(a, w, h, wide), bw = blur(b, w, h, wide), an = blur(a, w, h, tight), bn = blur(b, w, h, tight)
  const mul = (p, q) => p.map((v, i) => v * q[i])
  for (let c = 0; c < 3; c++) {
    const I = new Float32Array(n)
    for (let i = 0; i < n; i++) I[i] = px[i * 4 + c]
    const F = blur(mul(I, a), w, h, wide), B = blur(mul(I, b), w, h, wide)
    for (let i = 0; i < n; i++) {
      const f = aw[i] > 1e-4 ? F[i] / aw[i] : I[i], g = bw[i] > 1e-4 ? B[i] / bw[i] : I[i], rest = I[i] - a[i] * f - b[i] * g
      F[i] = Math.min(255, Math.max(0, f + a[i] * rest)); B[i] = Math.min(255, Math.max(0, g + b[i] * rest))
    }
    const F2 = blur(mul(F, a), w, h, tight), B2 = blur(mul(B, b), w, h, tight)
    for (let i = 0; i < n; i++) {
      const back = bn[i] > 1e-3 ? B2[i] / bn[i] : B[i], front = an[i] > 1e-3 ? F2[i] / an[i] : F[i]
      const near = Math.min(1, an[i] / 0.05) // away from the subject use the local colour, or restored areas get a foreign rim
      bg.data[i * 4 + c] = back
      fg.data[i * 4 + c] = back + near * (front - back)
    }
  }
  for (let i = 3; i < n * 4; i += 4) fg.data[i] = bg.data[i] = 255
  const put = (im) => { const c = canvas(w, h); ctx2d(c).putImageData(im, 0, 0); return c }
  return { fg: put(fg), bg: put(bg) }
}

// ---------- the cutout ----------
// clean 0–100: how faint a pixel must be to count as background
const curve = (clean) => {
  const lo = 0.04 + clean * 0.006, hi = 0.96
  return Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.min(1, Math.max(0, (i / 255 - lo) / (hi - lo)))))
}
// Fills one rectangle of `out`. drawM(ctx, top, left) must draw the mask for that rectangle.
const layers = [0, 1, 2].map(() => null)
function layer(i, w, h) {
  let c = layers[i]
  if (!c || c.width !== w || c.height !== h) { c = canvas(w, h); layers[i] = c }
  return ctx2d(c, true)
}
function paint(out, source, drawM, colors, lut, x0, y0, w, h) {
  const W = out.width, H = out.height, ox = out.getContext('2d')
  const im = source.getContext('2d').getImageData(x0, y0, w, h), d = im.data
  const read = (i, draw) => { const x = layer(i, w, h); x.setTransform(1, 0, 0, 1, -x0, -y0); draw(x); x.setTransform(1, 0, 0, 1, 0, 0); return x.getImageData(0, 0, w, h).data }
  const m = read(0, drawM)
  const f = read(1, (x) => x.drawImage(colors.fg, 0, 0, W, H)), b = read(2, (x) => x.drawImage(colors.bg, 0, 0, W, H))
  for (let i = 0; i < d.length; i += 4) {
    const v = m[i], a = lut[v]
    if (!a) { d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; continue }
    if (v < 252) {
      const k = v / 255
      for (let c = i; c < i + 3; c++) d[c] = f[c] + k * (d[c] - k * f[c] - (1 - k) * b[c])
    }
    if (a < 255) d[i + 3] = (d[i + 3] * a) / 255
  }
  ox.putImageData(im, x0, y0)
}

// On-screen version: keeps its mask, so a brush stroke only repaints the part it touched.
export function createPreview(source, result) {
  const W = source.width, H = source.height, mask = maskCanvas(result), colors = edgeColors(source, mask)
  const live = canvas(W, H), lx = ctx2d(live, true), out = canvas(W, H)
  ctx2d(out, true)
  const show = (clean, x0, y0, w, h) => paint(out, source, (x) => x.drawImage(live, 0, 0), colors, curve(clean), x0, y0, w, h)
  return {
    out, source, colors,
    render(strokes, clean) { drawMask(lx, mask, strokes, W, H); show(clean, 0, 0, W, H) },
    touch(mode, r, from, to, clean) {
      brush(lx, mode, r, from, to, W, H)
      const R = r * Math.max(W, H) + 2
      const x0 = Math.max(0, Math.floor(Math.min(from[0], to[0]) * W - R)), y0 = Math.max(0, Math.floor(Math.min(from[1], to[1]) * H - R))
      const x1 = Math.min(W, Math.ceil(Math.max(from[0], to[0]) * W + R)), y1 = Math.min(H, Math.ceil(Math.max(from[1], to[1]) * H + R))
      if (x1 > x0 && y1 > y0) show(clean, x0, y0, x1 - x0, y1 - y0)
    },
  }
}

// ---------- background, crop and saving ----------
// bg: { type: 'none' | 'color' | 'blur' | 'image', color, blur, image }
export function drawBackground(x, bg, colors, W, H) {
  if (bg.type === 'color') { x.fillStyle = bg.color; x.fillRect(0, 0, W, H) }
  else if (bg.type === 'image' && bg.image) {
    const iw = bg.image.width, ih = bg.image.height, k = Math.max(W / iw, H / ih)
    x.drawImage(bg.image, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k)
  } else if (bg.type === 'blur') {
    // colors.bg already has the subject taken out, so no ghost of it shows around the edge
    const c = colors.bg, w = c.width, h = c.height, im = c.getContext('2d').getImageData(0, 0, w, h), r = Math.max(1, Math.round((bg.blur / 100) * 30))
    for (let ch = 0; ch < 3; ch++) {
      let p = new Float32Array(w * h)
      for (let i = 0; i < p.length; i++) p[i] = im.data[i * 4 + ch]
      for (let t = 0; t < 3; t++) p = blur(p, w, h, r)
      for (let i = 0; i < p.length; i++) im.data[i * 4 + ch] = p[i]
    }
    const s = canvas(w, h); ctx2d(s).putImageData(im, 0, 0)
    x.drawImage(s, 0, 0, W, H)
  }
}
// Box around everything visible, with a small margin, as shares of the image. Null when nothing is left.
export function bounds(c) {
  const k = Math.min(1, 600 / Math.max(c.width, c.height)), s = canvas(c.width * k, c.height * k), x = ctx2d(s, true)
  x.drawImage(c, 0, 0, s.width, s.height)
  const d = x.getImageData(0, 0, s.width, s.height).data
  let l = s.width, t = s.height, r = -1, b = -1
  for (let y = 0; y < s.height; y++) for (let i = 0; i < s.width; i++) if (d[(y * s.width + i) * 4 + 3] > 24) { if (i < l) l = i; if (i > r) r = i; if (y < t) t = y; if (y > b) b = y }
  if (r < 0) return null
  const pad = Math.max(r - l, b - t) * 0.04 + 1
  l = Math.max(0, l - pad); t = Math.max(0, t - pad); r = Math.min(s.width, r + 1 + pad); b = Math.min(s.height, b + 1 + pad)
  return { x: l / s.width, y: t / s.height, w: (r - l) / s.width, h: (b - t) / s.height }
}

const pause = () => new Promise((r) => setTimeout(r))
export async function exportImage(file, result, strokes, { clean, bg, crop, format }) {
  const { canvas: source } = await openImage(file)
  const W = source.width, H = source.height, mask = maskCanvas(result), colors = edgeColors(source, mask), lut = curve(clean)
  const cut = canvas(W, H); ctx2d(cut, true)
  const strip = 768 // work in strips to keep memory low on big photos
  for (let y = 0; y < H; y += strip) {
    const h = Math.min(strip, H - y)
    paint(cut, source, (x) => drawMask(x, mask, strokes, W, H, y), colors, lut, 0, y, W, h)
    await pause()
  }
  source.width = 0 // frees the memory right away
  const box = (crop && bounds(cut)) || { x: 0, y: 0, w: 1, h: 1 }
  const left = Math.round(box.x * W), top = Math.round(box.y * H)
  const out = canvas(box.w * W, box.h * H), x = ctx2d(out)
  if (format === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, out.width, out.height) } // JPG cannot be see-through
  x.translate(-left, -top)
  drawBackground(x, bg, colors, W, H)
  x.drawImage(cut, 0, 0)
  cut.width = 0
  const blob = await new Promise((r) => out.toBlob(r, format, 0.95))
  if (!blob) throw new Error('too big')
  return blob // Safari may answer with PNG when asked for WebP, so go by blob.type
}
// The cutout on its own, for Photo Studio. Works in strips to keep memory low.
export function cutout(source, result, clean = 10) {
  const W = source.width, H = source.height, mask = maskCanvas(result), colors = edgeColors(source, mask), lut = curve(clean), out = canvas(W, H)
  ctx2d(out, true)
  for (let y = 0; y < H; y += 768) paint(out, source, (x) => drawMask(x, mask, [], W, H, y), colors, lut, 0, y, W, Math.min(768, H - y))
  return out
}
export function thumbnail(source, result) {
  const s = shrink(source, source.width, source.height, ...((k) => [source.width * k, source.height * k])(Math.min(1, 240 / Math.max(source.width, source.height))))
  const p = createPreview(s, result)
  p.render([], 10)
  return p.out.toDataURL('image/png')
}
