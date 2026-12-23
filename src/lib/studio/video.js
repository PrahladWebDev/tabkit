// Video Studio's project, and the code that draws one frame of it. The preview and the export share all of this.
// Clips follow each other on the main track. Texts, overlays and sounds sit at a fixed time. The short side of the
// canvas is always 1080 units.
import { TEXT, drawText, layoutText, roundRect } from './draw.js'
import { isPlain } from './fx.js'
import { uid } from './history.js'

const rad = (d) => (d * Math.PI) / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2)
export const ASPECTS = [['9:16', 1080, 1920], ['16:9', 1920, 1080], ['1:1', 1080, 1080], ['4:5', 1080, 1350], ['4:3', 1440, 1080], ['3:4', 1080, 1440], ['21:9', 2520, 1080]]
export const TRANSITIONS = [['none', 'None'], ['fade', 'Crossfade'], ['black', 'Through black'], ['white', 'Through white'], ['left', 'Slide left'], ['right', 'Slide right'], ['up', 'Slide up'], ['push', 'Push'], ['wipe', 'Wipe'], ['circle', 'Circle'], ['zoom', 'Zoom'], ['spin', 'Spin']]
export const MOTIONS = [['none', 'None'], ['in', 'Zoom in'], ['out', 'Zoom out'], ['left', 'Pan left'], ['right', 'Pan right'], ['up', 'Pan up'], ['down', 'Pan down']]
export const ANIMS = [['none', 'None'], ['fade', 'Fade'], ['pop', 'Pop'], ['up', 'Rise'], ['left', 'Slide in'], ['type', 'Typewriter']]
export const EMPTY = { w: 1920, h: 1080, bg: { type: 'color', color: '#000000' }, clips: [], over: [], sounds: [] }

export const makeClip = (asset, id) => ({ id: uid(), asset: id, kind: asset.kind, name: asset.file.name, in: 0, out: asset.kind === 'image' ? 4 : asset.dur, speed: 1, volume: 100, fadeIn: 0, fadeOut: 0, fit: 'contain', zoom: 100, x: 0, y: 0, rot: 0, flipX: false, flipY: false, crop: [0, 0, 0, 0], motion: 'none', look: {}, trans: { type: 'none', dur: 0.6 } })
export const makeText = (p, start, extra) => ({ ...TEXT, id: uid(), type: 'text', size: p.w * 0.07, x: p.w / 2, y: p.h * 0.8, rot: 0, opacity: 100, start, end: start + 3, anim: 'fade', ...extra })
export const makeOverlay = (asset, id, p, start) => { const w = Math.min(p.w * 0.42, (p.h * 0.42 * asset.w) / asset.h); return { id: uid(), type: 'media', kind: asset.kind, asset: id, name: asset.file.name, x: p.w * 0.72, y: p.h * 0.26, w, h: (w * asset.h) / asset.w, rot: 0, opacity: 100, round: 0, flipX: false, start, end: start + (asset.kind === 'image' ? 4 : asset.dur), in: 0, speed: 1, volume: 100, fadeIn: 0, fadeOut: 0, anim: 'none', look: {} } }
export const makeSound = (asset, id, start, len) => ({ id: uid(), asset: id, name: asset.file.name, start, in: 0, end: start + Math.min(asset.dur, len || asset.dur), speed: 1, volume: 80, fadeIn: 0, fadeOut: 0 })

export const clipDur = (c) => (c.out - c.in) / c.speed
const spans = new WeakMap()
// Start and end of every clip. A transition makes a clip overlap the one before it.
export function spansOf(clips) {
  let s = spans.get(clips)
  if (s) return s
  let t = 0
  s = clips.map((c, i) => {
    const d = clipDur(c), prev = clips[i - 1], over = prev && c.trans.type !== 'none' ? Math.min(c.trans.dur, clipDur(prev) / 2, d / 2) : 0
    const start = t - over; t = start + d
    return { clip: c, start, end: t, over, i }
  })
  spans.set(clips, s)
  return s
}
export const total = (p) => (p.clips.length ? spansOf(p.clips).at(-1).end : Math.max(0, ...p.over.map((o) => o.end), ...p.sounds.map((s) => s.end)))

