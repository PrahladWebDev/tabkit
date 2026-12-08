// Batch 4: extra image effects. Merged into MODES by imagefx.js.
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
const MAXPX = 4200
function fit(bmp) { const k = Math.min(1, MAXPX / Math.max(bmp.width, bmp.height)); const c = cv(bmp.width * k, bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c }
const R = (key, label, def, min, max, step = 1, suffix = '') => ({ key, label, def, type: 'range', min, max, step, suffix })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const C = (key, label, def) => ({ key, label, type: 'color', def })
const B = (key, label, def = false) => ({ key, label, type: 'toggle', def })
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v)
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
const pixels = (bmp) => { const c = fit(bmp), x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height); return { c, x, im, d: im.data, w: c.width, h: c.height } }
const scaleOf = (w, h) => Math.max(1, Math.max(w, h) / 1000)

// separable box blur, returns a new array
function box(src, w, h, r) {
  const a = new Uint8ClampedArray(src.length), b = new Uint8ClampedArray(src.length)
  for (let y = 0; y < h; y++) for (let ch = 0; ch < 4; ch++) {
    const base = y * w * 4 + ch; let sum = 0, cnt = 0
    for (let i = 0; i <= r && i < w; i++) { sum += src[base + i * 4]; cnt++ }
    for (let x = 0; x < w; x++) { a[base + x * 4] = sum / cnt; const add = x + r + 1, sub = x - r; if (add < w) { sum += src[base + add * 4]; cnt++ } if (sub >= 0) { sum -= src[base + sub * 4]; cnt-- } }
  }
  const st = w * 4
  for (let x = 0; x < w; x++) for (let ch = 0; ch < 4; ch++) {
    const base = x * 4 + ch; let sum = 0, cnt = 0
    for (let i = 0; i <= r && i < h; i++) { sum += a[base + i * st]; cnt++ }
    for (let y = 0; y < h; y++) { b[base + y * st] = sum / cnt; const add = y + r + 1, sub = y - r; if (add < h) { sum += a[base + add * st]; cnt++ } if (sub >= 0) { sum -= a[base + sub * st]; cnt-- } }
  }
  return b
}
function mulberry(seed) { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296 } }
const grayArr = (d, n) => { const g = new Float32Array(n); for (let i = 0, p = 0; p < n; i += 4, p++) g[p] = lum(d[i], d[i + 1], d[i + 2]); return g }

