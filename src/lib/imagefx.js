// Canvas image effects. Each mode: controls (UI), render(bitmap, opts) -> canvas.
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
const MAXPX = 4200 // cap for per-pixel effects so phones do not stall
function fit(bmp) { const k = Math.min(1, MAXPX / Math.max(bmp.width, bmp.height)); const c = cv(bmp.width * k, bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c }
const R = (key, label, def, min, max, step = 1, suffix = '') => ({ key, label, def, type: 'range', min, max, step, suffix })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const C = (key, label, def) => ({ key, label, type: 'color', def })
const B = (key, label, def = false) => ({ key, label, type: 'toggle', def })
const X = (key, label, def) => ({ key, label, type: 'text', def })

function boxBlur(d, w, h, r) {
  if (r < 1) return
  const tmp = new Uint8ClampedArray(d.length)
  for (let pass = 0; pass < 2; pass++) {
    const [src, dst, len, lines, stepIn, stepOut] = pass === 0 ? [d, tmp, w, h, 4, w * 4] : [tmp, d, h, w, w * 4, 4]
    for (let l = 0; l < lines; l++) {
      const base = pass === 0 ? l * w * 4 : l * 4
      for (let ch = 0; ch < 4; ch++) {
        let sum = 0, cnt = 0
        for (let i = 0; i <= r && i < len; i++) { sum += src[base + i * stepIn + ch]; cnt++ }
        for (let i = 0; i < len; i++) {
          dst[base + i * stepIn + ch] = sum / cnt
          const add = i + r + 1, sub = i - r
          if (add < len) { sum += src[base + add * stepIn + ch]; cnt++ }
          if (sub >= 0) { sum -= src[base + sub * stepIn + ch]; cnt-- }
        }
      }
    }
  }
}
function filters(bmp, o) {
  const c = fit(bmp), ctx = c.getContext('2d'), im = ctx.getImageData(0, 0, c.width, c.height), d = im.data
  const br = +o.brightness / 100, ct = (+o.contrast + 100) / 100, sat = (+o.saturate + 100) / 100, gray = +o.grayscale / 100, sep = +o.sepia / 100, inv = +o.invert / 100
  const hue = (+o.hue * Math.PI) / 180, ch = Math.cos(hue), sh = Math.sin(hue)
  const hm = [0.213 + ch * 0.787 - sh * 0.213, 0.715 - ch * 0.715 - sh * 0.715, 0.072 - ch * 0.072 + sh * 0.928, 0.213 - ch * 0.213 + sh * 0.143, 0.715 + ch * 0.285 + sh * 0.140, 0.072 - ch * 0.072 - sh * 0.283, 0.213 - ch * 0.213 - sh * 0.787, 0.715 - ch * 0.715 + sh * 0.715, 0.072 + ch * 0.928 + sh * 0.072]
  if (+o.blur > 0) boxBlur(d, c.width, c.height, Math.round(+o.blur))
  const needHue = +o.hue !== 0
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i], g = d[i + 1], b = d[i + 2]
    if (needHue) { const nr = hm[0] * r + hm[1] * g + hm[2] * b, ng = hm[3] * r + hm[4] * g + hm[5] * b, nb = hm[6] * r + hm[7] * g + hm[8] * b; r = nr; g = ng; b = nb }
    r += br * 255; g += br * 255; b += br * 255
    r = (r - 128) * ct + 128; g = (g - 128) * ct + 128; b = (b - 128) * ct + 128
    const l = 0.299 * r + 0.587 * g + 0.114 * b
    r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat
    if (gray) { const l2 = 0.299 * r + 0.587 * g + 0.114 * b; r += (l2 - r) * gray; g += (l2 - g) * gray; b += (l2 - b) * gray }
    if (sep) { const nr = 0.393 * r + 0.769 * g + 0.189 * b, ng = 0.349 * r + 0.686 * g + 0.168 * b, nb = 0.272 * r + 0.534 * g + 0.131 * b; r += (nr - r) * sep; g += (ng - g) * sep; b += (nb - b) * sep }
    if (inv) { r += (255 - 2 * r) * inv; g += (255 - 2 * g) * inv; b += (255 - 2 * b) * inv }
    d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b
  }
  ctx.putImageData(im, 0, 0); return c
}
const FD = { brightness: 0, contrast: 0, saturate: 0, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0 }
const fctl = (keys) => ({ brightness: R('brightness', 'Brightness', 0, -100, 100, 1, ''), contrast: R('contrast', 'Contrast', 0, -100, 100), saturate: R('saturate', 'Saturation', 0, -100, 100), hue: R('hue', 'Hue rotate', 0, -180, 180, 1, '°'), blur: R('blur', 'Blur', 0, 0, 40, 1, 'px'), grayscale: R('grayscale', 'Grayscale', 0, 0, 100, 1, '%'), sepia: R('sepia', 'Sepia', 0, 0, 100, 1, '%'), invert: R('invert', 'Invert', 0, 0, 100, 1, '%') })
const pick = (keys, over = {}) => keys.map((k) => { const x = fctl()[k]; return over[k] !== undefined ? { ...x, def: over[k] } : x })