export function soundItems(p) {
  const s = spansOf(p.clips), end = total(p)
  return [
    ...s.filter(({ clip }) => clip.kind === 'video' && clip.volume > 0).map(({ clip, start, end: e, over, i }) => ({ item: clip, start, end: e, speed: clip.speed, in: Math.max(over, clip.fadeIn), out: Math.max(s[i + 1]?.over || 0, clip.fadeOut) })),
    ...p.over.filter((o) => o.kind === 'video' && o.volume > 0).map((o) => ({ item: o, start: o.start, end: Math.min(o.end, end), speed: o.speed, in: o.fadeIn, out: o.fadeOut })),
    ...p.sounds.filter((o) => o.volume > 0).map((o) => ({ item: o, start: o.start, end: Math.min(o.end, end), speed: o.speed, in: o.fadeIn, out: o.fadeOut })),
  ]
}
export function gainAt(s, t) {
  let g = s.item.volume / 100
  if (s.in) g *= clamp((t - s.start) / s.in)
  if (s.out) g *= clamp((s.end - t) / s.out)
  return g
}
// Everything with moving pictures at time t: [{ item, time in the file }]
export function videosAt(p, t, ahead = 0) {
  const list = []
  for (const s of spansOf(p.clips)) if (s.clip.kind === 'video' && t < s.end && t + ahead >= s.start) list.push({ item: s.clip, at: clamp(s.clip.in + Math.max(0, t - s.start) * s.clip.speed, s.clip.in, s.clip.out), on: t >= s.start })
  for (const o of p.over) if (o.kind === 'video' && t < o.end && t + ahead >= o.start) list.push({ item: o, at: o.in + Math.max(0, t - o.start) * o.speed, on: t >= o.start })
  return list
}

const scratch = {}
const pad = (name, w, h) => { const c = (scratch[name] ||= document.createElement('canvas')); if (c.width !== w || c.height !== h) { c.width = w; c.height = h } const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; return [c, x] }
const wide = (f) => f.videoWidth || f.width, tall = (f) => f.videoHeight || f.height

