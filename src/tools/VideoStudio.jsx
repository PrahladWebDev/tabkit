import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, Blend, Camera, Clapperboard, CopyPlus, Download, FlipHorizontal2, FlipVertical2, ImagePlus, Layers, Mic, Music, Pause, Play, Plus, RotateCw, Scissors, SkipBack, SlidersHorizontal, Snowflake, Square, SquareSplitHorizontal, Trash2, Type, ZoomIn, ZoomOut, Proportions, Shuffle } from 'lucide-react'
import { Btn, Dropzone, Field, Select, Toggle } from '../components/UI.jsx'
import { AdjustPanel, FilterGrid } from '../components/studio/Look.jsx'
import { Chip, IconBtn, Section, Shell, Slide, Swatch, spaceFree, typing, useSize } from '../components/studio/Shell.jsx'
import { TextPanel } from '../components/studio/TextPanel.jsx'
import { Timeline } from '../components/studio/Timeline.jsx'
import { openImage } from '../lib/cutout.js'
import { dropProject, loadProject, peekProject, saveProject } from '../lib/studio/autosave.js'
import { loadFont } from '../lib/studio/draw.js'
import { createFx } from '../lib/studio/fx.js'
import { uid, useHistory } from '../lib/studio/history.js'
import { corners, toLocal } from '../lib/studio/photo.js'
import { createPlayer } from '../lib/studio/player.js'
import { canRender, outputSize, recordVideo, renderVideo } from '../lib/studio/render.js'
import { peaksOf, soundInfo } from '../lib/studio/sound.js'
import { ANIMS, ASPECTS, EMPTY, MOTIONS, TRANSITIONS, clipDur, makeClip, makeOverlay, makeSound, makeText, overSize, parseSrt, setAspect, spansOf, splitAt, srtOf, total } from '../lib/studio/video.js'
import { toast } from '../lib/toast.js'
import { baseName, downloadBlob, fileKind, formatBytes } from '../lib/utils.js'

const TOOLS = [
  ['media', 'Media', Clapperboard], ['edit', 'Edit', Scissors], ['frame', 'Frame', Proportions], ['adjust', 'Adjust', SlidersHorizontal], ['filter', 'Filters', Blend],
  ['trans', 'Effects', Shuffle], ['text', 'Text', Type], ['over', 'Overlay', Layers], ['audio', 'Audio', Music], ['canvas', 'Canvas', SquareSplitHorizontal],
]
const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
const ERR = 'text-sm text-[#c92a2a] dark:text-[#ff8787]'
const clock = (s) => `${Math.floor(s / 60)}:${(Math.floor((s % 60) * 10) / 10).toFixed(1).padStart(4, '0')}`
let gesture = 0

const seekTo = (v, t) => new Promise((r) => { if (Math.abs(v.currentTime - t) < 0.001) return r(); const done = () => { v.removeEventListener('seeked', done); clearTimeout(k); r() }, k = setTimeout(done, 4000); v.addEventListener('seeked', done); v.currentTime = t })
const grab = (src, w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c }
async function readAsset(file) {
  const kind = fileKind(file)
  if (kind === 'image') { const { canvas } = await openImage(file, true), k = 80 / canvas.height; return { file, kind, canvas, w: canvas.width, h: canvas.height, dur: 0, thumbs: [grab(canvas, canvas.width * k, 80).toDataURL('image/jpeg', 0.6)] } }
  if (kind === 'audio') { const i = await soundInfo(file); if (!i.has) throw new Error('no sound'); return { file, kind, sound: true, dur: i.dur } }
  const url = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('unreadable')); setTimeout(() => no(new Error('slow')), 20000) })
    if (!v.videoWidth) { const i = await soundInfo(file); if (!i.has) throw new Error('empty'); return { file, kind: 'audio', sound: true, dur: i.dur } }
    if (!Number.isFinite(v.duration)) await seekTo(v, 1e7) // recordings without a length reveal it after a jump to the end
    const info = await soundInfo(file), dur = Number.isFinite(v.duration) ? v.duration : info.dur
    if (!dur) throw new Error('no length')
    await seekTo(v, 0)
    return { file, kind: 'video', url, w: v.videoWidth, h: v.videoHeight, dur, sound: info.has, thumbs: [grab(v, (v.videoWidth / v.videoHeight) * 80, 80).toDataURL('image/jpeg', 0.6)], poster: grab(v, ...((k) => [v.videoWidth * k, v.videoHeight * k])(Math.min(1, 640 / v.videoWidth))) }
  } catch (e) { URL.revokeObjectURL(url); throw e } finally { v.removeAttribute('src'); v.load() }
}
async function moreThumbs(a) {
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = a.url
  await new Promise((r) => { v.onloadeddata = r; v.onerror = r })
  const n = Math.min(PHONE ? 10 : 24, Math.max(2, Math.ceil(a.dur / 1.5))), out = []
  for (let i = 0; i < n; i++) { await seekTo(v, (a.dur * (i + 0.5)) / n); out.push(grab(v, (a.w / a.h) * 80, 80).toDataURL('image/jpeg', 0.6)) }
  v.removeAttribute('src'); v.load()
  return out
}