export const modes4 = {
  sharpen: {
    controls: [R('amount', 'Amount', 100, 10, 300, 5, '%'), R('radius', 'Radius', 2, 1, 6, 1, 'px')],
    render: (bmp, o) => {
      const { c, x, im, d, w, h } = pixels(bmp), bl = box(d, w, h, Math.max(1, Math.round(+o.radius * scaleOf(w, h)))), k = +o.amount / 100
      for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = clamp(d[i + j] + k * (d[i + j] - bl[i + j]))
      x.putImageData(im, 0, 0); return c
    },
  },
  duotone: {
    controls: [C('dark', 'Shadows', '#2b1055'), C('light', 'Highlights', '#ffd8a8'), R('contrast', 'Contrast', 0, -50, 50)],
    render: (bmp, o) => {
      const { c, x, im, d } = pixels(bmp), a = hex(o.dark), b = hex(o.light), ct = (+o.contrast + 100) / 100
      for (let i = 0; i < d.length; i += 4) { const t = clamp((lum(d[i], d[i + 1], d[i + 2]) - 128) * ct + 128) / 255; for (let j = 0; j < 3; j++) d[i + j] = a[j] + (b[j] - a[j]) * t }
      x.putImageData(im, 0, 0); return c
    },
  },
  posterize: {
    controls: [R('levels', 'Levels per color', 4, 2, 16)],
    render: (bmp, o) => {
      const { c, x, im, d } = pixels(bmp), n = Math.round(+o.levels) - 1
      for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = Math.round((d[i + j] / 255) * n) * (255 / n)
      x.putImageData(im, 0, 0); return c
    },
  },
  threshold: {
    controls: [R('level', 'Threshold', 128, 1, 254), C('dark', 'Dark color', '#000000'), C('light', 'Light color', '#ffffff')],
    render: (bmp, o) => {
      const { c, x, im, d } = pixels(bmp), a = hex(o.dark), b = hex(o.light)
      for (let i = 0; i < d.length; i += 4) { const v = lum(d[i], d[i + 1], d[i + 2]) >= +o.level ? b : a; d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2] }
      x.putImageData(im, 0, 0); return c
    },
  },
  vignette: {
    controls: [R('strength', 'Strength', 65, 0, 100, 1, '%'), R('size', 'Clear center', 45, 0, 90, 1, '%'), C('color', 'Color', '#000000')],
    render: (bmp, o) => {
      const c = cv(bmp.width, bmp.height), x = c.getContext('2d'); x.drawImage(bmp, 0, 0)
      const r = Math.hypot(c.width, c.height) / 2, [cr, cg, cb] = hex(o.color), g = x.createRadialGradient(c.width / 2, c.height / 2, (r * +o.size) / 100, c.width / 2, c.height / 2, r)
      g.addColorStop(0, `rgba(${cr},${cg},${cb},0)`); g.addColorStop(1, `rgba(${cr},${cg},${cb},${+o.strength / 100})`)
      x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); return c
    },
  },
  grain: {
    controls: [R('amount', 'Grain amount', 30, 1, 100, 1, '%'), B('mono', 'Black and white grain', true)],
    render: (bmp, o) => {
      const { c, x, im, d } = pixels(bmp), rnd = mulberry(7), k = +o.amount * 1.3
      for (let i = 0; i < d.length; i += 4) {
        const n = (rnd() - 0.5) * k
        if (o.mono) { d[i] = clamp(d[i] + n); d[i + 1] = clamp(d[i + 1] + n); d[i + 2] = clamp(d[i + 2] + n) }
        else { d[i] = clamp(d[i] + (rnd() - 0.5) * k); d[i + 1] = clamp(d[i + 1] + (rnd() - 0.5) * k); d[i + 2] = clamp(d[i + 2] + (rnd() - 0.5) * k) }
      }
      x.putImageData(im, 0, 0); return c
    },
  },
  pixelart: {
    controls: [R('size', 'Pixel size', 10, 2, 60, 1, 'px'), R('levels', 'Colors per channel', 6, 2, 16)],
    render: (bmp, o) => {
      const w = bmp.width, h = bmp.height, k = Math.max(2, +o.size * scaleOf(w, h)), sw = Math.max(1, Math.round(w / k)), sh = Math.max(1, Math.round(h / k))
      const sm = cv(sw, sh), sx = sm.getContext('2d'); sx.imageSmoothingEnabled = true; sx.drawImage(bmp, 0, 0, sw, sh)
      const im = sx.getImageData(0, 0, sw, sh), d = im.data, n = Math.round(+o.levels) - 1
      for (let i = 0; i < d.length; i += 4) { for (let j = 0; j < 3; j++) d[i + j] = Math.round((d[i + j] / 255) * n) * (255 / n); d[i + 3] = d[i + 3] > 127 ? 255 : 0 }
      sx.putImageData(im, 0, 0)
      const c = cv(sw * k, sh * k), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(sm, 0, 0, c.width, c.height); return c
    },
  },
  edges: {
    controls: [S('style', 'Style', [['dark', 'Dark lines on white'], ['light', 'Light lines on black']]), R('strength', 'Strength', 100, 30, 400, 5, '%')],
    render: (bmp, o) => {
      const { c, x, im, d, w, h } = pixels(bmp), g = grayArr(d, w * h), k = +o.strength / 100, out = new Uint8ClampedArray(d.length)
      for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
        let m = 0
        if (y > 0 && xx > 0 && y < h - 1 && xx < w - 1) {
          const p = y * w + xx, a = g[p - w - 1], b = g[p - w], cc = g[p - w + 1], dd = g[p - 1], ee = g[p + 1], ff = g[p + w - 1], gg = g[p + w], hh = g[p + w + 1]
          m = Math.hypot(cc + 2 * ee + hh - a - 2 * dd - ff, ff + 2 * gg + hh - a - 2 * b - cc) * k
        }
        const v = clamp(o.style === 'dark' ? 255 - m : m), i = (y * w + xx) * 4
        out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 255
      }
      d.set(out); x.putImageData(im, 0, 0); return c
    },
  },
  emboss: {
    controls: [R('strength', 'Strength', 100, 20, 300, 5, '%'), S('angle', 'Light from', [['tl', 'Top left'], ['tr', 'Top right'], ['bl', 'Bottom left'], ['br', 'Bottom right']])],
    render: (bmp, o) => {
      const { c, x, im, d, w, h } = pixels(bmp), g = grayArr(d, w * h), k = +o.strength / 100, ox = o.angle.endsWith('r') ? 1 : -1, oy = o.angle.startsWith('b') ? 1 : -1
      for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
        const i = (y * w + xx) * 4
        let v = 128
        if (y > 0 && xx > 0 && y < h - 1 && xx < w - 1) v = 128 + k * (g[(y - oy) * w + xx - ox] - g[(y + oy) * w + xx + ox])
        d[i] = d[i + 1] = d[i + 2] = clamp(v)
      }
      x.putImageData(im, 0, 0); return c
    },
  },
  halftone: {
    controls: [R('dot', 'Dot spacing', 10, 4, 40, 1, 'px'), S('mode', 'Style', [['bw', 'Black dots on white'], ['color', 'Colored dots on white'], ['dark', 'Colored dots on black']])],
    render: (bmp, o) => {
      const w0 = bmp.width, h0 = bmp.height, f = Math.min(1, MAXPX / Math.max(w0, h0)), w = Math.round(w0 * f), h = Math.round(h0 * f), k = Math.max(3, +o.dot * scaleOf(w, h))
      const cols = Math.ceil(w / k), rows = Math.ceil(h / k), sm = cv(cols, rows), sx = sm.getContext('2d'); sx.imageSmoothingEnabled = true; sx.drawImage(bmp, 0, 0, cols, rows)
      const d = sx.getImageData(0, 0, cols, rows).data, c = cv(w, h), x = c.getContext('2d'), dark = o.mode === 'dark'
      x.fillStyle = dark ? '#000' : '#fff'; x.fillRect(0, 0, w, h)
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
        const i = (r * cols + q) * 4, l = lum(d[i], d[i + 1], d[i + 2]) / 255, rad = (k * 0.55) * Math.sqrt(dark ? l : 1 - l)
        if (rad < 0.4) continue
        x.fillStyle = o.mode === 'bw' ? '#000' : `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`
        x.beginPath(); x.arc((q + 0.5) * k, (r + 0.5) * k, rad, 0, Math.PI * 2); x.fill()
      }
      return c
    },
  },
  glitch: {
    controls: [R('shift', 'Color shift', 12, 0, 60, 1, 'px'), S('dir', 'Direction', [['h', 'Horizontal'], ['d', 'Diagonal'], ['v', 'Vertical']]), B('scan', 'Add scanlines', false)],
    render: (bmp, o) => {
      const { c, x, im, d, w, h } = pixels(bmp), s = Math.round(+o.shift * scaleOf(w, h)), src = new Uint8ClampedArray(d), dx = o.dir === 'v' ? 0 : s, dy = o.dir === 'h' ? 0 : s
      const at = (px, py) => (Math.min(h - 1, Math.max(0, py)) * w + Math.min(w - 1, Math.max(0, px))) * 4
      for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
        const i = (y * w + xx) * 4
        d[i] = src[at(xx - dx, y - dy)]; d[i + 2] = src[at(xx + dx, y + dy) + 2]
        if (o.scan && y % 3 === 0) { d[i] *= 0.7; d[i + 1] *= 0.7; d[i + 2] *= 0.7 }
      }
      x.putImageData(im, 0, 0); return c
    },
  },
  canvas: {
    controls: [S('ratio', 'Canvas shape', [['1:1', '1:1 square'], ['4:5', '4:5 portrait'], ['9:16', '9:16 story'], ['16:9', '16:9 wide'], ['4:3', '4:3'], ['3:4', '3:4'], ['3:2', '3:2'], ['2:3', '2:3'], ['1.91:1', '1.91:1 link preview']]), S('bg', 'Fill the empty space with', [['color', 'A solid color'], ['blur', 'A blurred copy of the photo']]), C('color', 'Color', '#ffffff'), R('blur', 'Blur strength', 50, 10, 100, 1, '%'), R('margin', 'Margin around the photo', 0, 0, 25, 1, '%')],
    show: (o) => (o.bg === 'color' ? ['ratio', 'bg', 'color', 'margin'] : ['ratio', 'bg', 'blur', 'margin']),
    render: (bmp, o) => {
      const [a, b] = o.ratio.split(':').map(Number), r = a / b, m = +o.margin / 100, w = bmp.width, h = bmp.height
      let cw = w * (1 + 2 * m), ch = h * (1 + 2 * m)
      if (cw / ch > r) ch = cw / r; else cw = ch * r
      const k = Math.min(1, MAXPX / Math.max(cw, ch)); cw *= k; ch *= k
      const c = cv(cw, ch), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'
      if (o.bg === 'blur') {
        const f = 6 + (+o.blur / 100) * 54, sm = cv(c.width / f, c.height / f), s = Math.max(sm.width / w, sm.height / h)
        sm.getContext('2d').drawImage(bmp, (sm.width - w * s) / 2, (sm.height - h * s) / 2, w * s, h * s)
        x.drawImage(sm, 0, 0, c.width, c.height)
      } else { x.fillStyle = o.color; x.fillRect(0, 0, c.width, c.height) }
      const s = Math.min(c.width / (1 + 2 * m) / w, c.height / (1 + 2 * m) / h) , dw = w * s, dh = h * s
      x.drawImage(bmp, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh); return c
    },
  },
}
