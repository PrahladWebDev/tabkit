import { useEffect, useMemo, useRef, useState } from 'react'
import JSZip from 'jszip'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Range, Select, Stat, Toggle } from '../components/UI.jsx'
import { encodeGif } from '../lib/gif.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const fmtT = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
const seek = (v, t) => new Promise((res) => { const h = () => { v.removeEventListener('seeked', h); res() }; v.addEventListener('seeked', h); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.05)) })
const toBlob = (c, type = 'image/png', q) => new Promise((r) => c.toBlob(r, type, q))

export default function VideoTool({ mode = 'info' }) {
  const [file, setFile] = useState(null), [url, setUrl] = useState(''), [meta, setMeta] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState('')
  const [o, setO] = useState({ t: 0, every: 5, start: 0, dur: 4, fps: 8, w: 400, dither: true, cols: 4, rows: 3 })
  const [res, setRes] = useState(null)
  const vid = useRef(null), cv = useRef(null)
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  const r = useMemo(() => (res ? URL.createObjectURL(res.blob) : null), [res])

  const load = ([f]) => { setFile(f); setUrl(URL.createObjectURL(f)); setMeta(null); setRes(null); setErr('') }
  const onMeta = () => { const v = vid.current; setMeta({ w: v.videoWidth, h: v.videoHeight, d: v.duration }); setO((p) => ({ ...p, dur: Math.min(4, v.duration), w: Math.min(400, v.videoWidth) })) }
  useEffect(() => { if (meta && mode === 'frames') seek(vid.current, +o.t).then(() => { const c = cv.current; c.width = meta.w; c.height = meta.h; c.getContext('2d').drawImage(vid.current, 0, 0) }) }, [o.t, meta, mode])
  useEffect(() => { if (meta && mode === 'info') seek(vid.current, meta.d / 2).then(() => { const c = cv.current; c.width = meta.w; c.height = meta.h; c.getContext('2d').drawImage(vid.current, 0, 0) }) }, [meta, mode])

  const grab = async (t, w) => { await seek(vid.current, t); const k = w ? w / meta.w : 1, c = document.createElement('canvas'); c.width = Math.round(meta.w * k); c.height = Math.round(meta.h * k); c.getContext('2d').drawImage(vid.current, 0, 0, c.width, c.height); return c }
  const run = async () => {
    setRes(null); setErr('')
    try {
      if (mode === 'frames') {
        const n = Math.min(120, Math.floor(meta.d / Math.max(0.1, +o.every)) + 1), z = new JSZip()
        for (let i = 0; i < n; i++) { setBusy(`Frame ${i + 1} of ${n}…`); z.file(`${baseName(file.name)}-${String(i + 1).padStart(3, '0')}.png`, await toBlob(await grab(i * +o.every))) }
        downloadBlob(await z.generateAsync({ type: 'blob' }), `${baseName(file.name)}-frames.zip`)
      } else if (mode === 'thumbs') {
        const n = +o.cols * +o.rows, tw = 320, th = Math.round((tw * meta.h) / meta.w), sheet = document.createElement('canvas'); sheet.width = tw * o.cols; sheet.height = th * o.rows; const x = sheet.getContext('2d'); x.fillStyle = '#111'; x.fillRect(0, 0, sheet.width, sheet.height)
        for (let i = 0; i < n; i++) { setBusy(`Thumbnail ${i + 1} of ${n}…`); const t = (meta.d * (i + 0.5)) / n, c = await grab(t, tw); const px = (i % o.cols) * tw, py = Math.floor(i / o.cols) * th; x.drawImage(c, px, py); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(px + 4, py + th - 22, 56, 18); x.fillStyle = '#fff'; x.font = '12px system-ui'; x.fillText(fmtT(t), px + 8, py + th - 9) }
        setRes({ type: 'image', blob: await toBlob(sheet), name: `${baseName(file.name)}-thumbnails.png` })
      } else if (mode === 'gif') {
        const w = Math.min(+o.w, meta.w), h = Math.round((w * meta.h) / meta.w), frames = [], n = Math.max(1, Math.round(+o.dur * +o.fps))
        for (let i = 0; i < n; i++) { setBusy(`Frame ${i + 1} of ${n}…`); const c = await grab(+o.start + i / +o.fps, w), x = c.getContext('2d'); frames.push(x.getImageData(0, 0, c.width, c.height)) }
        setBusy('Encoding GIF…'); await new Promise((r) => setTimeout(r, 30))
        const bytes = encodeGif(frames, w, h, 1000 / +o.fps, { dither: o.dither }); setRes({ type: 'gif', blob: new Blob([bytes], { type: 'image/gif' }), name: `${baseName(file.name)}.gif` })
      }
    } catch (e) { setErr('Something went wrong reading frames from this video: ' + e.message) }
    setBusy('')
  }
  if (!file) return <Dropzone accept="video/*" onFiles={load} title="Drop a video here" hint="MP4, WebM and MOV that your browser can play" />
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)}</span></span><Btn size="sm" onClick={() => { setFile(null); setRes(null) }}>Choose another</Btn></div>
      <video ref={vid} src={url} onLoadedMetadata={onMeta} onError={() => setErr('Your browser cannot play this video format.')} muted playsInline preload="auto" className={mode === 'info' || mode === 'frames' ? 'hidden' : 'max-h-64 rounded-xl bg-black'} controls={mode !== 'info' && mode !== 'frames'} />
      {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
      {meta && (<>
        {mode === 'info' && <><div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Stat label="Duration" value={fmtT(meta.d)} /><Stat label="Resolution" value={`${meta.w}×${meta.h}`} /><Stat label="Avg bitrate" value={`${Math.round((file.size * 8) / meta.d / 1000)} kbps`} /><Stat label="Type" value={file.type || 'unknown'} /></div><div><div className="label">Frame from the middle</div><canvas ref={cv} className="max-h-72 max-w-full rounded-xl border border-line" /></div></>}
        {mode === 'frames' && <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div><canvas ref={cv} className="max-h-[50vh] max-w-full rounded-xl border border-line" /><div className="mt-3 max-w-lg"><Range label="Time" value={o.t} onChange={(v) => set('t', v)} min={0} max={+meta.d.toFixed(2)} step={0.1} suffix=" s" /></div><Btn className="mt-3" onClick={() => cv.current.toBlob((b) => downloadBlob(b, `${baseName(file.name)}-${(+o.t).toFixed(1)}s.png`))}><Download size={15} />Save this frame</Btn></div>
          <div className="space-y-3 rounded-xl border border-line bg-surface p-4"><Field label="Or save a frame every (seconds)"><Input type="number" min="0.1" step="0.1" value={o.every} onChange={(e) => set('every', e.target.value)} /></Field><Btn variant="primary" className="w-full" disabled={!!busy} onClick={run}>{busy || 'Download frames (ZIP)'}</Btn><p className="text-[13px] text-muted">Up to 120 frames per run.</p></div></div>}
        {mode === 'thumbs' && <div className="flex flex-wrap items-end gap-3"><Field label="Columns" className="w-28"><Select value={o.cols} onChange={(e) => set('cols', +e.target.value)}>{[2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</Select></Field><Field label="Rows" className="w-28"><Select value={o.rows} onChange={(e) => set('rows', +e.target.value)}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</Select></Field><Btn variant="primary" disabled={!!busy} onClick={run}>{busy || 'Make contact sheet'}</Btn></div>}
        {mode === 'gif' && <div className="grid max-w-2xl gap-4 sm:grid-cols-2"><Range label="Start" value={o.start} onChange={(v) => set('start', v)} min={0} max={Math.max(0, +(meta.d - 0.5).toFixed(1))} step={0.1} suffix=" s" /><Range label="Length" value={o.dur} onChange={(v) => set('dur', v)} min={0.5} max={Math.min(15, Math.floor(meta.d))} step={0.5} suffix=" s" /><Range label="Frames per second" value={o.fps} onChange={(v) => set('fps', v)} min={4} max={15} /><Range label="Width" value={o.w} onChange={(v) => set('w', v)} min={120} max={Math.min(640, meta.w)} step={10} suffix=" px" /><Toggle checked={o.dither} onChange={(v) => set('dither', v)}>Dither (smoother gradients, larger file)</Toggle><Btn variant="primary" disabled={!!busy} onClick={run}>{busy || 'Make GIF'}</Btn></div>}
        {res && <div className="space-y-3"><img src={r} alt="Result" className="max-h-[50vh] max-w-full rounded-xl border border-line" /><div className="flex items-center gap-3"><Btn variant="primary" onClick={() => downloadBlob(res.blob, res.name)}><Download size={15} />Download ({formatBytes(res.blob.size)})</Btn></div></div>}
      </>)}
    </div>
  )
}
