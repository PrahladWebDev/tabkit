// Saves a Video Studio project as MP4 (or WebM where the browser cannot make MP4), frame by frame, faster than playing it.
import { AudioSample, AudioSampleSource, BufferTarget, CanvasSink, CanvasSource, Mp4OutputFormat, Output, WebMOutputFormat, canEncodeAudio, getFirstEncodableVideoCodec } from 'mediabunny'
import { loadFont } from './draw.js'
import { createMixer, inputOf, RATE } from './sound.js'
import { drawFrame, soundItems, spansOf, total } from './video.js'

const even = (n) => Math.max(2, Math.round(n / 2) * 2)
export const outputSize = (p, short) => { const k = short / Math.min(p.w, p.h); return [even(p.w * k), even(p.h * k)] }
export const canRender = () => 'VideoEncoder' in window

// Exact frames of one item, in order. Falls back to a <video> element when the file cannot be decoded directly.
async function frames(asset, times, limit) {
  try {
    const track = await inputOf(asset.file).getPrimaryVideoTrack()
    if (track && 'VideoDecoder' in window && (await track.canDecode())) {
      const k = Math.min(1, limit / Math.max(asset.w, asset.h))
      const it = new CanvasSink(track, { poolSize: 2, ...(k < 1 ? { width: even(asset.w * k), height: even(asset.h * k), fit: 'fill' } : {}) }).canvasesAtTimestamps(times)
      let last = asset.poster
      return { next: async () => { const r = await it.next(); if (!r.done && r.value) last = r.value.canvas; return last }, close: () => it.return() }
    }
  } catch { /* use the element below */ }
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = asset.url
  await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('unreadable')) })
  let i = 0
  return {
    next: async () => { const at = Math.min(times[i++], v.duration - 0.03); if (Math.abs(v.currentTime - at) > 0.001) { const done = new Promise((r) => { v.onseeked = r; setTimeout(r, 4000) }); v.currentTime = at; await done } return v },
    close: () => { v.removeAttribute('src'); v.load() },
  }
}

export async function renderVideo(p, assets, fx, { short, fps, quality, onProgress, signal }) {
  const [W, H] = outputSize(p, short), end = total(p), count = Math.max(1, Math.round(end * fps))
  await Promise.all(p.over.filter((o) => o.type === 'text').map(loadFont))
  const bitrate = Math.round(W * H * fps * { small: 0.045, good: 0.09, best: 0.16 }[quality] + 3e5)
  let codec = await getFirstEncodableVideoCodec(['avc'], { width: W, height: H, bitrate })
  const mp4 = !!codec
  if (!codec) codec = await getFirstEncodableVideoCodec(['vp9', 'vp8'], { width: W, height: H, bitrate })
  if (!codec) throw Object.assign(new Error('no encoder'), { code: 'encoder' })
  const loud = soundItems(p).some((s) => assets[s.item.asset]?.sound)
  let voice = null
  if (loud) {
    if (mp4 && !(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: RATE, bitrate: 160000 }))) (await import('@mediabunny/aac-encoder')).registerAacEncoder()
    voice = mp4 ? 'aac' : 'opus'
  }
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H
  const x = canvas.getContext('2d', { alpha: false })
  const out = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target: new BufferTarget() })
  const video = new CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2 }); out.addVideoTrack(video, { frameRate: fps })
  const audio = voice && new AudioSampleSource({ codec: voice, bitrate: 160000 }); if (audio) out.addAudioTrack(audio)
  const mixer = audio && createMixer(p, assets, 0)
  // Which source times each item will be asked for
  const plan = new Map(), clips = spansOf(p.clips)
  for (const [item, start, stop] of [...clips.map((s) => [s.clip, s.start, s.end]), ...p.over.filter((o) => o.type === 'media').map((o) => [o, o.start, Math.min(o.end, end)])]) {
    if (item.kind !== 'video') continue
    const a = Math.max(0, Math.ceil((start - 1e-6) * fps)), z = Math.min(count - 1, Math.ceil(stop * fps) - 1), times = []
    for (let f = a; f <= z; f++) times.push(Math.max(item.in, Math.min(item.in + (f / fps - start) * item.speed, assets[item.asset].dur - 0.001)))
    plan.set(item.id, { item, a, z, times })
  }
  const open = new Map(), now = new Map()
  try {
    await out.start()
    const total48 = Math.round(end * RATE)
    let done = 0
    for (let f = 0; f < count; f++) {
      if (signal.aborted) throw Object.assign(new Error('stopped'), { code: 'stopped' })
      const t = f / fps
      for (const [id, q] of plan) {
        if (f < q.a || f > q.z) { if (open.has(id) && f > q.z) { open.get(id).close(); open.delete(id); now.delete(id) } continue }
        if (!open.has(id)) open.set(id, await frames(assets[q.item.asset], q.times, Math.max(W, H) * 1.5))
        now.set(id, await open.get(id).next())
      }
      drawFrame(x, W, H, p, t, (item) => (item.kind === 'image' ? assets[item.asset].canvas : now.get(item.id)), fx)
      await video.add(t, 1 / fps)
      while (audio && done < total48 && done / RATE <= t + 0.5) {
        const n = Math.min(RATE / 2, total48 - done), [l, r] = await mixer.next(n), data = new Float32Array(n * 2); data.set(l); data.set(r, n)
        const s = new AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: RATE, timestamp: done / RATE }); await audio.add(s); s.close(); done += n
      }
      if (f % 5 === 0) { onProgress((f + 1) / count); await new Promise((r) => setTimeout(r)) }
    }
    await out.finalize()
    return new Blob([out.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' })
  } catch (e) { if (out.state !== 'finalized') await out.cancel().catch(() => {}); throw e } finally { mixer?.close(); open.forEach((o) => o.close()) }
}

// Plays the project once and records it, for browsers that cannot encode frame by frame.
export async function recordVideo(player, canvas, len, { onProgress, signal, quality }) {
  const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t))
  if (!type) throw Object.assign(new Error('no encoder'), { code: 'encoder' })
  const stream = canvas.captureStream(30); player.tapAudio().getAudioTracks().forEach((t) => stream.addTrack(t))
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: { small: 2e6, good: 5e6, best: 1e7 }[quality] }), parts = []
  rec.ondataavailable = (e) => e.data.size && parts.push(e.data)
  player.pause(); player.seek(0); await player.play(); rec.start(1000)
  while (player.playing && !signal.aborted) { onProgress(player.time / len); await new Promise((r) => setTimeout(r, 200)) }
  player.pause()
  await new Promise((r) => { rec.onstop = r; rec.stop() }); stream.getVideoTracks().forEach((t) => t.stop())
  if (signal.aborted) throw Object.assign(new Error('stopped'), { code: 'stopped' })
  return new Blob(parts, { type: type.split(';')[0] })
}
