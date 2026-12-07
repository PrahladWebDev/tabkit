import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Range, Select, Toggle } from '../components/UI.jsx'
import { MODES } from '../lib/imagefx.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export default function ImageFx({ mode, suffix = 'edited', defaults = {} }) {
  const cfg = MODES[mode]
  const [file, setFile] = useState(null)
  const [bmp, setBmp] = useState(null)
  const [o, setO] = useState(() => ({ ...Object.fromEntries(cfg.controls.map((c) => [c.key, c.def])), ...defaults }))
  const [fmt, setFmt] = useState('image/png')
  const [q, setQ] = useState(92)
  const [err, setErr] = useState('')
  const [size, setSize] = useState(null)
  const canvas = useRef(null)
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  const png = cfg.forcePng || (mode === 'rotate' && o.transparent)

  useEffect(() => {
    if (!file) return
    let live = true
    createImageBitmap(file).then((b) => { if (live) { setBmp(b); setErr('') } }).catch(() => setErr('This image could not be read.'))
    return () => { live = false }
  }, [file])

  useEffect(() => {
    if (!bmp) return
    const t = setTimeout(() => {
      try {
        const out = cfg.render(bmp, o), pv = canvas.current
        pv.width = out.width; pv.height = out.height
        pv.getContext('2d').clearRect(0, 0, out.width, out.height); pv.getContext('2d').drawImage(out, 0, 0)
        setSize([out.width, out.height]); setErr('')
      } catch (e) { setErr(e.message) }
    }, 60)
    return () => clearTimeout(t)
  }, [bmp, o, cfg])

  const visible = useMemo(() => (cfg.show ? cfg.show(o) : null), [cfg, o])
  const save = () => {
    const type = png ? 'image/png' : fmt
    const src = canvas.current
    let out = src
    if (type === 'image/jpeg') { out = document.createElement('canvas'); out.width = src.width; out.height = src.height; const x = out.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, out.width, out.height); x.drawImage(src, 0, 0) }
    out.toBlob((b) => b ? downloadBlob(b, `${baseName(file.name)}-${suffix}.${EXT[b.type] || 'png'}`) : setErr('This browser cannot export that format.'), type, q / 100)
  }
  if (!file) return <Dropzone accept="image/*" onFiles={([f]) => setFile(f)} title="Drop an image here" hint="JPG, PNG, WebP, GIF. Paste works too" />

  return (
    <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="space-y-4">
        {cfg.controls.filter((c) => !visible || visible.includes(c.key)).map((c) => (
          c.type === 'range' ? <Range key={c.key} label={c.label} value={o[c.key]} onChange={(v) => set(c.key, v)} min={c.min} max={c.max} step={c.step} suffix={c.suffix} />
          : c.type === 'select' ? <Field key={c.key} label={c.label}><Select value={o[c.key]} onChange={(e) => set(c.key, e.target.value)}>{c.choices.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</Select></Field>
          : c.type === 'color' ? <Field key={c.key} label={c.label}><input type="color" className="h-10 w-full" value={o[c.key]} onChange={(e) => set(c.key, e.target.value)} /></Field>
          : c.type === 'toggle' ? <Toggle key={c.key} checked={!!o[c.key]} onChange={(v) => set(c.key, v)}>{c.label}</Toggle>
          : <Field key={c.key} label={c.label}><Input value={o[c.key]} onChange={(e) => set(c.key, e.target.value)} /></Field>
        ))}
        {!png && (
          <div className="grid grid-cols-2 gap-3 border-t border-line pt-4">
            <Field label="Save as"><Select value={fmt} onChange={(e) => setFmt(e.target.value)}><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></Select></Field>
            {fmt !== 'image/png' && <Range label="Quality" value={q} onChange={setQ} min={30} max={100} suffix="%" />}
          </div>
        )}
        <div className="flex gap-2">
          <Btn variant="primary" className="flex-1" onClick={save}><Download size={15} />Download</Btn>
          <Btn onClick={() => { setFile(null); setBmp(null) }}><X size={15} />New</Btn>
        </div>
      </div>
      <div>
        <div className="grid place-items-center overflow-auto rounded-xl border border-line bg-[repeating-conic-gradient(var(--soft)_0%_25%,transparent_0%_50%)] [background-size:16px_16px] p-2">
          <canvas ref={canvas} className="max-h-[70vh] max-w-full object-contain" style={{ width: 'auto', height: 'auto' }} />
        </div>
        <p className="mt-2 text-[13px] text-muted">{size ? `${size[0]}×${size[1]} px` : ''} {file && `· original ${formatBytes(file.size)}`}</p>
        {err && <p className="mt-2 text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
      </div>
    </div>
  )
}
