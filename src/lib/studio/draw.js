// Text and shapes, drawn the same way in Photo Studio and Video Studio.
import '@fontsource/anton/400.css'
import '@fontsource/bebas-neue/400.css'
import '@fontsource/pacifico/400.css'
import '@fontsource/caveat/700.css'
import '@fontsource/permanent-marker/400.css'
import '@fontsource/playfair-display/400.css'
import '@fontsource/playfair-display/700.css'
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/700.css'

export const FONTS = [
  ['Poppins', 'Poppins (Hindi too)'], ['Instrument Sans Variable', 'Instrument Sans'], ['Bricolage Grotesque Variable', 'Bricolage'], ['Anton', 'Anton'], ['Bebas Neue', 'Bebas Neue'], ['Playfair Display', 'Playfair Display'],
  ['Pacifico', 'Pacifico'], ['Caveat', 'Caveat'], ['Permanent Marker', 'Permanent Marker'], ['JetBrains Mono Variable', 'JetBrains Mono'], ['Georgia', 'Georgia'], ['Arial', 'Arial'], ['Times New Roman', 'Times New Roman'], ['Courier New', 'Courier New'],
]
export const TEXT = { text: 'Your text', font: 'Poppins', size: 80, color: '#ffffff', bold: true, italic: false, align: 'center', caps: false, spacing: 0, line: 1.2, wrap: 90, stroke: '#000000', strokeW: 0, shadow: 30, box: false, boxColor: '#000000', boxAlpha: 60, boxRound: 25 }
export const TEXT_STYLES = [
  ['Plain', { strokeW: 0, shadow: 0, box: false, color: '#ffffff' }],
  ['Shadow', { strokeW: 0, shadow: 60, box: false, color: '#ffffff' }],
  ['Outline', { strokeW: 12, stroke: '#000000', shadow: 0, box: false, color: '#ffffff' }],
  ['Label', { box: true, boxColor: '#000000', boxAlpha: 65, strokeW: 0, shadow: 0, color: '#ffffff' }],
  ['Marker', { box: true, boxColor: '#ffe45c', boxAlpha: 100, boxRound: 10, strokeW: 0, shadow: 0, color: '#0e1726' }],
  ['Pop', { font: 'Anton', bold: false, caps: true, strokeW: 14, stroke: '#0e1726', shadow: 0, box: false, color: '#ffe45c' }],
]
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji"'
const fontOf = (l, k = 1) => `${l.italic ? 'italic ' : ''}${l.bold ? 700 : 400} ${l.size * k}px "${l.font}", "Poppins", sans-serif, ${EMOJI}`
export const loadFont = (l) => document.fonts.load(fontOf({ ...l, size: 40 }), l.text || 'a').catch(() => {}).then(() => cache.clear()) // measured again with the real font

const cache = new Map()
// Breaks the text into lines and measures it. Sizes are in canvas pixels; W is the width of the whole canvas.
export function layoutText(l, W) {
  const key = [l.text, l.font, l.size, l.bold, l.italic, l.caps, l.spacing, l.line, l.wrap, l.box, l.strokeW, W].join('|')
  const hit = cache.get(key)
  if (hit) return hit
  const probe = document.createElement('canvas').getContext('2d') // a reused one can stay stuck on the fallback font
  probe.font = fontOf(l)
  const gap = (l.spacing / 100) * l.size, wide = (s) => probe.measureText(s).width + gap * [...s].length
  const max = l.wrap ? (W * l.wrap) / 100 : Infinity, lines = []
  for (const para of (l.caps ? l.text.toUpperCase() : l.text).split('\n')) {
    let cur = ''
    for (const word of para.split(' ')) {
      const next = cur ? `${cur} ${word}` : word
      if (cur && wide(next) > max) { lines.push(cur); cur = word } else cur = next
    }
    lines.push(cur)
  }
  const widths = lines.map(wide), padX = l.size * (l.box ? 0.35 : 0.08), padY = l.size * (l.box ? 0.18 : 0.04), lh = l.size * l.line
  const out = { lines, widths, padX, padY, lh, gap, w: Math.max(l.size * 0.4, ...widths) + padX * 2, h: lh * lines.length + padY * 2 }
  if (cache.size > 300) cache.clear()
  cache.set(key, out)
  return out
}
function round(x, l, t, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath() }
export { round as roundRect }