const CB = { // colour-vision deficiency matrices (Machado et al., severity 1.0)
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
}
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const unlin = (v) => { v = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; return Math.max(0, Math.min(255, v * 255)) }

export const MODES = {
  rotate: {
    controls: [S('angle', 'Rotate', [['0', 'None'], ['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise']]), R('fine', 'Straighten', 0, -45, 45, 0.5, '°'), B('fh', 'Flip horizontally'), B('fv', 'Flip vertically'), C('bg', 'Fill corners with', '#ffffff'), B('transparent', 'Keep corners transparent (PNG)', true)],
    render: (bmp, o) => {
      const a = ((+o.angle + +o.fine) * Math.PI) / 180, w = bmp.width, h = bmp.height
      const cw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), ch = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))
      const c = cv(cw, ch), x = c.getContext('2d')
      if (!o.transparent) { x.fillStyle = o.bg; x.fillRect(0, 0, c.width, c.height) }
      x.translate(c.width / 2, c.height / 2); x.rotate(a); x.scale(o.fh ? -1 : 1, o.fv ? -1 : 1); x.drawImage(bmp, -w / 2, -h / 2)
      return c
    },
  },
  crop: {
    controls: [S('ratio', 'Aspect ratio', [['free', 'Free'], ['1:1', '1:1 square'], ['4:3', '4:3'], ['3:2', '3:2'], ['16:9', '16:9'], ['9:16', '9:16 story'], ['4:5', '4:5 portrait'], ['3:4', '3:4'], ['2:3', '2:3'], ['21:9', '21:9 ultrawide']], '1:1'), R('zoom', 'Zoom (ratio crops)', 100, 100, 400, 1, '%'), R('x', 'Horizontal position', 50, 0, 100, 1, '%'), R('y', 'Vertical position', 50, 0, 100, 1, '%'), R('fw', 'Width (free crop)', 100, 5, 100, 1, '%'), R('fh', 'Height (free crop)', 100, 5, 100, 1, '%')],
    show: (o) => (o.ratio === 'free' ? ['ratio', 'x', 'y', 'fw', 'fh'] : ['ratio', 'zoom', 'x', 'y']),
    render: (bmp, o) => {
      let cw, ch
      if (o.ratio === 'free') { cw = (bmp.width * o.fw) / 100; ch = (bmp.height * o.fh) / 100 }
      else { const [a, b] = o.ratio.split(':').map(Number), r = a / b; if (bmp.width / bmp.height > r) { ch = bmp.height; cw = ch * r } else { cw = bmp.width; ch = cw / r } cw /= o.zoom / 100; ch /= o.zoom / 100 }
      const sx = (bmp.width - cw) * (o.x / 100), sy = (bmp.height - ch) * (o.y / 100)
      const c = cv(cw, ch); c.getContext('2d').drawImage(bmp, sx, sy, cw, ch, 0, 0, c.width, c.height); return c
    },
  },
  filters: { controls: pick(Object.keys(FD)), defaults: FD, render: filters },
  grayscale: { controls: pick(['grayscale', 'contrast', 'brightness'], { grayscale: 100 }), render: filters },
  blur: { controls: pick(['blur'], { blur: 8 }), render: filters },
  invert: { controls: pick(['invert'], { invert: 100 }), render: filters },
  sepia: { controls: pick(['sepia', 'contrast', 'brightness'], { sepia: 100 }), render: filters },
  adjust: { controls: pick(['brightness', 'contrast', 'saturate']), render: filters },
  pixelate: {
    controls: [R('size', 'Block size', 12, 2, 80, 1, 'px')],
    render: (bmp, o) => { const w = bmp.width, h = bmp.height, k = Math.max(2, +o.size * Math.max(1, Math.max(w, h) / 1000)); const sm = cv(w / k, h / k); sm.getContext('2d').drawImage(bmp, 0, 0, sm.width, sm.height); const c = cv(w, h), x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(sm, 0, 0, w, h); return c },
  },
  rounded: {
    controls: [R('r', 'Corner radius', 15, 0, 50, 1, '%'), B('circle', 'Make a circle / ellipse')],
    render: (bmp, o) => { const c = cv(bmp.width, bmp.height), x = c.getContext('2d'), m = Math.min(c.width, c.height); x.beginPath(); if (o.circle) x.ellipse(c.width / 2, c.height / 2, c.width / 2, c.height / 2, 0, 0, 7); else x.roundRect(0, 0, c.width, c.height, (m * o.r) / 100); x.clip(); x.drawImage(bmp, 0, 0); return c },
    forcePng: true,
  },
  border: {
    controls: [R('b', 'Border width', 20, 0, 200, 1, 'px'), C('bc', 'Border color', '#111111'), R('p', 'Padding inside', 0, 0, 300, 1, 'px'), C('pc', 'Padding color', '#ffffff'), R('rad', 'Rounded corners', 0, 0, 200, 1, 'px')],
    render: (bmp, o) => { const b = +o.b, p = +o.p, c = cv(bmp.width + 2 * (b + p), bmp.height + 2 * (b + p)), x = c.getContext('2d'); x.fillStyle = o.bc; x.beginPath(); x.roundRect(0, 0, c.width, c.height, +o.rad); x.fill(); x.fillStyle = o.pc; x.beginPath(); x.roundRect(b, b, c.width - 2 * b, c.height - 2 * b, Math.max(0, +o.rad - b)); x.fill(); x.drawImage(bmp, b + p, b + p); return c },
  },
  watermark: {
    controls: [X('text', 'Watermark text', '© Your name'), R('size', 'Text size', 5, 1, 30, 0.5, '%'), R('opacity', 'Opacity', 45, 5, 100, 1, '%'), C('color', 'Color', '#ffffff'), S('pos', 'Position', [['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left'], ['c', 'Center'], ['tile', 'Tiled across the image']]), R('rot', 'Tilt (tiled/center)', -30, -90, 90, 1, '°')],
    render: (bmp, o) => {
      const c = cv(bmp.width, bmp.height), x = c.getContext('2d'); x.drawImage(bmp, 0, 0)
      const fs = (Math.min(c.width, c.height) * o.size) / 100; x.font = `700 ${fs}px "Instrument Sans Variable", system-ui, sans-serif`; x.globalAlpha = o.opacity / 100; x.fillStyle = o.color; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = fs / 8; x.textBaseline = 'middle'
      const t = o.text || ' ', tw = x.measureText(t).width, m = fs * 0.8
      if (o.pos === 'tile') { x.save(); x.translate(c.width / 2, c.height / 2); x.rotate((o.rot * Math.PI) / 180); const gx = tw + fs * 2, gy = fs * 3, n = Math.ceil(Math.hypot(c.width, c.height) / Math.min(gx, gy)); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) x.fillText(t, i * gx + (j % 2 ? gx / 2 : 0) - tw / 2, j * gy); x.restore() }
      else if (o.pos === 'c') { x.save(); x.translate(c.width / 2, c.height / 2); x.rotate((o.rot * Math.PI) / 180); x.fillText(t, -tw / 2, 0); x.restore() }
      else { const px = o.pos.endsWith('r') ? c.width - tw - m : m, py = o.pos.startsWith('b') ? c.height - m : m; x.fillText(t, px, py) }
      return c
    },
  },
  meme: {
    controls: [X('top', 'Top text', 'WHEN THE BUILD PASSES'), X('bottom', 'Bottom text', 'ON THE FIRST TRY'), R('size', 'Text size', 10, 3, 25, 0.5, '%'), C('color', 'Text color', '#ffffff')],
    render: (bmp, o) => {
      const c = cv(bmp.width, bmp.height), x = c.getContext('2d'); x.drawImage(bmp, 0, 0)
      const fs = (c.height * o.size) / 100; x.font = `900 ${fs}px Impact, "Arial Black", "Helvetica Neue", sans-serif`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = fs / 7; x.strokeStyle = '#000'; x.fillStyle = o.color
      const wrap = (t) => { const out = []; let cur = ''; t.toUpperCase().split(/\s+/).filter(Boolean).forEach((w) => { if (x.measureText(cur + ' ' + w).width > c.width * 0.94 && cur) { out.push(cur); cur = w } else cur = (cur + ' ' + w).trim() }); if (cur) out.push(cur); return out }
      const draw = (ls, top) => ls.forEach((l, i) => { const y = top ? fs * 1.05 + i * fs * 1.05 : c.height - fs * 0.35 - (ls.length - 1 - i) * fs * 1.05; x.strokeText(l, c.width / 2, y); x.fillText(l, c.width / 2, y) })
      draw(wrap(o.top), true); draw(wrap(o.bottom), false); return c
    },
  },
  transparent: {
    controls: [C('c', 'Color to remove', '#ffffff'), R('tol', 'Tolerance', 30, 0, 100, 1, '%'), R('soft', 'Edge softness', 10, 0, 50, 1, '%')],
    forcePng: true,
    render: (bmp, o) => {
      const c = fit(bmp), x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), d = im.data
      const t = [1, 3, 5].map((i) => parseInt(o.c.slice(i, i + 2), 16)), tol = (+o.tol / 100) * 441, soft = (+o.soft / 100) * 441 + 0.001
      for (let i = 0; i < d.length; i += 4) { const dist = Math.hypot(d[i] - t[0], d[i + 1] - t[1], d[i + 2] - t[2]); if (dist <= tol) d[i + 3] = 0; else if (dist < tol + soft) d[i + 3] = Math.min(d[i + 3], ((dist - tol) / soft) * 255) }
      x.putImageData(im, 0, 0); return c
    },
  },
  colorblind: {
    controls: [S('type', 'Simulate', [['protanopia', 'Protanopia (no red)'], ['deuteranopia', 'Deuteranopia (no green)'], ['tritanopia', 'Tritanopia (no blue)'], ['achromatopsia', 'Achromatopsia (no color)']])],
    render: (bmp, o) => {
      const c = fit(bmp), x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), d = im.data, m = CB[o.type]
      for (let i = 0; i < d.length; i += 4) { const r = lin(d[i]), g = lin(d[i + 1]), b = lin(d[i + 2]); if (!m) { const y = unlin(0.2126 * r + 0.7152 * g + 0.0722 * b); d[i] = d[i + 1] = d[i + 2] = y } else { d[i] = unlin(m[0] * r + m[1] * g + m[2] * b); d[i + 1] = unlin(m[3] * r + m[4] * g + m[5] * b); d[i + 2] = unlin(m[6] * r + m[7] * g + m[8] * b) } }
      x.putImageData(im, 0, 0); return c
    },
  },
}

import { modes4 } from './batch4-imagefx.js'
Object.assign(MODES, modes4)
