// Retouching on a picture. Every edit is a small recipe in 0–1 coordinates, so the same list can be replayed on the
// on-screen copy and on the full-size photo, and undo never has to store pixels.
import { cutout } from '../cutout.js'

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
export const ctx = (c, read) => { const x = c.getContext('2d', read ? { willReadFrequently: true } : undefined); x.imageSmoothingQuality = 'high'; return x }
export const copyOf = (c, w = c.width, h = c.height) => { const o = canvas(w, h); ctx(o).drawImage(c, 0, 0, o.width, o.height); return o }

const tips = {}
// Round brush tip; hard runs 0–100
export function tip(hard) {
  const k = Math.round(hard / 10)
  if (tips[k]) return tips[k]
  const c = canvas(128, 128), x = ctx(c), g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#000'); g.addColorStop(Math.min(0.96, k / 10), '#000'); g.addColorStop(1, 'rgba(0,0,0,0)')
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  return (tips[k] = c)
}
function dabs(op, i, W, H, each) {
  const b = op.pts[i], a = op.pts[i - 1] || b, R = Math.max(0.6, op.r * Math.max(W, H)), dx = (b[0] - a[0]) * W, dy = (b[1] - a[1]) * H
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(0.5, R * 0.25)))
  for (let j = i ? 1 : n; j <= n; j++) each(a[0] * W + (dx * j) / n, a[1] * H + (dy * j) / n, R)
}
// The picture a brush paints with: the original for Restore, a blurred copy for Blur, and so on.
function paintWith(op, work, original) {
  const W = work.width, H = work.height
  if (op.k === 'restore') return original
  if (op.k === 'clone') return copyOf(work)
  const amount = (op.amount ?? 50) / 100
  if (op.k === 'pixelate') {
    const cell = Math.max(2, (0.006 + amount * 0.04) * Math.max(W, H)), s = copyOf(work, Math.ceil(W / cell), Math.ceil(H / cell)), o = canvas(W, H), x = ctx(o)
    x.imageSmoothingEnabled = false; x.drawImage(s, 0, 0, s.width * cell, s.height * cell); return o
  }
  if (op.k === 'blur') {
    let c = work; const k = 0.004 + amount * 0.03, small = Math.max(8, 1 / k)
    while (Math.max(c.width, c.height) / 2 > small) c = copyOf(c, c.width / 2, c.height / 2)
    while (c.width < W / 2) c = copyOf(c, c.width * 2, c.height * 2) // doubling step by step hides the blocks
    return copyOf(c, W, H)
  }
  const o = copyOf(work), x = ctx(o) // lighten, darken, sponge
  x.globalCompositeOperation = op.k === 'lighten' ? 'soft-light' : op.k === 'darken' ? 'multiply' : 'saturation'
  x.fillStyle = op.k === 'lighten' ? `rgba(255,255,255,${0.3 + amount * 0.7})` : op.k === 'darken' ? `rgba(90,90,90,${0.2 + amount * 0.7})` : `rgba(128,128,128,${amount})`
  x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-in'; x.drawImage(work, 0, 0)
  return o
}
// Starts a brush stroke; call add(i) for every new point.
export function stroke(work, op, original) {
  const x = ctx(work), W = work.width, H = work.height, t = tip(op.hard ?? 60)
  if (op.k === 'erase') return { add: (i) => { x.globalCompositeOperation = 'destination-out'; dabs(op, i, W, H, (a, b, R) => x.drawImage(t, a - R, b - R, R * 2, R * 2)); x.globalCompositeOperation = 'source-over' } }
  if (op.k === 'heal') return { add: (i) => { x.globalAlpha = 0.35; x.fillStyle = '#ff3b6b'; dabs(op, i, W, H, (a, b, R) => { x.beginPath(); x.arc(a, b, R, 0, 7); x.fill() }); x.globalAlpha = 1 } }
  const from = paintWith(op, work, original), ox = (op.dx || 0) * W, oy = (op.dy || 0) * H
  const s = Math.ceil(Math.max(0.6, op.r * Math.max(W, H)) * 2) + 2, tmp = canvas(s, s), tx = ctx(tmp)
  return {
    add: (i) => dabs(op, i, W, H, (a, b, R) => {
      const l = Math.floor(a - R), u = Math.floor(b - R)
      tx.globalCompositeOperation = 'copy'; tx.drawImage(from, -(l + ox), -(u + oy))
      tx.globalCompositeOperation = 'destination-in'; tx.drawImage(t, a - R - l, b - R - u, R * 2, R * 2)
      x.drawImage(tmp, l, u)
    }),
  }
}

