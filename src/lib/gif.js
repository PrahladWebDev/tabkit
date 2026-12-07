// Tiny animated-GIF encoder: fixed 3-3-2 palette with optional Floyd–Steinberg dithering.
function lzw(idx, minSize) {
  const clear = 1 << minSize, eoi = clear + 1, out = []
  let size = minSize + 1, next = eoi + 1, table = new Map(), cur = 0, bits = 0
  const emit = (c) => { cur |= c << bits; bits += size; while (bits >= 8) { out.push(cur & 255); cur >>>= 8; bits -= 8 } }
  emit(clear)
  let prefix = idx[0]
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = (prefix << 8) | k, hit = table.get(key)
    if (hit !== undefined) { prefix = hit; continue }
    emit(prefix)
    if (next === 4096) { emit(clear); next = eoi + 1; size = minSize + 1; table = new Map() }
    else { if (next >= 1 << size) size++; table.set(key, next++) }
    prefix = k
  }
  emit(prefix); emit(eoi)
  if (bits > 0) out.push(cur & 255)
  return out
}
function quantize(d, w, h, dither) {
  const idx = new Uint8Array(w * h)
  if (!dither) { for (let i = 0, p = 0; i < idx.length; i++, p += 4) idx[i] = ((d[p] >> 5) << 5) | ((d[p + 1] >> 5) << 2) | (d[p + 2] >> 6); return idx }
  const f = Float32Array.from(d), lv = [7, 7, 3]
  const add = (x, y, c, e) => { if (x >= 0 && x < w && y < h) f[(y * w + x) * 4 + c] += e }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4, q = [0, 0, 0]
    for (let c = 0; c < 3; c++) { const v = Math.max(0, Math.min(255, f[p + c])), n = Math.round((v / 255) * lv[c]), nv = (n / lv[c]) * 255, e = v - nv; q[c] = n; add(x + 1, y, c, (e * 7) / 16); add(x - 1, y + 1, c, (e * 3) / 16); add(x, y + 1, c, (e * 5) / 16); add(x + 1, y + 1, c, e / 16) }
    idx[y * w + x] = (q[0] << 5) | (q[1] << 2) | q[2]
  }
  return idx
}
export function encodeGif(frames, w, h, delayMs, { dither = true } = {}) {
  const b = []
  const u16 = (v) => b.push(v & 255, (v >> 8) & 255)
  'GIF89a'.split('').forEach((c) => b.push(c.charCodeAt(0)))
  u16(w); u16(h); b.push(0xf7, 0, 0)
  for (let i = 0; i < 256; i++) b.push(Math.round(((i >> 5) / 7) * 255), Math.round((((i >> 2) & 7) / 7) * 255), Math.round(((i & 3) / 3) * 255))
  b.push(0x21, 0xff, 11); 'NETSCAPE2.0'.split('').forEach((c) => b.push(c.charCodeAt(0))); b.push(3, 1, 0, 0, 0)
  const cs = Math.max(2, Math.round(delayMs / 10))
  for (const fr of frames) {
    b.push(0x21, 0xf9, 4, 0x04); u16(cs); b.push(0, 0)
    b.push(0x2c); u16(0); u16(0); u16(w); u16(h); b.push(0)
    b.push(8)
    const data = lzw(quantize(fr.data, w, h, dither), 8)
    for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); b.push(n); for (let j = 0; j < n; j++) b.push(data[i + j]) }
    b.push(0)
  }
  b.push(0x3b)
  return new Uint8Array(b)
}
