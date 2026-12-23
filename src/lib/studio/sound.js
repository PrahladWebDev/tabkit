// Sound for Video Studio. One mixer feeds both the preview and the export, so they always sound the same.
import { AudioBufferSink, BlobSource, Input, ALL_FORMATS } from 'mediabunny'
import { gainAt, soundItems } from './video.js'

export const RATE = 48000
const inputs = new WeakMap() // File -> Promise<Input>
export function inputOf(file) {
  if (!inputs.has(file)) inputs.set(file, new Input({ source: new BlobSource(file), formats: ALL_FORMATS }))
  return inputs.get(file)
}
const whole = new WeakMap()
// For browsers that cannot decode in pieces: the browser decodes the entire file at once.
function decodeWhole(file) {
  if (!whole.has(file)) whole.set(file, file.arrayBuffer().then((b) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(b)).catch(() => null))
  return whole.get(file)
}
async function* pieces(file, from) {
  let track = null
  try { track = await inputOf(file).getPrimaryAudioTrack(); if (track && !(await track.canDecode())) track = undefined } catch { track = undefined }
  if (track === null) return
  if (track) { for await (const p of new AudioBufferSink(track).buffers(Math.max(0, from))) yield { buffer: p.buffer, at: p.timestamp }; return }
  const buffer = await decodeWhole(file)
  if (buffer) yield { buffer, at: 0 }
}
export async function soundInfo(file) {
  try { const i = inputOf(file), t = await i.getPrimaryAudioTrack(); if (t && (await t.canDecode())) return { has: true, dur: await i.computeDuration() }; if (!t) return { has: false } } catch { /* try the browser's own decoder */ }
  const b = await decodeWhole(file)
  return b ? { has: true, dur: b.duration } : { has: false }
}
// Loudness 20 times a second, for the waveform
export async function peaksOf(file, dur) {
  const out = new Float32Array(Math.ceil(dur * 20))
  for await (const { buffer: b, at } of pieces(file, 0)) {
    const d = b.getChannelData(0), step = 8
    for (let i = 0; i < d.length; i += step) { const k = Math.floor((at + i / b.sampleRate) * 20), v = Math.abs(d[i]); if (v > out[k]) out[k] = v }
  }
  return out
}