// ---------- healing ----------
function healArea(op, W, H, pad) {
  const R = op.r * Math.max(W, H), xs = op.pts.map((p) => p[0] * W), ys = op.pts.map((p) => p[1] * H)
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - R - pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) - R - pad))
  const x1 = Math.min(W, Math.ceil(Math.max(...xs) + R + pad)), y1 = Math.min(H, Math.ceil(Math.max(...ys) + R + pad)), w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0)
  const m = canvas(w, h), x = ctx(m, true); x.translate(-x0, -y0)
  op.pts.forEach((_, i) => dabs(op, i, W, H, (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() }))
  const d = x.getImageData(0, 0, w, h).data, mask = new Uint8Array(w * h)
  for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] > 100 ? 1 : 0
  const ring = []
  const near = Math.max(2, Math.round(R * 0.15))
  for (let y = 0; y < h; y++) for (let c = 0; c < w; c++) {
    if (mask[y * w + c]) continue
    if ((c + near < w && mask[y * w + c + near]) || (c >= near && mask[y * w + c - near]) || (y + near < h && mask[(y + near) * w + c]) || (y >= near && mask[(y - near) * w + c])) ring.push(c, y)
  }
  return { x0, y0, w, h, mask, ring, R }
}
// Finds a clean patch nearby whose edge matches the edge of the painted area best.
export function findPatch(work, op) {
  const W = work.width, H = work.height, k = Math.min(1, 700 / Math.max(W, H)), s = copyOf(work, W * k, H * k), w = s.width, h = s.height
  const a = healArea(op, w, h, 4), px = ctx(s, true).getImageData(0, 0, w, h).data
  if (!a.ring.length) return { dx: 0, dy: 0 }
  const step = Math.max(2, Math.ceil(a.ring.length / 2 / 160) * 2)
  let best = null
  for (let ringNo = 1; ringNo <= 7; ringNo++) for (let j = 0; j < 20; j++) {
    const ang = (j / 20) * Math.PI * 2 + ringNo * 0.3, dist = 0.45 + ringNo * 0.28
    const dx = Math.round(Math.cos(ang) * dist * a.w + Math.cos(ang) * a.R), dy = Math.round(Math.sin(ang) * dist * a.h + Math.sin(ang) * a.R)
    if (a.x0 + dx < 0 || a.y0 + dy < 0 || a.x0 + a.w + dx > w || a.y0 + a.h + dy > h) continue
    // The patch must not take pixels from the area being repaired.
    let clash = 0
    for (let q = 0; q < a.mask.length; q += 7) if (a.mask[q]) { const cx = (q % a.w) + dx, cy = Math.floor(q / a.w) + dy; if (cx >= 0 && cy >= 0 && cx < a.w && cy < a.h && a.mask[cy * a.w + cx]) { clash = 1; break } }
    if (clash) continue
    const diff = [0, 0, 0]; let sq = 0, n = 0
    for (let q = 0; q < a.ring.length; q += step) {
      const i = ((a.ring[q + 1] + a.y0) * w + a.ring[q] + a.x0) * 4, m = i + (dy * w + dx) * 4
      if (px[m + 3] < 250) { sq += 90000; n++; continue }
      for (let c = 0; c < 3; c++) { const d = px[i + c] - px[m + c]; diff[c] += d; sq += d * d }
      n++
    }
    const mean = diff.reduce((t, d) => t + (d / n) ** 2, 0), score = sq / n - mean * 0.7 + dist * 3
    if (!best || score < best.score) best = { score, dx: dx / w, dy: dy / h }
  }
  return best ? { dx: best.dx, dy: best.dy } : { dx: 0, dy: 0 }
}
function heal(work, op) {
  const W = work.width, H = work.height, a = healArea(op, W, H, 4 + Math.round(op.r * Math.max(W, H) * 0.2)), x = ctx(work, true)
  if (!a.ring.length) return
  const sx = Math.round(op.dx * W), sy = Math.round(op.dy * H), still = !sx && !sy
  const im = x.getImageData(a.x0, a.y0, a.w, a.h), d = im.data, src = still ? null : x.getImageData(a.x0 + sx, a.y0 + sy, a.w, a.h).data
  // How far the patch is off at the edge, spread smoothly over the inside.
  const pts = [], step = Math.max(1, Math.floor(a.ring.length / 2 / 72)) * 2
  for (let q = 0; q < a.ring.length; q += step) { const i = (a.ring[q + 1] * a.w + a.ring[q]) * 4; pts.push([a.ring[q], a.ring[q + 1], ...[0, 1, 2].map((c) => d[i + c] - (src ? src[i + c] : 0))]) }
  const cell = Math.max(1, Math.round(Math.max(a.w, a.h) / 90)), gw = Math.ceil(a.w / cell) + 1, gh = Math.ceil(a.h / cell) + 1, grid = new Float32Array(gw * gh * 3)
  for (let y = 0; y < gh; y++) for (let c = 0; c < gw; c++) {
    let t = 0, r = 0, g = 0, b = 0
    for (const p of pts) { const e = 1 / ((p[0] - c * cell) ** 2 + (p[1] - y * cell) ** 2 + 1) ** 1.5; t += e; r += p[2] * e; g += p[3] * e; b += p[4] * e }
    grid.set([r / t, g / t, b / t], (y * gw + c) * 3)
  }
  for (let y = 0; y < a.h; y++) for (let c = 0; c < a.w; c++) {
    const q = y * a.w + c
    if (!a.mask[q]) continue
    const fx = c / cell, fy = y / cell, gx = Math.floor(fx), gy = Math.floor(fy), u = fx - gx, v = fy - gy, o = (gy * gw + gx) * 3
    for (let n = 0; n < 3; n++) {
      const e = (grid[o + n] * (1 - u) + grid[o + 3 + n] * u) * (1 - v) + (grid[o + gw * 3 + n] * (1 - u) + grid[o + gw * 3 + 3 + n] * u) * v
      d[q * 4 + n] = (src ? src[q * 4 + n] : 0) + e
    }
    d[q * 4 + 3] = 255
  }
  x.putImageData(im, a.x0, a.y0)
}

