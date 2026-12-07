import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, Pause, Play } from 'lucide-react'
import { Btn, Dropzone, Range, Stat, Toggle } from '../components/UI.jsx'
import { ctxAudio, db, decode, drawWave, encodeWav, mapSamples, peakRms, slice, spectrogram } from '../lib/audio.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const fmtT = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
const SUFFIX = { trim: 'trimmed', volume: 'volume', fade: 'faded', reverse: 'reversed', towav: '', extract: 'audio', mono: 'mono' }

export default function AudioTool({ mode = 'inspect', video = false }) {
  const [file, setFile] = useState(null), [buf, setBuf] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const [o, setO] = useState({ start: 0, end: 0, gain: 100, norm: false, fin: 1, fout: 2, color: '#2b4bff' })
  const [playing, setPlaying] = useState(false), [spec, setSpec] = useState(null)
  const cv = useRef(null), sp = useRef(null), src = useRef(null), actx = useRef(null)
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))

  const load = async ([f]) => {
    setBusy(true); setErr(''); stop()
    try { const b = await decode(f); setFile(f); setBuf(b); setO((p) => ({ ...p, start: 0, end: +b.duration.toFixed(2) })) }
    catch { setErr(video ? 'No audio track could be decoded from this file. Some video formats are not readable by your browser.' : 'This audio could not be decoded. Try MP3, WAV, M4A, OGG or FLAC.') }
    setBusy(false)
  }
  const stats = useMemo(() => (buf ? peakRms(buf) : null), [buf])
  const out = useMemo(() => {
    if (!buf) return null
    const a = mode === 'trim' || mode === 'towav' || mode === 'extract' ? slice(buf, +o.start, Math.max(+o.end, +o.start + 0.01)) : buf
    if (mode === 'volume') {
      let g = o.gain / 100; if (o.norm && stats.peak > 0) g = 0.98 / stats.peak
      return mapSamples(buf, (v) => Math.max(-1, Math.min(1, v * g)))
    }
    if (mode === 'fade') { const r = buf.sampleRate, n = buf.length, fi = Math.floor(+o.fin * r), fo = Math.floor(+o.fout * r); return mapSamples(buf, (v, i) => v * (fi && i < fi ? i / fi : 1) * (fo && i > n - fo ? (n - i) / fo : 1)) }
    if (mode === 'reverse') { const n = buf.length; return mapSamples(buf, (v, i, c) => buf.getChannelData(c)[n - 1 - i]) }
    if (mode === 'mono') { const n = buf.numberOfChannels; return mapSamples(buf, (v, i) => { let s = 0; for (let c = 0; c < n; c++) s += buf.getChannelData(c)[i]; return s / n }) }
    return a
  }, [buf, mode, o, stats])

  useEffect(() => { if (buf && cv.current && mode !== 'spectrogram') drawWave(cv.current, mode === 'trim' ? buf : out, { color: o.color, bg: mode === 'waveform' ? '#ffffff' : null, start: mode === 'trim' ? +o.start : undefined, end: mode === 'trim' ? +o.end : undefined }) }, [buf, out, mode, o.start, o.end, o.color])
  useEffect(() => { if (buf && mode === 'spectrogram' && sp.current) setSpec(spectrogram(buf, sp.current)) }, [buf, mode])
  useEffect(() => stop, [])

  function stop() { try { src.current?.stop() } catch {} src.current = null; actx.current?.close?.(); actx.current = null; setPlaying(false) }
  const play = () => { if (playing) return stop(); const c = ctxAudio(), s = c.createBufferSource(); s.buffer = out; s.connect(c.destination); s.onended = () => setPlaying(false); s.start(); src.current = s; actx.current = c; setPlaying(true) }
  const save = () => downloadBlob(encodeWav(out), `${baseName(file.name)}${SUFFIX[mode] ? '-' + SUFFIX[mode] : ''}.wav`)
  const png = () => { const t = mode === 'spectrogram' ? sp.current : cv.current; t.toBlob((b) => downloadBlob(b, `${baseName(file.name)}-${mode}.png`)) }

  if (!buf) return <div className="space-y-3"><Dropzone accept={video ? 'video/*,audio/*' : 'audio/*,video/mp4,video/webm'} onFiles={load} title={video ? 'Drop a video to extract its sound' : 'Drop an audio file here'} hint={busy ? 'Decoding…' : 'MP3, WAV, M4A, OGG, FLAC'} />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  const canExport = !['inspect', 'waveform', 'spectrogram'].includes(mode)
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)} · {fmtT(buf.duration)}</span></span><Btn size="sm" onClick={() => { stop(); setBuf(null) }}>Choose another</Btn></div>

      {mode === 'spectrogram' ? (
        <div><canvas ref={sp} className="h-56 w-full rounded-xl border border-line bg-black" />{spec && <p className="mt-2 text-sm text-muted">Time runs left to right, frequency bottom (0 Hz) to top ({Math.round(spec.nyquist)} Hz). Strongest pitch: about <b className="text-ink">{Math.round(spec.dominant)} Hz</b>.</p>}</div>
      ) : <canvas ref={cv} width="1200" height="220" className="h-44 w-full rounded-xl border border-line bg-surface" />}

      {mode === 'inspect' && stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Duration" value={fmtT(buf.duration)} /><Stat label="Sample rate" value={`${buf.sampleRate} Hz`} /><Stat label="Channels" value={buf.numberOfChannels === 1 ? 'Mono' : buf.numberOfChannels === 2 ? 'Stereo' : buf.numberOfChannels} /><Stat label="Avg bitrate" value={`${Math.round((file.size * 8) / buf.duration / 1000)} kbps`} /><Stat label="Peak level" value={db(stats.peak)} /><Stat label="RMS level" value={db(stats.rms)} /><Stat label="Samples" value={buf.length.toLocaleString('en-US')} /><Stat label="Type" value={file.type || 'unknown'} /></div>
      )}
      {mode === 'trim' && <div className="grid max-w-2xl gap-4 sm:grid-cols-2"><Range label="Start" value={o.start} onChange={(v) => set('start', Math.min(v, o.end - 0.05))} min={0} max={+buf.duration.toFixed(2)} step={0.05} suffix=" s" /><Range label="End" value={o.end} onChange={(v) => set('end', Math.max(v, +o.start + 0.05))} min={0} max={+buf.duration.toFixed(2)} step={0.05} suffix=" s" /></div>}
      {(mode === 'towav' || mode === 'extract') && <div className="grid max-w-2xl gap-4 sm:grid-cols-2"><Range label="Start (optional trim)" value={o.start} onChange={(v) => set('start', Math.min(v, o.end - 0.05))} min={0} max={+buf.duration.toFixed(2)} step={0.05} suffix=" s" /><Range label="End" value={o.end} onChange={(v) => set('end', Math.max(v, +o.start + 0.05))} min={0} max={+buf.duration.toFixed(2)} step={0.05} suffix=" s" /></div>}
      {mode === 'volume' && <div className="max-w-md space-y-3"><Range label="Volume" value={o.gain} onChange={(v) => set('gain', v)} min={0} max={400} suffix="%" /><Toggle checked={o.norm} onChange={(v) => set('norm', v)}>Normalize to the loudest safe level instead</Toggle><p className="text-[13px] text-muted">Above 100% can clip loud parts. Peak now: {db(stats.peak)}.</p></div>}
      {mode === 'fade' && <div className="grid max-w-2xl gap-4 sm:grid-cols-2"><Range label="Fade in" value={o.fin} onChange={(v) => set('fin', v)} min={0} max={Math.min(30, Math.floor(buf.duration / 2))} step={0.5} suffix=" s" /><Range label="Fade out" value={o.fout} onChange={(v) => set('fout', v)} min={0} max={Math.min(30, Math.floor(buf.duration / 2))} step={0.5} suffix=" s" /></div>}
      {mode === 'waveform' && <div className="flex items-center gap-3"><span className="text-sm text-muted">Wave color</span><input type="color" aria-label="Wave color" className="h-9 w-14" value={o.color} onChange={(e) => set('color', e.target.value)} /></div>}

      <div className="flex flex-wrap gap-2">
        {mode !== 'inspect' && mode !== 'waveform' && mode !== 'spectrogram' && <Btn onClick={play}>{playing ? <><Pause size={15} />Stop</> : <><Play size={15} />Preview</>}</Btn>}
        {canExport && <Btn variant="primary" onClick={save}><Download size={15} />Download WAV</Btn>}
        {(mode === 'waveform' || mode === 'spectrogram') && <Btn variant="primary" onClick={png}><Download size={15} />Download PNG</Btn>}
      </div>
      {canExport && <p className="text-[13px] text-muted">Output is uncompressed WAV, so it is larger than MP3. Quality is unchanged.</p>}
      {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
    </div>
  )
}
