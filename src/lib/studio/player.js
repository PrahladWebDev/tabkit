// Live preview. Pictures come from muted <video> elements, sound from the mixer, and the audio clock keeps them together.
import { createMixer, RATE } from './sound.js'
import { drawFrame, total, videosAt } from './video.js'

const BLOCK = RATE / 2
export function createPlayer({ canvas, assets, fx, get, onTime, onState }) {
  const els = new Map() // item id -> { el, asset, used }
  const x = canvas.getContext('2d', { alpha: false })
  let t = 0, playing = false, ctx = null, out = null, base = 0, from = 0, run = 0, raf = 0, hold = null, dead = false, tap = null
  let nodes = []

  const elementFor = (item) => {
    let e = els.get(item.id)
    if (e && e.asset !== item.asset) { drop(item.id); e = null }
    if (!e) {
      const el = document.createElement('video')
      el.muted = true; el.playsInline = true; el.preload = 'auto'; el.src = assets[item.asset].url
      el.addEventListener('seeked', () => { if (!playing) draw() }); el.addEventListener('loadeddata', () => { if (!playing) draw() })
      e = { el, asset: item.asset }; els.set(item.id, e)
    }
    e.used = performance.now()
    return e.el
  }
  const drop = (id) => { const e = els.get(id); if (e) { e.el.pause(); e.el.removeAttribute('src'); e.el.load(); els.delete(id) } }
  const sync = () => {
    const p = get(), need = videosAt(p, t, playing ? 1.5 : 0)
    for (const { item, at, on } of need) {
      const el = elementFor(item), off = at - el.currentTime
      if (playing && on) {
        if (Math.abs(off) > 0.3 && !el.seeking) el.currentTime = at + 0.05
        el.playbackRate = Math.min(16, Math.max(0.0625, item.speed * (el.seeking ? 1 : 1 + Math.max(-0.08, Math.min(0.08, off)))))
        if (el.paused) el.play().catch(() => {})
      } else {
        if (!el.paused) el.pause()
        if (Math.abs(off) > 0.02 && !el.seeking) el.currentTime = at
      }
    }
    const live = new Set(need.map((n) => n.item.id))
    for (const [id, e] of els) if (!live.has(id)) { if (!e.el.paused) e.el.pause(); if (els.size > 5 && performance.now() - e.used > 800) drop(id) }
  }
  const frameOf = (item) => { const a = assets[item.asset]; if (!a) return null; if (a.kind === 'image') return a.canvas; const e = els.get(item.id)?.el; return e && e.readyState >= 2 ? e : a.poster || null }
  const draw = () => { if (!dead) drawFrame(x, canvas.width, canvas.height, get(), Math.min(t, Math.max(0, total(get()) - 0.001)), frameOf, fx, playing ? null : hold) }
  const silence = () => { nodes.forEach((n) => { try { n.stop() } catch { /* already over */ } }); nodes = [] }

  const loop = () => {
    if (!playing) return
    t = from + Math.max(0, ctx.currentTime - base)
    const end = total(get())
    if (t >= end) { t = end; stop(); onTime(t); onState('end'); return }
    sync(); draw(); onTime(t)
    raf = requestAnimationFrame(loop)
  }
  const feed = async (me, mixer, first) => {
    let at = base, block = first
    while (run === me && at - base + from < total(get())) {
      const b = ctx.createBuffer(2, BLOCK, RATE); b.copyToChannel(block[0], 0); b.copyToChannel(block[1], 1)
      const n = ctx.createBufferSource(); n.buffer = b; n.connect(out); n.start(at); nodes.push(n); n.onended = () => { nodes = nodes.filter((q) => q !== n) }
      at += BLOCK / RATE
      block = await mixer.next(BLOCK)
      while (run === me && at - ctx.currentTime > 1.5) await new Promise((r) => setTimeout(r, 100))
    }
    mixer.close()
  }
  const play = async () => {
    if (playing) return
    const me = ++run
    ctx ||= new (window.AudioContext || window.webkitAudioContext)({ sampleRate: RATE })
    if (!out) { out = ctx.createGain(); out.connect(ctx.destination) }
    const ok = ctx.resume()
    if (t >= total(get()) - 0.05) t = 0
    sync(); onState('wait')
    const mixer = createMixer(get(), assets, t), first = await mixer.next(BLOCK).catch(() => [new Float32Array(BLOCK), new Float32Array(BLOCK)])
    // Give the pictures a moment to get ready, so the start is not choppy.
    const limit = performance.now() + 1500
    while (run === me && performance.now() < limit && videosAt(get(), t).some(({ item }) => { const e = elementFor(item); return e.readyState < 3 || e.seeking })) await new Promise((r) => setTimeout(r, 30))
    await ok
    if (run !== me) { mixer.close(); return }
    playing = true; from = t; base = ctx.currentTime + 0.06; onState('play')
    feed(me, mixer, first).catch(() => {}); loop()
  }
  const stop = () => { run++; playing = false; cancelAnimationFrame(raf); silence(); els.forEach((e) => e.el.pause()) }
  const pause = () => { const was = playing; stop(); if (was) { sync(); draw() } onState('pause') }
  return {
    play, pause, draw,
    get time() { return t }, get playing() { return playing },
    seek(v) { const was = playing; if (was) stop(); t = Math.max(0, Math.min(total(get()), v)); onTime(t); if (was) play(); else { sync(); draw() } },
    // After an edit: redraw, and restart the sound from here when it is running.
    refresh(sound) { if (playing) { if (sound) { stop(); play() } } else { t = Math.min(t, total(get())); sync(); draw() } },
    setHold(id) { hold = id },
    // For browsers without a video encoder: the sound of the preview as a stream to record
    tapAudio() { ctx ||= new (window.AudioContext || window.webkitAudioContext)({ sampleRate: RATE }); if (!out) { out = ctx.createGain(); out.connect(ctx.destination) } tap ||= ctx.createMediaStreamDestination(); out.connect(tap); return tap.stream },
    close() { dead = true; stop(); [...els.keys()].forEach(drop); ctx?.close() },
  }
}