// ---------- selections ----------
function wand(work, op) {
  const W = work.width, H = work.height, x = ctx(work, true), im = x.getImageData(0, 0, W, H), d = im.data
  const sx = Math.min(W - 1, Math.floor(op.x * W)), sy = Math.min(H - 1, Math.floor(op.y * H)), s = (sy * W + sx) * 4, c = [d[s], d[s + 1], d[s + 2]], max = (op.tol / 100) ** 1.3 * 441
  if (!d[s + 3] && op.k === 'wand') return
  const clear = d[s + 3] < 128 // started on a see-through spot: match see-through pixels only
  const far = (i) => ((d[i + 3] < 128) !== clear ? 1e9 : clear ? 0 : Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]))
  const hit = new Uint8Array(W * H)
  if (op.near) {
    const stack = [sy * W + sx]; hit[stack[0]] = 1
    while (stack.length) {
      const q = stack.pop(), qx = q % W
      for (const n of [qx > 0 ? q - 1 : -1, qx < W - 1 ? q + 1 : -1, q - W, q + W]) if (n >= 0 && n < hit.length && !hit[n] && far(n * 4) <= max) { hit[n] = 1; stack.push(n) }
    }
  } else for (let i = 0; i < hit.length; i++) hit[i] = far(i * 4) <= max ? 1 : 0
  const col = op.color && [1, 3, 5].map((i) => parseInt(op.color.slice(i, i + 2), 16))
  for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) {
    const i = y * W + q
    // Average over the neighbours, so the edge is soft instead of jagged.
    const n = hit[i] * 4 + (q ? hit[i - 1] : hit[i]) + (q < W - 1 ? hit[i + 1] : hit[i]) + (y ? hit[i - W] : hit[i]) + (y < H - 1 ? hit[i + W] : hit[i])
    if (!n) continue
    const k = Math.min(1, n / 6)
    if (col) { for (let m = 0; m < 3; m++) d[i * 4 + m] += (col[m] - d[i * 4 + m]) * k; d[i * 4 + 3] = Math.max(d[i * 4 + 3], k * 255) } else d[i * 4 + 3] *= 1 - k
  }
  x.putImageData(im, 0, 0)
}
function area(work, op) {
  const W = work.width, H = work.height, m = canvas(W, H), x = ctx(m)
  x.beginPath()
  if (op.k === 'lasso') op.pts.forEach(([a, b], i) => (i ? x.lineTo(a * W, b * H) : x.moveTo(a * W, b * H)))
  x.closePath(); x.fill()
  const w = ctx(work); w.globalCompositeOperation = op.keep ? 'destination-in' : 'destination-out'; w.drawImage(m, 0, 0); w.globalCompositeOperation = 'source-over'
}

export function applyOp(work, op, original) {
  if (op.k === 'mask') { const o = cutout(work, op), x = ctx(work); x.globalCompositeOperation = 'copy'; x.drawImage(o, 0, 0); x.globalCompositeOperation = 'source-over' }
  else if (op.k === 'heal') heal(work, op)
  else if (op.k === 'wand' || op.k === 'fill') wand(work, op)
  else if (op.k === 'lasso') area(work, op)
  else { const s = stroke(work, op, original); for (let i = 0; i < op.pts.length; i++) s.add(i) }
}