export default function VideoStudio() {
  const hist = useHistory(EMPTY)
  const { doc: p, change } = hist
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(null)
  const [sel, setSel] = useState(null)
  const [tool, pickTool] = useState('media')
  const [t, setT] = useState(0)
  const [state, setState] = useState('pause') // pause | wait | play
  const [z, setZ] = useState(40)
  const [full, setFull] = useState(false)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [exp, setExp] = useState({ open: false, short: 1080, fps: 30, quality: 'good' })
  const [job, setJob] = useState(null) // { pct, started } | { blob, url, name }
  const [rec, setRec] = useState(null)
  const [, redraw] = useState(0)
  const assets = useRef({}), fx = useRef(null), player = useRef(null), stop = useRef(null)
  const cv = useRef(null), holder = useRef(null), stage = useRef(null), scroller = useRef(null), act = useRef(null)
  const addRef = useRef(null), overRef = useRef(null), soundRef = useRef(null), srtRef = useRef(null)
  const tick = () => redraw((n) => n + 1)

  useEffect(() => { peekProject('video').then(setSaved); return () => { stop.current?.abort(); player.current?.close(); player.current = null; fx.current?.close(); fx.current = null; Object.values(assets.current).forEach((a) => a.url && URL.revokeObjectURL(a.url)) } }, [])
  const len = total(p), spans = spansOf(p.clips)
  const under = spans.filter((s) => t >= s.start).at(-1) || spans[0]
  const clip = p.clips.find((c) => c.id === sel), over = p.over.find((o) => o.id === sel), sound = p.sounds.find((o) => o.id === sel)
  const item = clip || over || sound || null, target = clip || (!over && !sound ? under?.clip : null) // tools act on the clip under the playhead when nothing is selected
  const looks = over?.type === 'media' ? over : target
  const group = over ? 'over' : sound ? 'sounds' : 'clips'

  const edit = useCallback((id, q, tag) => change((d) => { const on = (l) => (l.some((o) => o.id === id) ? l.map((o) => (o.id === id ? { ...o, ...(typeof q === 'function' ? q(o) : q) } : o)) : l); return { ...d, clips: on(d.clips), over: on(d.over), sounds: on(d.sounds) } }, tag && `${tag}:${id}`), [change])

  // ---------- media ----------
  const load = async (files) => {
    const good = [], bad = []
    for (const f of files) {
      setBusy(`Opening ${f.name}…`)
      try {
        const a = await readAsset(f), id = uid(); assets.current[id] = a; good.push([id, a])
        if (a.kind === 'video') moreThumbs(a).then((l) => { a.thumbs = l; tick() }).catch(() => {})
        if (a.kind === 'audio' && a.dur < 1800) peaksOf(f, a.dur).then((k) => { a.peaks = k; tick() }).catch(() => {})
      } catch { bad.push(f.name) }
    }
    setBusy('')
    setErr(bad.length ? `Could not open ${bad.join(', ')}. This browser may not support the format; MP4 (H.264) works everywhere.` : '')
    return good
  }
  const addMedia = async (files, fresh) => {
    const got = await load(files)
    if (!got.length) return
    const pics = got.filter(([, a]) => a.kind !== 'audio'), songs = got.filter(([, a]) => a.kind === 'audio')
    const make = (d) => {
      let n = d
      if (fresh && pics.length) { // the canvas takes the shape closest to the first clip
        const r = pics[0][1].w / pics[0][1].h, best = ASPECTS.reduce((b, q) => (Math.abs(Math.log(q[1] / q[2] / r)) < Math.abs(Math.log(b[1] / b[2] / r)) ? q : b)); n = { ...n, w: best[1], h: best[2] }
      }
      const clips = [...n.clips, ...pics.map(([id, a]) => makeClip(a, id))], end = total({ ...n, clips })
      return { ...n, clips, sounds: [...n.sounds, ...songs.map(([id, a]) => makeSound(a, id, 0, end || a.dur))] }
    }
    if (fresh) { hist.reset(make(EMPTY)); setOpen(true); setT(0); setSel(null); pickTool('media') } else change(make)
  }
  const addOver = async (files) => { const got = (await load(files)).filter(([, a]) => a.kind !== 'audio'); if (!got.length) return; const list = got.map(([id, a]) => makeOverlay(a, id, hist.live.current.now, t)); change((d) => ({ ...d, over: [...d.over, ...list] })); setSel(list[0].id) }
  const addSound = async (files, at = t) => { const got = (await load(files)).filter(([, a]) => a.sound); if (!got.length) return; const list = got.map(([id, a]) => makeSound(a, id, at, len ? Math.max(0.5, len - at) : a.dur)); change((d) => ({ ...d, sounds: [...d.sounds, ...list] })); setSel(list[0].id) }
  const resume = async () => {
    setBusy('Opening your last project…')
    const r = await loadProject('video')
    try {
      if (!r) throw 0
      for (const id of Object.keys(r.files)) { const a = await readAsset(r.files[id]); assets.current[id] = a; if (a.kind === 'video') moreThumbs(a).then((l) => { a.thumbs = l; tick() }).catch(() => {}); if (a.kind === 'audio' && a.dur < 1800) peaksOf(a.file, a.dur).then((k) => { a.peaks = k; tick() }).catch(() => {}) }
      hist.reset(r.doc); setOpen(true)
    } catch { setErr('The saved project could not be opened.'); dropProject('video'); setSaved(null) }
    setBusy('')
  }
  const tooBig = useRef(false)
  useEffect(() => {
    if (!open) return
    const k = setTimeout(async () => { const ids = new Set([...p.clips, ...p.over, ...p.sounds].map((o) => o.asset).filter(Boolean)); tooBig.current = !(await saveProject('video', p, Object.fromEntries([...ids].map((id) => [id, assets.current[id].file])))) }, 1200)
    return () => clearTimeout(k)
  }, [p, open])
  useEffect(() => { const h = (e) => { if (open && tooBig.current) e.preventDefault() }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h) }, [open])
  const close = () => { if (!window.confirm('Close this project? It is removed from this browser.')) return; player.current?.close(); player.current = null; dropProject('video'); setSaved(null); setOpen(false); setFull(false); setJob(null); setExp((e) => ({ ...e, open: false })); hist.reset(EMPTY); setT(0) }

  // ---------- preview ----------
  const size = useSize(holder, open)
  const fit = Math.max(0.01, Math.min((size.w - 16) / p.w, (size.h - 16) / p.h)), vw = p.w * fit, vh = p.h * fit
  const [cw, ch] = outputSize(p, PHONE ? 480 : 720)
  useEffect(() => {
    if (!open || !cv.current) return
    fx.current ||= createFx()
    const pl = createPlayer({ canvas: cv.current, assets: assets.current, fx: fx.current, get: () => hist.live.current.now, onTime: setT, onState: (s) => setState(s === 'end' ? 'pause' : s) })
    player.current = pl; pl.seek(0)
    return () => { pl.close(); if (player.current === pl) player.current = null }
  }, [open])
  useEffect(() => { player.current?.setHold(over ? sel : null); player.current?.draw() }, [sel, cw, ch, !!over])
  const last = useRef(p)
  useEffect(() => {
    const was = last.current; last.current = p
    if (!player.current) return
    if (!player.current.playing) { player.current.refresh(false); return }
    if (was === p) return
    const k = setTimeout(() => player.current?.refresh(true), 250) // restart the sound once the change settles
    return () => clearTimeout(k)
  }, [p])
  const fontsKey = p.over.filter((o) => o.type === 'text').map((o) => o.font + o.bold + o.italic).join()
  useEffect(() => { Promise.all(p.over.filter((o) => o.type === 'text').map(loadFont)).then(() => { player.current?.draw(); tick() }) }, [fontsKey])
  const seek = (v) => player.current?.seek(v)
  const toggle = () => { if (state === 'pause') player.current.play(); else player.current.pause() }
  // Keep the playhead in sight while playing.
  useEffect(() => { const s = scroller.current; if (!s || state !== 'play') return; const x = t * z; if (x > s.scrollLeft + s.clientWidth - 60 || x < s.scrollLeft) s.scrollLeft = Math.max(0, x - 60) }, [t, z, state])
  const zoomFit = () => { const w = scroller.current?.clientWidth || 600; setZ(Math.min(200, Math.max(1, (w - 60) / Math.max(1, len)))) }
  useEffect(() => { if (open && len) zoomFit() }, [open, p.clips.length === 0, size.w > 0])

  // ---------- moving things on the picture ----------
  const where = (e) => { const b = stage.current.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * p.w, y: ((e.clientY - b.top) / b.height) * p.h } }
  const visible = (o) => t >= o.start && t < o.end
  const canMove = tool === 'frame' && target && spans.some((s) => s.clip === target && t >= s.start && t < s.end)
  const down = (e) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (state !== 'pause') player.current.pause()
    const q = where(e), tag = `#v${++gesture}`, near = (PHONE ? 20 : 11) / fit
    if (over && visible(over)) {
      const c = corners(over, overSize(over, p)), a = (over.rot * Math.PI) / 180, k = [c[4][0] + (Math.sin(a) * 26) / fit, c[4][1] - (Math.cos(a) * 26) / fit]
      if (Math.hypot(q.x - k[0], q.y - k[1]) < near) { act.current = { t: 'turn', o: over, tag }; return }
      const i = c.slice(0, 4).findIndex((r) => Math.hypot(q.x - r[0], q.y - r[1]) < near)
      if (i >= 0) { act.current = { t: 'scale', o: over, q, tag }; return }
    }
    const hit = [...p.over].reverse().find((o) => { if (!visible(o)) return false; const [u, v] = toLocal(o, overSize(o, p), q.x, q.y); return u > 0 && u < 1 && v > 0 && v < 1 })
    if (hit) { setSel(hit.id); if (!['adjust', 'filter', 'edit'].includes(tool)) pickTool(hit.type === 'text' ? 'text' : 'over'); act.current = { t: 'move', o: hit, q, tag }; return }
    if (canMove) { act.current = { t: 'move', o: target, q, tag }; return }
    setSel(null)
  }
  const [guide, setGuide] = useState([])
  const move = (e) => {
    const a = act.current
    if (!a) return
    const q = where(e), { o } = a
    if (a.t === 'move') {
      let x = o.x + q.x - a.q.x, y = o.y + q.y - a.q.y
      const main = !('start' in o), cx = main ? 0 : p.w / 2, cy = main ? 0 : p.h / 2, near = 8 / fit, g = []
      if (Math.abs(x - cx) < near) { x = cx; g.push('x') }
      if (Math.abs(y - cy) < near) { y = cy; g.push('y') }
      setGuide(g); edit(o.id, { x, y }, a.tag)
    } else if (a.t === 'scale') { const k = Math.max(0.05, Math.hypot(q.x - o.x, q.y - o.y) / Math.hypot(a.q.x - o.x, a.q.y - o.y)); edit(o.id, o.type === 'text' ? { size: o.size * k } : { w: o.w * k, h: o.h * k }, a.tag) }
    else { let r = (Math.atan2(q.y - o.y, q.x - o.x) * 180) / Math.PI + 90; const n = Math.round(r / 45) * 45; if (Math.abs(r - n) < 4) r = n; edit(o.id, { rot: Math.round((((r + 180) % 360) + 360) % 360) - 180 }, a.tag) }
  }
  const up = () => { act.current = null; setGuide([]) }

  // ---------- actions ----------
  const split = () => { const id = item?.id || under?.clip.id; if (!id) return; const n = splitAt(p, id, t); if (n === p) { toast('Move the playhead inside the item first'); return } change(n) }
  const remove = () => { const id = item?.id || (tool === 'edit' && target?.id); if (!id) { toast('Select something on the timeline first'); return } change((d) => ({ ...d, clips: d.clips.filter((o) => o.id !== id), over: d.over.filter((o) => o.id !== id), sounds: d.sounds.filter((o) => o.id !== id) })); setSel(null) }
  const duplicate = () => {
    const o = item || target
    if (!o) return
    const id = uid()
    change((d) => (group === 'clips' ? { ...d, clips: d.clips.flatMap((c) => (c.id === o.id ? [c, { ...c, id, trans: { type: 'none', dur: 0.6 } }] : [c])) } : { ...d, [group]: [...d[group], { ...o, id, start: o.end, end: o.end + o.end - o.start }] })); setSel(id)
  }
  const still = async () => { // the current picture, without texts and overlays
    const c = document.createElement('canvas'); [c.width, c.height] = [under ? assets.current[under.clip.asset].w : p.w, under ? assets.current[under.clip.asset].h : p.h]
    const a = assets.current[under.clip.asset], v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = a.url
    await new Promise((r) => { v.onloadeddata = r }); await seekTo(v, Math.min(a.dur - 0.05, under.clip.in + (t - under.start) * under.clip.speed)); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); v.removeAttribute('src'); v.load()
    return new Promise((r) => c.toBlob((b) => r(new File([b], `freeze-${clock(t).replace(':', '-')}.png`, { type: 'image/png' })), 'image/png'))
  }
  const freeze = async () => {
    if (under?.clip.kind !== 'video') { toast('Put the playhead on a video clip first'); return }
    const at = t, base = under.clip, [[id, a]] = await load([await still()])
    change((d) => {
      const s = spansOf(d.clips).find((q) => q.clip.id === base.id)
      if (!s) return d
      const n = splitAt(d, base.id, at), i = n.clips.findIndex((c) => c.id === base.id), { fit: f, zoom, x, y, rot, flipX, flipY, crop, look } = base
      const list = [...n.clips]; list.splice(n === d && at < s.start + 0.05 ? i : i + 1, 0, { ...makeClip(a, id), out: 2, fit: f, zoom, x, y, rot, flipX, flipY, crop, look }); return { ...n, clips: list }
    })
  }
  const photo = () => { // one full-size picture of the current frame
    const [W, H] = outputSize(p, 1080), c = document.createElement('canvas'); c.width = W; c.height = H
    const x = c.getContext('2d'); if (cv.current) { x.imageSmoothingQuality = 'high'; x.drawImage(cv.current, 0, 0, W, H) }
    c.toBlob((b) => downloadBlob(b, `frame-${clock(t).replace(':', '-')}.png`))
  }
  const record = async () => {
    if (rec) { rec.stop(); return }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), m = new MediaRecorder(s), parts = [], at = t
      m.ondataavailable = (e) => parts.push(e.data)
      m.onstop = () => { s.getTracks().forEach((k) => k.stop()); setRec(null); player.current?.pause(); const type = m.mimeType || 'audio/webm'; addSound([new File(parts, `Voice ${new Date().toLocaleTimeString().replace(/[: ]/g, '-')}.${type.includes('mp4') ? 'm4a' : 'webm'}`, { type: type.split(';')[0].replace('video/', 'audio/') })], at) }
      m.start(); setRec(m)
    } catch { setErr('The microphone is not available. Allow it in the browser and try again.') }
  }
  const importSrt = async (f) => { const list = parseSrt(await f.text()); if (!list.length) { setErr('No subtitles were found in that file.'); return } change((d) => ({ ...d, over: [...d.over, ...list.map((c) => makeText(d, c.start, { end: c.end, text: c.text, size: Math.min(d.w, d.h) * 0.055, y: d.h * 0.86, anim: 'none', box: true, shadow: 0 }))] })); toast(`${list.length} subtitles added`) }

  // ---------- export ----------
  const run = async () => {
    player.current.pause(); setErr(''); if (job?.url) URL.revokeObjectURL(job.url)
    stop.current = new AbortController()
    const started = Date.now(), onProgress = (k) => setJob({ pct: k, started }); onProgress(0)
    const name = `${baseName(p.clips[0]?.name || 'video')}-edited`
    try {
      const opts = { ...exp, onProgress, signal: stop.current.signal }
      const blob = canRender() ? await renderVideo(p, assets.current, fx.current, opts) : await recordVideo(player.current, cv.current, len, opts)
      setJob({ blob, url: URL.createObjectURL(blob), name: `${name}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}` })
    } catch (e) {
      setJob(null)
      if (e.code !== 'stopped') setErr(e.code === 'encoder' ? 'This browser cannot create videos. Use a recent Chrome, Edge or Safari.' : e.message === 'unreadable' ? 'One of the clips can no longer be read. Add it again.' : 'The video could not be saved, probably because this device ran out of memory. Try a smaller size.')
    }
    player.current?.refresh(false)
  }

  const keys = useRef(null)
  keys.current = (e) => {
    if (!open || typing(e) || job?.pct != null) return
    const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey, eat = () => e.preventDefault()
    if (cmd && k === 'z') { eat(); e.shiftKey ? hist.redo() : hist.undo() } else if (cmd && k === 'y') { eat(); hist.redo() } else if (cmd && k === 'd') { eat(); duplicate() }
    else if (cmd || e.altKey) return
    else if (k === ' ' && spaceFree(e)) { eat(); toggle() } else if (k === 's') split()
    else if ((k === 'delete' || k === 'backspace') && item) { eat(); remove() }
    else if ((k === 'arrowleft' || k === 'arrowright') && e.target.type !== 'range') { eat(); seek(t + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30)) }
    else if (k === 'home') { eat(); seek(0) } else if (k === 'end') { eat(); seek(len) } else if (k === 'escape') { if (sel) setSel(null); else setFull(false) }
  }
  useEffect(() => { const h = (e) => keys.current(e); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [])

  const sample = tool === 'filter' && looks ? assets.current[looks.asset] : null
  const thumb = useMemo(() => (sample ? sample.canvas || sample.poster : null), [sample])

  if (!open) return (
    <div className="space-y-6">
      <Dropzone accept="video/*,image/*,audio/*" multiple onFiles={(f) => addMedia(f, true)} title="Drop videos, photos and music" hint="MP4, MOV, WebM, JPG, PNG, MP3 and more, one or many" />
      {busy && <p className="text-sm text-muted" role="status">{busy}</p>}
      {err && <p className={ERR} role="alert">{err}</p>}
      {saved && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-soft px-4 py-3 text-sm"><span>You have an unfinished project from {new Date(saved.at).toLocaleString()}.</span><span className="flex gap-2"><Btn size="sm" variant="primary" onClick={resume}>Continue</Btn><Btn size="sm" onClick={() => { dropProject('video'); setSaved(null) }}>Discard</Btn></span></div>}
    </div>
  )

  const pickOne = <p className="text-sm text-muted">Select a clip on the timeline first.</p>
  const fades = (o, max) => <><Slide label="Fade in" value={o.fadeIn} max={Math.min(5, max)} step={0.1} onChange={(v) => edit(o.id, { fadeIn: v }, 'fi')} suffix=" s" /><Slide label="Fade out" value={o.fadeOut} max={Math.min(5, max)} step={0.1} onChange={(v) => edit(o.id, { fadeOut: v }, 'fo')} suffix=" s" /></>
  const volume = (o) => <Slide label="Volume" value={o.volume} max={200} zero={100} onChange={(v) => edit(o.id, { volume: v }, 'vol')} suffix="%" />
  const speed = (o) => <><Slide label="Speed" value={o.speed} min={0.25} max={4} step={0.05} zero={1} onChange={(v) => edit(o.id, (q) => ({ speed: v, ...('start' in q ? { end: q.start + ((q.end - q.start) * q.speed) / v } : {}) }), 'speed')} suffix="×" /><div className="flex flex-wrap gap-1.5">{[0.5, 1, 1.5, 2, 3].map((v) => <Chip key={v} on={o.speed === v} onClick={() => edit(o.id, (q) => ({ speed: v, ...('start' in q ? { end: q.start + ((q.end - q.start) * q.speed) / v } : {}) }))}>{v}×</Chip>)}</div></>
  const timing = (o) => <><Slide label="Starts at" value={+o.start.toFixed(1)} max={Math.max(1, +(len || o.end).toFixed(1))} step={0.1} zero={null} onChange={(v) => edit(o.id, (q) => ({ start: v, end: v + q.end - q.start }), 'st')} suffix=" s" />{(o.type === 'text' || o.kind === 'image') && <Slide label="Length" value={+(o.end - o.start).toFixed(1)} min={0.2} max={Math.max(10, Math.ceil(len))} step={0.1} zero={null} onChange={(v) => edit(o.id, (q) => ({ end: q.start + v }), 'ln')} suffix=" s" />}</>
  const anims = (o) => <Section title="Animation"><div className="flex flex-wrap gap-1.5">{ANIMS.filter(([a]) => o.type === 'text' || a !== 'type').map(([a, n]) => <Chip key={a} on={o.anim === a} onClick={() => { edit(o.id, { anim: a }); setSel(null); seek(o.start); setTimeout(() => player.current?.play(), 60) }}>{n}</Chip>)}</div></Section>
  const place = (o) => <><Slide label="Opacity" value={o.opacity} zero={100} onChange={(v) => edit(o.id, { opacity: v }, 'op')} suffix="%" /><Slide label="Rotation" value={o.rot} min={-180} max={180} onChange={(v) => edit(o.id, { rot: v }, 'rot')} suffix="°" /></>
  const key = looks?.look?.key || { on: false, color: '#00d42a', tol: 40, soft: 15 }

  const panel = exp.open ? (
    <Section title="Export video">
      {job?.blob ? <>
        <video src={job.url} controls playsInline className="max-h-64 w-full rounded-lg bg-black" />
        <p className="text-sm text-muted">{job.blob.type.includes('mp4') ? 'MP4' : 'WebM'}, {formatBytes(job.blob.size)}</p>
        <div className="flex flex-wrap gap-2"><Btn variant="primary" onClick={() => downloadBlob(job.blob, job.name)}><Download size={15} />Download</Btn>{navigator.canShare?.({ files: [new File([job.blob], job.name, { type: job.blob.type })] }) && <Btn onClick={() => navigator.share({ files: [new File([job.blob], job.name, { type: job.blob.type })] }).catch(() => {})}>Share</Btn>}<Btn onClick={() => { URL.revokeObjectURL(job.url); setJob(null) }}>Export again</Btn></div>
      </> : job ? <div role="status">
        <div className="h-2 overflow-hidden rounded-full bg-soft"><div className="h-full bg-accent" style={{ width: `${job.pct * 100}%` }} /></div>
        <p className="mt-2 text-sm text-muted">{Math.round(job.pct * 100)}%{job.pct > 0.04 ? `, about ${clock(((Date.now() - job.started) / 1000 / job.pct) * (1 - job.pct)).replace(/\.\d$/, '')} left` : ''}. Keep this tab open.</p>
        <Btn className="mt-3" onClick={() => stop.current.abort()}><Square size={14} />Stop</Btn>
      </div> : <>
        <Field label="Size"><Select value={exp.short} onChange={(e) => setExp({ ...exp, short: +e.target.value })}>{[[480, 'small'], [720, 'HD'], [1080, 'Full HD'], [1440, '2K'], [2160, '4K']].map(([v, n]) => <option key={v} value={v}>{outputSize(p, v).join(' × ')} ({n})</option>)}</Select></Field>
        <Field label="Frames per second"><Select value={exp.fps} onChange={(e) => setExp({ ...exp, fps: +e.target.value })}>{[24, 25, 30, 50, 60].map((v) => <option key={v}>{v}</option>)}</Select></Field>
        <Field label="Quality"><Select value={exp.quality} onChange={(e) => setExp({ ...exp, quality: e.target.value })}><option value="small">Small file</option><option value="good">Good</option><option value="best">Best</option></Select></Field>
        {!canRender() && <p className="text-sm text-muted">This browser records the video while it plays, so exporting takes as long as the video.</p>}
        <Btn variant="primary" className="w-full" disabled={!len || !!busy} onClick={run}><Download size={15} />Export {clock(len)}</Btn>
        <div className="flex flex-wrap gap-2"><Btn size="sm" onClick={photo}><Camera size={14} />Save this frame</Btn>{p.over.some((o) => o.type === 'text') && <Btn size="sm" onClick={() => downloadBlob(new Blob([srtOf(p)], { type: 'text/plain' }), 'subtitles.srt')}>Texts as .srt</Btn>}<Btn size="sm" onClick={close}>Close project</Btn></div>
      </>}
    </Section>
  ) : tool === 'media' ? <Section title="Media">
      <Btn variant="primary" className="w-full" onClick={() => addRef.current.click()}><Plus size={15} />Add videos, photos or music</Btn>
      <ul className="space-y-1">{spans.map((s) => <li key={s.clip.id}><button type="button" onClick={() => { setSel(s.clip.id); seek(s.start + s.over) }} className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg border p-1.5 text-left text-[13px] ${s.clip.id === sel ? 'border-accent bg-accent/10' : 'border-line'}`}><img alt="" src={assets.current[s.clip.asset]?.thumbs?.[0]} className="h-9 w-14 shrink-0 rounded object-cover" /><span className="min-w-0 flex-1 truncate font-semibold">{s.clip.name}</span><span className="font-mono text-[12px] text-muted">{clock(clipDur(s.clip))}</span></button></li>)}</ul>
      <p className="text-[13px] text-muted">Drag clips on the timeline to reorder them. Drag their blue ends to trim.</p>
    </Section>
    : tool === 'edit' ? <Section title={over ? 'Overlay' : sound ? 'Sound' : 'Clip'}>
      <div className="grid grid-cols-2 gap-2"><Btn size="sm" onClick={split}><Scissors size={14} />Split</Btn><Btn size="sm" onClick={remove}><Trash2 size={14} />Delete</Btn><Btn size="sm" onClick={duplicate}><CopyPlus size={14} />Duplicate</Btn><Btn size="sm" disabled={!!busy} onClick={freeze}><Snowflake size={14} />Freeze</Btn></div>
      {(item || target) ? ((o) => <>
        {o.type !== 'text' && (o.kind !== 'image') && <>{speed(o)}{volume(o)}</>}
        {clip || (!item && target) ? o.kind === 'image' ? <Slide label="Length" value={+clipDur(o).toFixed(1)} min={0.2} max={30} step={0.1} zero={4} onChange={(v) => edit(o.id, { out: v }, 'ln')} suffix=" s" /> : null : timing(o)}
        {o.type !== 'text' && fades(o, 'start' in o ? o.end - o.start : clipDur(o))}
      </>)(item || target) : pickOne}
    </Section>
    : tool === 'frame' ? (target ? <Section title="Position">
      <div className="flex flex-wrap gap-1.5"><Chip on={target.fit === 'contain'} onClick={() => edit(target.id, { fit: 'contain' })}>Fit</Chip><Chip on={target.fit === 'cover'} onClick={() => edit(target.id, { fit: 'cover' })}>Fill</Chip><Chip onClick={() => edit(target.id, { x: 0, y: 0, zoom: 100, rot: 0, crop: [0, 0, 0, 0] })}>Reset</Chip>
        <IconBtn label="Turn right" onClick={() => edit(target.id, (c) => ({ rot: c.rot >= 180 ? c.rot - 270 : c.rot + 90 }))}><RotateCw size={16} /></IconBtn><IconBtn label="Flip left to right" onClick={() => edit(target.id, (c) => ({ flipX: !c.flipX }))}><FlipHorizontal2 size={16} /></IconBtn><IconBtn label="Flip top to bottom" onClick={() => edit(target.id, (c) => ({ flipY: !c.flipY }))}><FlipVertical2 size={16} /></IconBtn></div>
      <Slide label="Zoom" value={target.zoom} min={20} max={400} zero={100} onChange={(v) => edit(target.id, { zoom: v }, 'zoom')} suffix="%" />
      <Slide label="Rotation" value={target.rot} min={-180} max={180} onChange={(v) => edit(target.id, { rot: v }, 'rot')} suffix="°" />
      {['top', 'right', 'bottom', 'left'].map((n, i) => <Slide key={n} label={`Crop ${n}`} value={target.crop[i]} max={45} onChange={(v) => edit(target.id, (c) => ({ crop: c.crop.map((q, j) => (j === i ? v : q)) }), `crop${i}`)} suffix="%" />)}
      <p className="text-[13px] text-muted">Drag the picture to move it.</p>
    </Section> : pickOne)
    : tool === 'adjust' ? (looks ? <><AdjustPanel look={looks.look} onChange={(l, tag) => edit(looks.id, { look: l }, tag && `look-${tag}`)} />{p.clips.length > 1 && !over && <Btn size="sm" onClick={() => { change((d) => ({ ...d, clips: d.clips.map((c) => ({ ...c, look: looks.look })) })); toast('Applied to every clip') }}>Use on every clip</Btn>}</> : pickOne)
    : tool === 'filter' ? (looks ? <><FilterGrid look={looks.look} source={thumb} fx={fx.current} onChange={(l, tag) => edit(looks.id, { look: l }, tag)} />{p.clips.length > 1 && !over && <Btn size="sm" onClick={() => { change((d) => ({ ...d, clips: d.clips.map((c) => ({ ...c, look: looks.look })) })); toast('Applied to every clip') }}>Use on every clip</Btn>}</> : pickOne)
    : tool === 'trans' ? (target ? ((i) => <>
      <Section title="Transition into this clip">{i > 0 ? <>
        <div className="flex flex-wrap gap-1.5">{TRANSITIONS.map(([id, n]) => <Chip key={id} on={target.trans.type === id} onClick={() => { edit(target.id, (c) => ({ trans: { ...c.trans, type: id } })); if (id !== 'none') { setTimeout(() => { const s = spansOf(hist.live.current.now.clips)[i]; seek(Math.max(0, s.start - 0.5)); player.current?.play() }, 60) } }}>{n}</Chip>)}</div>
        {target.trans.type !== 'none' && <><Slide label="Length" value={target.trans.dur} min={0.1} max={2} step={0.1} zero={0.6} onChange={(v) => edit(target.id, (c) => ({ trans: { ...c.trans, dur: v } }), 'tr')} suffix=" s" /><Btn size="sm" onClick={() => change((d) => ({ ...d, clips: d.clips.map((c, j) => (j ? { ...c, trans: target.trans } : c)) }))}>Use between all clips</Btn></>}
      </> : <p className="text-sm text-muted">{p.clips.length > 1 ? 'This is the first clip. Select a later one to choose how it comes in.' : 'Add a second clip, or split this one, to use transitions.'}</p>}</Section>
      <Section title="Motion"><div className="flex flex-wrap gap-1.5">{MOTIONS.map(([id, n]) => <Chip key={id} on={target.motion === id} onClick={() => edit(target.id, { motion: id })}>{n}</Chip>)}</div></Section>
    </>)(p.clips.indexOf(target)) : pickOne)
    : tool === 'text' ? <>
      <Btn variant={over?.type === 'text' ? 'ghost' : 'primary'} className="w-full" onClick={() => { const at = Math.min(t, Math.max(0, len - 0.5)), o = makeText(p, at, { size: Math.min(p.w, p.h) * 0.09 }); change((d) => ({ ...d, over: [...d.over, o] })); setSel(o.id); if (at !== t) seek(at) }}><Type size={15} />Add text here</Btn>
      {over?.type === 'text' ? <><TextPanel item={over} W={p.w} onChange={(q, tag) => edit(over.id, q, tag)} />{anims(over)}<Section title="Timing">{timing(over)}{place(over)}</Section></>
        : <Section title="Subtitles"><Btn size="sm" onClick={() => srtRef.current.click()}>Import .srt file</Btn><p className="text-[13px] text-muted">Tap a text on the picture or timeline to edit it.</p></Section>}
    </>
    : tool === 'over' ? <>
      <Btn variant={over?.type === 'media' ? 'ghost' : 'primary'} className="w-full" onClick={() => overRef.current.click()}><ImagePlus size={15} />Add video or image on top</Btn>
      {over?.type === 'media' ? <>
        <Section title="Overlay"><div className="flex flex-wrap gap-1.5"><Chip onClick={() => { const k = Math.min(p.w / over.w, p.h / over.h); edit(over.id, { w: over.w * k, h: over.h * k, x: p.w / 2, y: p.h / 2, rot: 0 }) }}>Fill the frame</Chip><IconBtn label="Flip left to right" onClick={() => edit(over.id, { flipX: !over.flipX })}><FlipHorizontal2 size={16} /></IconBtn></div>{place(over)}<Slide label="Round corners" value={over.round} onChange={(v) => edit(over.id, { round: v }, 'round')} />{over.kind === 'video' && volume(over)}{timing(over)}</Section>
        <Section title="Green screen"><Toggle checked={key.on} onChange={(v) => edit(over.id, { look: { ...over.look, key: { ...key, on: v } } })}>Remove a background color</Toggle>{key.on && <><Swatch label="Color to remove" value={key.color} onChange={(v) => edit(over.id, { look: { ...over.look, key: { ...key, color: v } } }, 'kc')} /><Slide label="Range" value={key.tol} zero={40} onChange={(v) => edit(over.id, { look: { ...over.look, key: { ...key, tol: v } } }, 'kt')} /><Slide label="Soft edge" value={key.soft} zero={15} onChange={(v) => edit(over.id, { look: { ...over.look, key: { ...key, soft: v } } }, 'ks')} /></>}</Section>
        {anims(over)}</> : <p className="text-[13px] text-muted">Use this for picture in picture, logos, stickers and green-screen clips.</p>}
    </>
    : tool === 'audio' ? <>
      <Section title="Audio"><Btn variant={sound ? 'ghost' : 'primary'} className="w-full" onClick={() => soundRef.current.click()}><Music size={15} />Add music or sound</Btn>
        <Btn className="w-full" onClick={record}>{rec ? <><Square size={14} />Stop recording</> : <><Mic size={15} />Record a voice-over</>}</Btn>{rec && <p className="animate-pulse text-sm" role="status">Recording from the playhead…</p>}
        {p.clips.some((c) => c.kind === 'video') && <Toggle checked={p.clips.every((c) => c.kind === 'image' || !c.volume)} onChange={(v) => change((d) => ({ ...d, clips: d.clips.map((c) => ({ ...c, volume: v ? 0 : 100 })) }))}>Mute the sound of all clips</Toggle>}</Section>
      {sound ? <Section title={<span className="flex min-w-0 items-center gap-2"><AudioLines size={16} className="shrink-0" /><span className="truncate">{sound.name}</span></span>}>{volume(sound)}{fades(sound, sound.end - sound.start)}{speed(sound)}{timing(sound)}</Section> : clip?.kind === 'video' ? <Section title="Sound of this clip">{volume(clip)}{fades(clip, clipDur(clip))}</Section> : null}
    </>
    : <Section title="Canvas">
      <div className="flex flex-wrap gap-1.5">{ASPECTS.map(([n, w, h]) => <Chip key={n} on={p.w === w && p.h === h} onClick={() => change((d) => setAspect(d, w, h))}>{n}</Chip>)}</div>
      <p className="text-[13px] text-muted">9:16 for Reels and Shorts, 16:9 for YouTube, 4:5 for the Instagram feed.</p>
      <Toggle checked={p.bg.type === 'blur'} onChange={(v) => change((d) => ({ ...d, bg: { ...d.bg, type: v ? 'blur' : 'color', color: d.bg.color || '#000000' } }))}>Blurred copy behind the clip</Toggle>
      {p.bg.type === 'color' && <Swatch label="Background" value={p.bg.color} onChange={(v) => change((d) => ({ ...d, bg: { type: 'color', color: v } }), 'bg')} />}
      <Btn size="sm" onClick={() => change((d) => ({ ...d, clips: d.clips.map((c) => ({ ...c, fit: 'cover' })) }))}>Fill the frame with every clip</Btn>
    </Section>

  const box = over && visible(over) && state === 'pause' ? corners(over, overSize(over, p)).map(([x, y]) => [x * fit, y * fit]) : null
  const arm = over ? [Math.sin((over.rot * Math.PI) / 180) * 26, -Math.cos((over.rot * Math.PI) / 180) * 26] : null
  const stageView = (
    <div ref={holder} className="absolute inset-0 grid place-items-center overflow-hidden bg-soft">
      <div ref={stage} data-stage onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className={`relative select-none ${over || canMove ? 'touch-none' : ''}`} style={{ width: vw, height: vh, cursor: canMove ? 'move' : 'default' }}>
        <canvas ref={cv} width={cw} height={ch} className="absolute inset-0 h-full w-full bg-black" />
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          {box && <g fill="none" stroke="var(--accent)" strokeWidth="1.5"><polygon points={box.slice(0, 4).map((q) => q.join()).join(' ')} /><line x1={box[4][0]} y1={box[4][1]} x2={box[4][0] + arm[0]} y2={box[4][1] + arm[1]} /><circle cx={box[4][0] + arm[0]} cy={box[4][1] + arm[1]} r="6.5" fill="#fff" />{box.slice(0, 4).map((q, i) => <circle key={i} cx={q[0]} cy={q[1]} r="6.5" fill="#fff" />)}</g>}
          {guide.includes('x') && <line x1="50%" x2="50%" y1="0" y2="100%" stroke="#ff2d95" />}{guide.includes('y') && <line y1="50%" y2="50%" x1="0" x2="100%" stroke="#ff2d95" />}
        </svg>
      </div>
      {!len && <p className="absolute text-sm text-white">Add a clip to begin</p>}
      {(busy || err) && <div className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-[13px] shadow-lg" role={err ? 'alert' : 'status'}><span className={`min-w-0 ${err ? ERR : 'animate-pulse truncate'}`}>{err || busy}</span>{err && <button type="button" className="cursor-pointer font-semibold" onClick={() => setErr('')}>OK</button>}</div>}
    </div>
  )
  const pick = (ref, accept, fn, multiple = true) => <input ref={ref} type="file" accept={accept} multiple={multiple} hidden onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) fn(f) }} />
  return (
    <>
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) addMedia([...e.dataTransfer.files]) }}>
        <Shell tools={TOOLS} tool={exp.open ? '' : tool} setTool={(v) => { pickTool(v); if (job?.pct == null) setExp((e) => ({ ...e, open: false })) }} hist={hist} full={full} setFull={setFull} stage={stageView} panel={panel} bar={<>
          <IconBtn label="Add media" onClick={() => addRef.current.click()}><ImagePlus size={17} /></IconBtn><span className="flex-1" />
          <Btn size="sm" variant="primary" onClick={() => { if (job?.pct == null) setExp({ ...exp, open: !exp.open }) }}><Download size={15} />Export</Btn>
        </>} below={
          <div className="shrink-0 border-t border-line bg-surface">
            <div className="flex flex-wrap items-center gap-1 px-2 py-1.5">
              <IconBtn label="Back to the start" onClick={() => seek(0)}><SkipBack size={17} /></IconBtn>
              <IconBtn label={state === 'pause' ? 'Play' : 'Pause'} disabled={!len || job?.pct != null} onClick={toggle} className="!bg-accent !text-accent-ink">{state === 'pause' ? <Play size={17} /> : <Pause size={17} />}</IconBtn>
              <span className="px-1.5 font-mono text-[12.5px] tabular-nums" aria-label="Position">{clock(t)}<span className="text-muted"> / {clock(len)}</span></span>
              <span className="flex-1" />
              <IconBtn label="Split at the playhead (S)" onClick={split}><Scissors size={17} /></IconBtn><IconBtn label="Delete selected" disabled={!item} onClick={remove}><Trash2 size={17} /></IconBtn>
              <IconBtn label="Zoom the timeline out" onClick={() => setZ(Math.max(1, z / 1.5))}><ZoomOut size={17} /></IconBtn><IconBtn label="Zoom the timeline in" onClick={() => setZ(Math.min(400, z * 1.5))}><ZoomIn size={17} /></IconBtn>
              <button type="button" onClick={zoomFit} className="hidden cursor-pointer rounded-lg px-2 py-1.5 text-[12px] font-semibold hover:bg-soft @md:block">Fit</button>
            </div>
            <Timeline p={p} t={t} z={z} len={len} sel={sel} setSel={(id) => { setSel(id); if (id) { const o = p.over.find((q) => q.id === id); if (o && !['edit', 'adjust', 'filter'].includes(tool)) pickTool(o.type === 'text' ? 'text' : 'over'); else if (p.sounds.some((q) => q.id === id) && tool !== 'edit') pickTool('audio') } }} assets={assets.current} change={change} seek={seek} scrub={(on) => { if (on && state !== 'pause') player.current.pause() }} scroller={scroller} />
          </div>} />
      </div>
      {pick(addRef, 'video/*,image/*,audio/*', (f) => addMedia(f))}{pick(overRef, 'video/*,image/*', addOver)}{pick(soundRef, 'audio/*,video/*', (f) => addSound(f))}{pick(srtRef, '.srt', ([f]) => importSrt(f), false)}
      <p className="mt-3 text-[13px] text-muted">Projects up to 400 MB are kept in this browser until you close them. Shortcuts: Space play, S split, Delete remove, arrows step one frame, Ctrl Z undo.</p>
    </>
  )
}