// Draws centred on 0,0. `shown` limits the number of letters, for the typewriter effect.
export function drawText(x, l, W, shown = Infinity) {
  const m = layoutText(l, W)
  x.save()
  if (l.box) { x.save(); x.globalAlpha *= l.boxAlpha / 100; x.fillStyle = l.boxColor; round(x, -m.w / 2, -m.h / 2, m.w, m.h, (l.boxRound / 100) * l.size); x.fill(); x.restore() }
  x.font = fontOf(l); x.textBaseline = 'middle'; x.textAlign = 'left'; x.lineJoin = 'round'
  const native = 'letterSpacing' in x
  if (native) x.letterSpacing = `${m.gap}px`
  let left = shown
  const each = (draw) => {
    left = shown
    m.lines.forEach((line, i) => {
      if (left <= 0) return
      const s = [...line], str = left >= s.length ? line : s.slice(0, Math.floor(left)).join('')
      left -= s.length
      let px = l.align === 'left' ? -m.w / 2 + m.padX : l.align === 'right' ? m.w / 2 - m.padX - m.widths[i] : -m.widths[i] / 2
      const py = -m.h / 2 + m.padY + m.lh * (i + 0.5) + l.size * 0.04
      if (native || !m.gap) draw(str, px, py)
      else for (const ch of str) { draw(ch, px, py); px += x.measureText(ch).width + m.gap }
    })
  }
  // Canvas shadows ignore the transform, so their size is scaled by hand.
  const t = x.getTransform(), k = Math.hypot(t.a, t.b)
  if (l.shadow) { x.shadowColor = `rgba(0,0,0,${0.35 + (l.shadow / 100) * 0.5})`; x.shadowBlur = l.size * 0.25 * (l.shadow / 100) * k; x.shadowOffsetY = l.size * 0.05 * k }
  if (l.strokeW) { x.strokeStyle = l.stroke; x.lineWidth = (l.strokeW / 100) * l.size * 2; each((s, a, b) => x.strokeText(s, a, b)); x.shadowColor = 'transparent' }
  x.fillStyle = l.color; each((s, a, b) => x.fillText(s, a, b))
  x.restore()
}

export const SHAPES = [['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['triangle', 'Triangle'], ['star', 'Star'], ['heart', 'Heart'], ['hexagon', 'Hexagon'], ['bubble', 'Speech bubble'], ['line', 'Line'], ['arrow', 'Arrow']]
export function shapePath(x, kind, w, h, r = 0) {
  const L = -w / 2, T = -h / 2
  const poly = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath() }
  if (kind === 'ellipse') { x.beginPath(); x.ellipse(0, 0, w / 2, h / 2, 0, 0, 7) }
  else if (kind === 'triangle') poly([[0, T], [w / 2, h / 2], [L, h / 2]])
  else if (kind === 'star') poly(Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? 0.42 : 1; return [(Math.cos(a) * w * k) / 2, (Math.sin(a) * h * k) / 2] }))
  else if (kind === 'hexagon') poly([[L * 0.5, T], [-L * 0.5, T], [-L, 0], [-L * 0.5, -T], [L * 0.5, -T], [L, 0]])
  else if (kind === 'heart') { x.beginPath(); x.moveTo(0, h * 0.5); x.bezierCurveTo(-w * 0.62, h * 0.08, -w * 0.52, -h * 0.5, -w * 0.25, -h * 0.5); x.bezierCurveTo(-w * 0.1, -h * 0.5, 0, -h * 0.4, 0, -h * 0.25); x.bezierCurveTo(0, -h * 0.4, w * 0.1, -h * 0.5, w * 0.25, -h * 0.5); x.bezierCurveTo(w * 0.52, -h * 0.5, w * 0.62, h * 0.08, 0, h * 0.5); x.closePath() }
  else if (kind === 'bubble') { const b = h * 0.78, q = Math.min(w, b) * 0.22, B = T + b; x.beginPath(); x.moveTo(L + q, T); x.arcTo(-L, T, -L, B, q); x.arcTo(-L, B, L, B, q); x.lineTo(L + w * 0.42, B); x.lineTo(L + w * 0.2, -T); x.lineTo(L + w * 0.22, B); x.arcTo(L, B, L, T, q); x.arcTo(L, T, -L, T, q); x.closePath() }
  else round(x, L, T, w, h, r)
}
export function drawShape(x, l) {
  x.save(); x.lineJoin = 'round'; x.lineCap = 'round'
  if (l.shape === 'line' || l.shape === 'arrow') {
    const a = -l.w / 2, b = l.w / 2, t = l.strokeW || 1, head = l.shape === 'arrow' ? t * 3.2 : 0
    x.strokeStyle = l.stroke; x.fillStyle = l.stroke; x.lineWidth = t
    x.beginPath(); x.moveTo(a, 0); x.lineTo(b - head * 0.8, 0); x.stroke()
    if (head) { x.beginPath(); x.moveTo(b, 0); x.lineTo(b - head, -head * 0.62); x.lineTo(b - head, head * 0.62); x.closePath(); x.fill() }
  } else {
    shapePath(x, l.shape, l.w, l.h, ((l.round || 0) / 200) * Math.min(l.w, l.h))
    if (l.fillOn) { x.fillStyle = l.fill; x.fill() }
    if (l.strokeW) { x.strokeStyle = l.stroke; x.lineWidth = l.strokeW; x.stroke() }
  }
  x.restore()
}
export const BLENDS = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['hard-light', 'Hard light'], ['darken', 'Darken'], ['lighten', 'Lighten'], ['color-dodge', 'Color dodge'], ['color-burn', 'Color burn'], ['difference', 'Difference'], ['exclusion', 'Exclusion'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Color'], ['luminosity', 'Luminosity']]
export const EMOJIS = [...'😀😂😍😎🥳🤩😭😡👍👏🙏💪🔥✨⭐❤️💯🎉🎂🚀💡✅❌⚠️📍👉🎵🌸🌈☀️🌙🪔🇮🇳'.matchAll(/\p{RI}\p{RI}|\p{Extended_Pictographic}\uFE0F?/gu)].map((m) => m[0])
