export const ctxAudio = () => new (window.AudioContext || window.webkitAudioContext)()
// decodeAudioData resamples to the AudioContext rate, so read the file's real rate first (WAV, FLAC, MP3, OGG, M4A) and decode at it.
export function sniffRate(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), tag = (o, t) => [...t].every((c, i) => u[o + i] === c.charCodeAt(0))
  try {
    if (tag(0, 'RIFF') && tag(8, 'WAVE')) return v.getUint32(24, true)
    if (tag(0, 'fLaC')) return (v.getUint32(18) >>> 12) & 0xfffff
    if (tag(0, 'OggS')) { const i = u.indexOf(1, 27); if (tag(28, '\x01vorbis')) return v.getUint32(40, true); if (tag(28, 'OpusHead')) return 48000; void i }
    let o = 0; if (tag(0, 'ID3')) o = 10 + (((u[6] & 127) << 21) | ((u[7] & 127) << 14) | ((u[8] & 127) << 7) | (u[9] & 127))
    for (let i = o; i < Math.min(u.length - 4, o + 4096); i++) if (u[i] === 0xff && (u[i + 1] & 0xe0) === 0xe0) { const ver = (u[i + 1] >> 3) & 3, sr = (u[i + 2] >> 2) & 3; if (ver !== 1 && sr !== 3 && ((u[i + 1] >> 1) & 3) !== 0) return [[11025, 12000, 8000], null, [22050, 24000, 16000], [44100, 48000, 32000]][ver][sr] }
    for (let i = 0; i < Math.min(u.length - 40, 65536); i++) if (tag(i, 'mp4a')) { const r = v.getUint16(i + 28); if (r >= 8000) return r }
  } catch {}
  return 0
}
export async function decode(file) {
  const data = await file.arrayBuffer(), r = sniffRate(data.slice(0, 70000))
  let c; try { c = r >= 8000 && r <= 96000 ? new (window.AudioContext || window.webkitAudioContext)({ sampleRate: r }) : ctxAudio() } catch { c = ctxAudio() }
  try { return await c.decodeAudioData(data) } finally { c.close?.() }
}
export function makeBuffer(ch, len, rate) { const c = ctxAudio(); const b = c.createBuffer(ch, len, rate); c.close?.(); return b }
export function slice(buf, s, e) {
  const a = Math.max(0, Math.floor(s * buf.sampleRate)), z = Math.min(buf.length, Math.floor(e * buf.sampleRate)), out = makeBuffer(buf.numberOfChannels, Math.max(1, z - a), buf.sampleRate)
  for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(a, z), c)
  return out
}
export function mapSamples(buf, fn) { const out = makeBuffer(buf.numberOfChannels, buf.length, buf.sampleRate); for (let c = 0; c < buf.numberOfChannels; c++) { const src = buf.getChannelData(c), dst = out.getChannelData(c); for (let i = 0; i < src.length; i++) dst[i] = fn(src[i], i, c) } return out }
export function peakRms(buf) { let pk = 0, sum = 0, n = 0; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; sum += d[i] * d[i]; n++ } } return { peak: pk, rms: Math.sqrt(sum / (n || 1)) } }
export const db = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) + ' dBFS' : '−∞')
export function encodeWav(buf) {
  const ch = buf.numberOfChannels, len = buf.length, bytes = len * ch * 2, v = new DataView(new ArrayBuffer(44 + bytes)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, bytes, true)
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c)); let o = 44
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2 }
  return new Blob([v.buffer], { type: 'audio/wav' })
}
export function drawWave(canvas, buf, { color = '#2b4bff', bg = null, start, end } = {}) {
  const x = canvas.getContext('2d'), w = canvas.width, h = canvas.height, d = buf.getChannelData(0), step = Math.max(1, Math.floor(d.length / w))
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h) } else x.clearRect(0, 0, w, h)
  x.fillStyle = color
  for (let i = 0; i < w; i++) { let mn = 1, mx = -1; for (let j = 0; j < step; j++) { const s = d[i * step + j] || 0; if (s < mn) mn = s; if (s > mx) mx = s } x.fillRect(i, ((1 + mn) * h) / 2, 1, Math.max(1, ((mx - mn) * h) / 2)) }
  if (start != null) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, (start / buf.duration) * w, h); x.fillRect((end / buf.duration) * w, 0, w, h) }
}
export function spectrogram(buf, canvas, maxSec = 60) {
  const N = 1024, hop = 512, rate = buf.sampleRate, d = buf.getChannelData(0), total = Math.min(d.length, Math.floor(maxSec * rate)), frames = Math.max(1, Math.floor((total - N) / hop))
  const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)))
  const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] } } for (let len = 2; len <= n; len <<= 1) { const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t } } } }
  canvas.width = Math.min(frames, 1400); canvas.height = 320
  const x = canvas.getContext('2d'), img = x.createImageData(canvas.width, 320), bins = N / 2, sum = new Float64Array(bins), colOf = (v) => { const t = Math.max(0, Math.min(1, (v + 100) / 100)); return [Math.min(255, t * 2.2 * 255), Math.max(0, Math.min(255, (t - 0.4) * 2.5 * 255)), Math.max(0, Math.min(255, (t < 0.5 ? t * 3 : 1.5 - t) * 255))] }
  for (let fx = 0; fx < canvas.width; fx++) {
    const f = Math.floor((fx / canvas.width) * frames), re = new Float64Array(N), im = new Float64Array(N)
    for (let i = 0; i < N; i++) re[i] = (d[f * hop + i] || 0) * win[i]
    fft(re, im)
    for (let k = 1; k < bins; k++) sum[k] += Math.hypot(re[k], im[k])
    for (let y = 0; y < 320; y++) { const bin = Math.min(bins - 1, Math.floor(((319 - y) / 320) ** 1.6 * bins)), mag = Math.hypot(re[bin], im[bin]) / N * 4, v = 20 * Math.log10(mag + 1e-9); const [r, g, b] = colOf(v), p = (y * canvas.width + fx) * 4; img.data[p] = r; img.data[p + 1] = g; img.data[p + 2] = b; img.data[p + 3] = 255 }
  }
  x.putImageData(img, 0, 0)
  let best = 1; for (let i = 2; i < bins; i++) if (sum[i] > sum[best]) best = i
  return { dominant: (best * rate) / N, nyquist: rate / 2 }
}