function drawClip(x, p, s, t, frame, W, H, fx) {
  const c = s.clip, k = W / p.w
  x.fillStyle = p.bg.type === 'color' ? p.bg.color : '#000'; x.fillRect(0, 0, W, H)
  if (!frame || !wide(frame)) return
  const fw = wide(frame), fh = tall(frame), [ct, cr, cb, cl] = c.crop, sx = (cl / 100) * fw, sy = (ct / 100) * fh, sw = Math.max(2, fw * (1 - (cl + cr) / 100)), sh = Math.max(2, fh * (1 - (ct + cb) / 100))
  if (p.bg.type === 'blur') {
    const k2 = 160 / Math.max(W, H)
    let [a, ax] = pad('b0', Math.max(2, Math.round(W * k2)), Math.max(2, Math.round(H * k2)))
    const q = Math.max(a.width / sw, a.height / sh); ax.imageSmoothingQuality = 'high'; ax.drawImage(frame, sx, sy, sw, sh, (a.width - sw * q) / 2, (a.height - sh * q) / 2, sw * q, sh * q)
    if (fx.ok) a = fx.render(a, a.width, a.height, { adj: { blur: 90 } })
    x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 0, W, H)
  }
  const turned = Math.abs(Math.round(c.rot / 90)) % 2 === 1, vw = turned ? sh : sw, vh = turned ? sw : sh
  const m = clamp((t - s.start) / Math.max(0.01, s.end - s.start)), fit = c.fit === 'cover' ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh)
  const grow = c.motion === 'in' ? 1 + 0.18 * m : c.motion === 'out' ? 1.18 - 0.18 * m : c.motion === 'none' ? 1 : 1.15, z = (fit * c.zoom * grow) / 100, dw = sw * z, dh = sh * z
  const slide = 0.07 * (1 - 2 * m)
  const px = c.motion === 'left' ? slide : c.motion === 'right' ? -slide : 0, py = c.motion === 'up' ? slide : c.motion === 'down' ? -slide : 0
  let src = frame, r = [sx, sy, sw, sh]
  if (!isPlain(c.look) && fx.ok) {
    const cap = Math.min(1, Math.max(W, H) * 1.05 / Math.max(sw, sh), Math.max(dw, dh) / Math.max(sw, sh)), tw = Math.max(2, Math.round(sw * cap)), th = Math.max(2, Math.round(sh * cap))
    const [q, qx] = pad('fx', tw, th); qx.drawImage(frame, sx, sy, sw, sh, 0, 0, tw, th)
    src = fx.render(q, tw, th, c.look, Math.floor(t * 24)); r = [0, 0, tw, th]
  }
  x.save()
  if (c.fadeIn) x.globalAlpha *= clamp((t - s.start) / c.fadeIn)
  if (c.fadeOut) x.globalAlpha *= clamp((s.end - t) / c.fadeOut)
  x.translate(W / 2 + (c.x + px * p.w) * k, H / 2 + (c.y + py * p.h) * k); x.rotate(rad(c.rot)); x.scale(c.flipX ? -1 : 1, c.flipY ? -1 : 1)
  x.imageSmoothingQuality = 'high'; x.drawImage(src, ...r, -dw / 2, -dh / 2, dw, dh)
  x.restore()
}
function mixIn(x, a, b, type, v, W, H) {
  const e = ease(v)
  const put = (c, dx, dy) => x.drawImage(c, dx * W, dy * H)
  if (type === 'black' || type === 'white') { put(v < 0.5 ? a : b, 0, 0); x.globalAlpha = 1 - Math.abs(v * 2 - 1); x.fillStyle = type === 'black' ? '#000' : '#fff'; x.fillRect(0, 0, W, H); x.globalAlpha = 1; return }
  if (type === 'push') { put(a, -e, 0); put(b, 1 - e, 0); return }
  put(a, 0, 0)
  if (type === 'left') put(b, 1 - e, 0)
  else if (type === 'right') put(b, e - 1, 0)
  else if (type === 'up') put(b, 0, 1 - e)
  else if (type === 'wipe') { if (e > 0) x.drawImage(b, 0, 0, Math.max(1, W * e), H, 0, 0, Math.max(1, W * e), H) }
  else if (type === 'circle') { x.save(); x.beginPath(); x.arc(W / 2, H / 2, (Math.hypot(W, H) / 2) * e, 0, 7); x.clip(); put(b, 0, 0); x.restore() }
  else if (type === 'zoom' || type === 'spin') { x.save(); x.globalAlpha = Math.min(1, v * 1.6); x.translate(W / 2, H / 2); const s = type === 'zoom' ? 1.6 - 0.6 * e : 0.2 + 0.8 * e; x.scale(s, s); if (type === 'spin') x.rotate((1 - e) * -Math.PI); x.drawImage(b, -W / 2, -H / 2); x.restore() }
  else { x.globalAlpha = v; put(b, 0, 0); x.globalAlpha = 1 }
}
function drawOver(x, p, o, t, frame, fx, still) {
  const IN = Math.min(0.45, (o.end - o.start) / 3), a = still ? 1 : clamp((t - o.start) / IN), z = still ? 1 : clamp((o.end - t) / Math.min(0.3, IN)), e = 1 - (1 - a) ** 3
  x.save(); x.globalAlpha = o.opacity / 100
  if (o.anim !== 'none' && o.anim !== 'type') x.globalAlpha *= Math.min(a * (o.anim === 'pop' ? 3 : 1), 1) * z
  x.translate(o.x + (o.anim === 'left' ? (e - 1) * p.w * 0.25 : 0), o.y + (o.anim === 'up' ? (1 - e) * p.h * 0.07 : 0)); x.rotate(rad(o.rot))
  if (o.anim === 'pop' && a < 1) { const b = 1 + 2.7 * (a - 1) ** 3 + 1.7 * (a - 1) ** 2; x.scale(Math.max(0.01, b), Math.max(0.01, b)) }
  if (o.type === 'text') { const n = [...o.text].length; drawText(x, o, p.w, o.anim === 'type' && !still ? Math.ceil(clamp((t - o.start) / Math.min(n * 0.06, (o.end - o.start) * 0.7)) * n) : Infinity) }
  else if (frame && wide(frame)) {
    x.scale(o.flipX ? -1 : 1, 1)
    if (o.round) { roundRect(x, -o.w / 2, -o.h / 2, o.w, o.h, (o.round / 200) * Math.min(o.w, o.h)); x.clip() }
    let src = frame
    if (!isPlain(o.look) && fx.ok) { const m = x.getTransform(), q = Math.min(1, (Math.hypot(m.a, m.b) * o.w) / wide(frame)); src = fx.render(frame, wide(frame) * q, tall(frame) * q, o.look, Math.floor(t * 24)) }
    x.imageSmoothingQuality = 'high'; x.drawImage(src, -o.w / 2, -o.h / 2, o.w, o.h)
  }
  x.restore()
}
// frameOf(item) returns the picture for a clip or overlay at this moment. `hold` is an item drawn without its animation.
export function drawFrame(x, W, H, p, t, frameOf, fx, hold) {
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1
  const on = spansOf(p.clips).filter((s) => t >= s.start - 1e-6 && t < s.end)
  if (!on.length) { x.fillStyle = p.bg.type === 'color' ? p.bg.color : '#000'; x.fillRect(0, 0, W, H) }
  else if (on.length === 1) drawClip(x, p, on[0], t, frameOf(on[0].clip), W, H, fx)
  else {
    const [s, n] = on.slice(-2), [a, ax] = pad('a', W, H), [b, bx] = pad('b', W, H)
    drawClip(ax, p, s, t, frameOf(s.clip), W, H, fx); drawClip(bx, p, n, t, frameOf(n.clip), W, H, fx)
    mixIn(x, a, b, n.clip.trans.type, clamp((t - n.start) / n.over), W, H)
  }
  x.save(); x.scale(W / p.w, H / p.h)
  for (const o of p.over) if (t >= o.start - 1e-6 && t < o.end) drawOver(x, p, o, t, o.type === 'text' ? null : frameOf(o), fx, hold === o.id)
  x.restore()
}
export const overSize = (o, p) => (o.type === 'text' ? layoutText(o, p.w) : o)