// Reads one item's sound as stereo 48 kHz, in order.
function source(file, from) {
  const it = pieces(file, from)
  let cur = null, pos = from, over = false // pos: time in the file
  return {
    async read(n) {
      const L = new Float32Array(n), R = new Float32Array(n)
      for (let i = 0; i < n;) {
        if (!cur || pos >= cur.at + cur.buffer.duration - 1e-6) {
          if (over) break
          const r = await it.next()
          if (r.done) { over = true; cur = null; break }
          cur = r.value; continue
        }
        const { buffer: b, at } = cur
        if (pos < at) { const skip = Math.min(n - i, Math.max(1, Math.round((at - pos) * RATE))); i += skip; pos += skip / RATE; continue }
        const l = b.getChannelData(0), r = b.numberOfChannels > 1 ? b.getChannelData(1) : l, k = b.sampleRate / RATE
        let p = (pos - at) * b.sampleRate
        const start = i
        for (; i < n && p < l.length; i++, p += k) { const a = Math.floor(p), f = p - a, q = a + 1 < l.length ? a + 1 : a; L[i] = l[a] + (l[q] - l[a]) * f; R[i] = r[a] + (r[q] - r[a]) * f }
        pos += Math.max(1, i - start) / RATE
      }
      return [L, R]
    },
    close: () => it.return?.(),
  }
}
// Plays faster or slower without changing the pitch: overlapping grains, each moved a little to line up with the last.
function stretched(src, speed) {
  if (Math.abs(speed - 1) < 0.001) return src
  const N = 2048, H = N / 2, S = 480
  let buf = [new Float32Array(0), new Float32Array(0)], base = 0, want = 0, last = null, out = [[], []], ready = 0
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N))
  let tail = [new Float32Array(H), new Float32Array(H)]
  const fill = async (to) => { // make sure samples up to `to` are there
    const need = to - base - buf[0].length
    if (need <= 0) return
    const more = await src.read(Math.max(need, 8192))
    buf = buf.map((b, c) => { const j = new Float32Array(b.length + more[c].length); j.set(b); j.set(more[c], b.length); return j })
  }
  const grain = async () => {
    await fill(Math.ceil(want) + N + S * 2 + H)
    let at = Math.max(base, Math.round(want))
    if (last !== null) {
      const goal = last + H - base, d = buf[0]; let best = -Infinity
      const lo = Math.max(0, at - S - base), hi = at + S - base
      for (let p = lo; p <= hi; p += 4) { let c = 0, e = 1e-6; for (let i = 0; i < H; i += 8) { c += d[p + i] * d[goal + i]; e += d[p + i] * d[p + i] } c /= Math.sqrt(e); if (c > best) { best = c; at = p + base } }
    }
    const o = at - base
    for (let c = 0; c < 2; c++) {
      const s = new Float32Array(H), next = new Float32Array(H)
      for (let i = 0; i < H; i++) { s[i] = tail[c][i] + buf[c][o + i] * (last === null ? 1 : win[i]); next[i] = buf[c][o + H + i] * win[H + i] }
      tail[c] = next; out[c].push(s)
    }
    ready += H; last = at; want += H * speed
    const drop = Math.min(last, Math.floor(want) - S) - base - 16
    if (drop > 65536) { buf = buf.map((b) => b.slice(drop)); base += drop }
  }
  let off = 0
  return {
    async read(n) {
      while (ready < n) await grain()
      const res = [new Float32Array(n), new Float32Array(n)]
      let i = 0
      while (i < n) { const a = out[0][0], m = Math.min(n - i, a.length - off); for (let c = 0; c < 2; c++) res[c].set(out[c][0].subarray(off, off + m), i); i += m; off += m; if (off === a.length) { out[0].shift(); out[1].shift(); off = 0 } }
      ready -= n
      return res
    },
    close: src.close,
  }
}

// Mixes the whole project from time t0 on. next(n) returns the following n samples as [left, right].
export function createMixer(project, assets, t0) {
  const items = soundItems(project).filter((s) => s.end > t0 && assets[s.item.asset]?.sound), readers = new Map()
  let pos = Math.round(t0 * RATE)
  return {
    async next(n) {
      const L = new Float32Array(n), R = new Float32Array(n), a = pos, b = pos + n
      for (const s of items) {
        const s0 = Math.round(s.start * RATE), s1 = Math.round(s.end * RATE), from = Math.max(a, s0), to = Math.min(b, s1)
        if (to <= from) { if (a >= s1 && readers.has(s)) { readers.get(s).close(); readers.delete(s) } continue }
        if (!readers.has(s)) readers.set(s, stretched(source(assets[s.item.asset].file, (s.item.in || 0) + (from / RATE - s.start) * s.speed), s.speed))
        const [l, r] = await readers.get(s).read(to - from), o = from - a
        let g = gainAt(s, from / RATE)
        for (let i = 0; i < l.length; i += 128) { // the volume glides between points, so there are no clicks
          const end = Math.min(l.length, i + 128), g2 = gainAt(s, (from + end) / RATE), d = (g2 - g) / (end - i)
          for (let j = i; j < end; j++, g += d) { L[o + j] += l[j] * g; R[o + j] += r[j] * g }
          g = g2
        }
      }
      for (const c of [L, R]) for (let i = 0; i < n; i++) { const v = c[i]; if (v > 0.9 || v < -0.9) c[i] = Math.sign(v) * (0.9 + 0.1 * Math.tanh((Math.abs(v) - 0.9) * 10)) } // soft limit instead of harsh clipping
      pos = b
      return [L, R]
    },
    close() { readers.forEach((r) => r.close()); readers.clear() },
  }
}