// Cuts whatever is under the playhead in two.
export function splitAt(p, id, t) {
  const s = spansOf(p.clips).find((q) => q.clip.id === id)
  if (s) {
    if (t <= s.start + 0.05 || t >= s.end - 0.05) return p
    const cut = s.clip.in + (t - s.start) * s.clip.speed, a = { ...s.clip, out: cut, fadeOut: 0 }, b = { ...s.clip, id: uid(), in: cut, fadeIn: 0, trans: { type: 'none', dur: 0.6 } }
    return { ...p, clips: p.clips.flatMap((c) => (c === s.clip ? [a, b] : [c])) }
  }
  for (const key of ['over', 'sounds']) {
    const o = p[key].find((q) => q.id === id)
    if (!o || t <= o.start + 0.05 || t >= o.end - 0.05) continue
    const b = { ...o, id: uid(), start: t, fadeIn: 0, ...(o.type === 'text' ? {} : { in: (o.in || 0) + (t - o.start) * (o.speed || 1) }) }
    return { ...p, [key]: p[key].flatMap((q) => (q === o ? [{ ...o, end: t, fadeOut: 0 }, b] : [q])) }
  }
  return p
}
export function setAspect(p, w, h) {
  const at = (o) => ({ ...o, x: (o.x / p.w) * w, y: (o.y / p.h) * h })
  const m = Math.min(1, w / p.w)
  return { ...p, w, h, over: p.over.map((o) => (o.type === 'text' ? { ...at(o), size: o.size * m } : { ...at(o), w: o.w * m, h: o.h * m })), clips: p.clips.map((c) => ({ ...c, x: (c.x / p.w) * w, y: (c.y / p.h) * h })) }
}
export function parseSrt(text) {
  const time = (s) => { const m = s.match(/(?:(\d+):)?(\d+):(\d+)[.,](\d+)/); return m ? +(m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + +`0.${m[4]}` : NaN }
  return text.replace(/\r/g, '').split(/\n\s*\n/).map((b) => { const l = b.split('\n'), i = l.findIndex((q) => q.includes('-->')); if (i < 0) return null; const [a, z] = l[i].split('-->').map(time); return { start: a, end: z, text: l.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim() } }).filter((c) => c && c.text && c.end > c.start)
}
export const srtOf = (p) => { const f = (t) => { const ms = Math.round(t * 1000), q = (n, l = 2) => String(n).padStart(l, '0'); return `${q(Math.floor(ms / 3600000))}:${q(Math.floor(ms / 60000) % 60)}:${q(Math.floor(ms / 1000) % 60)},${q(ms % 1000, 3)}` }; return p.over.filter((o) => o.type === 'text').sort((a, b) => a.start - b.start).map((o, i) => `${i + 1}\n${f(o.start)} --> ${f(o.end)}\n${o.text}\n`).join('\n') }
