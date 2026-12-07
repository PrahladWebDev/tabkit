import { useEffect, useState } from 'react'
import JSZip from 'jszip'
import { Download, X } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Range, Select, Seg } from '../components/UI.jsx'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const DEFAULTS = {
  compress: { quality: 75, format: 'image/webp', maxW: '' },
  convert: { quality: 90, format: 'image/webp' },
  resize: { quality: 92, format: 'same', by: 'pixels', w: '1280', h: '', percent: 50 },
  strip: { quality: 95, format: 'same' },
}

async function run(file, mode, o) {
  const bmp = await createImageBitmap(file)
  let w = bmp.width, h = bmp.height
  if (mode === 'resize') {
    if (o.by === 'percent') { w = Math.round((w * o.percent) / 100); h = Math.round((h * o.percent) / 100) }
    else {
      const rw = +o.w || 0, rh = +o.h || 0
      if (rw && rh) { w = rw; h = rh } else if (rw) { h = Math.round((h * rw) / w); w = rw } else if (rh) { w = Math.round((w * rh) / h); h = rh }
    }
  } else if (mode === 'compress' && +o.maxW && w > +o.maxW) { h = Math.round((h * +o.maxW) / w); w = +o.maxW }
  const c = document.createElement('canvas')
  c.width = Math.max(1, w); c.height = Math.max(1, h)
  const type = o.format === 'same' ? (EXT[file.type] ? file.type : 'image/png') : o.format
  const ctx = c.getContext('2d')
  if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height) }
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, c.width, c.height)
  const blob = await new Promise((r) => c.toBlob(r, type, o.quality / 100))
  if (!blob) throw new Error('This browser cannot export that format.')
  const tag = { compress: '-compressed', resize: `-${c.width}x${c.height}`, strip: '-clean', convert: '' }[mode]
  return { blob, url: URL.createObjectURL(blob), w: c.width, h: c.height, name: `${baseName(file.name)}${tag}.${EXT[blob.type] || EXT[type]}` }
}

export default function ImageTool({ mode = 'compress' }) {
  const [files, setFiles] = useState([])
  const [o, setO] = useState(DEFAULTS[mode])
  const [res, setRes] = useState([])
  const set = (k, v) => setO((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    if (!files.length) { setRes([]); return }
    let live = true, made = []
    const t = setTimeout(async () => {
      const out = []
      for (const f of files) {
        try { const r = await run(f, mode, o); made.push(r.url); out.push({ f, r }) } catch (e) { out.push({ f, err: e.message || 'Could not read this image.' }) }
        if (!live) return
      }
      setRes(out)
    }, 250)
    return () => { live = false; clearTimeout(t); setTimeout(() => made.forEach(URL.revokeObjectURL), 1500) }
  }, [files, o, mode])

  const ok = res.filter((x) => x.r)
  const zipAll = async () => {
    const z = new JSZip(); ok.forEach((x) => z.file(x.r.name, x.r.blob))
    downloadBlob(await z.generateAsync({ type: 'blob' }), `${mode}-images.zip`)
  }
  const showQ = o.format !== 'image/png' && !(o.format === 'same' && files.every((f) => f.type === 'image/png'))
  const before = ok.reduce((s, x) => s + x.f.size, 0), after = ok.reduce((s, x) => s + x.r.blob.size, 0)

  return (
    <div className="space-y-5">
      {!files.length ? (
        <Dropzone accept="image/*" multiple onFiles={setFiles} title="Drop images here" hint="JPG, PNG, WebP, GIF, BMP. Paste works too" />
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-4 rounded-xl bg-soft p-4">
            {(mode === 'compress' || mode === 'convert' || mode === 'resize' || mode === 'strip') && (
              <Field label={mode === 'convert' ? 'Convert to' : 'Output format'} className="w-48">
                <Select value={o.format} onChange={(e) => set('format', e.target.value)}>
                  {mode !== 'convert' && <option value="same">Keep original format</option>}
                  <option value="image/webp">WebP{mode === 'compress' ? ' (smallest)' : ''}</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option>
                </Select>
              </Field>
            )}
            {showQ && <div className="w-56"><Range label="Quality" value={o.quality} onChange={(v) => set('quality', v)} min={10} max={100} suffix="%" /></div>}
            {mode === 'compress' && <Field label="Max width (optional)" className="w-40"><Input type="number" placeholder="e.g. 1920" value={o.maxW} onChange={(e) => set('maxW', e.target.value)} /></Field>}
            {mode === 'resize' && (
              <>
                <Seg value={o.by} onChange={(v) => set('by', v)} options={[['pixels', 'Pixels'], ['percent', 'Percent']]} />
                {o.by === 'percent'
                  ? <div className="w-48"><Range label="Scale" value={o.percent} onChange={(v) => set('percent', v)} min={5} max={200} suffix="%" /></div>
                  : <>
                      <Field label="Width" className="w-28"><Input type="number" value={o.w} onChange={(e) => set('w', e.target.value)} /></Field>
                      <Field label="Height" className="w-28"><Input type="number" placeholder="auto" value={o.h} onChange={(e) => set('h', e.target.value)} /></Field>
                    </>}
              </>
            )}
            <div className="ml-auto flex gap-2">
              <Btn size="sm" onClick={() => setFiles([])}><X size={14} />Start over</Btn>
              {ok.length > 1 && <Btn variant="primary" size="sm" onClick={zipAll}><Download size={14} />Download all (ZIP)</Btn>}
            </div>
          </div>
          {mode === 'compress' && files.some((f) => f.type === 'image/png') && o.format === 'same' && <p className="text-[13px] text-muted">PNG is lossless, so the quality slider cannot shrink it. Choose WebP or JPEG for much smaller files.</p>}
          {mode === 'compress' && ok.length > 0 && <p className="text-sm font-semibold">{formatBytes(before)} → {formatBytes(after)} <span className={after <= before ? 'text-[#2f9e44]' : 'text-[#e03131]'}>({after <= before ? '−' : '+'}{Math.abs(Math.round((1 - after / before) * 100))}%)</span></p>}
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {files.map((f, i) => {
              const x = res[i]
              return (
                <li key={f.name + i} className="flex items-center gap-3 p-3">
                  <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-soft">{x?.r ? <img src={x.r.url} alt="" className="h-full w-full object-cover" /> : <span className="text-xs text-muted">…</span>}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{x?.r?.name || f.name}</p>
                    <p className="text-[13px] text-muted">{x?.err ? <span className="text-[#e03131]">{x.err}</span> : x?.r ? `${x.r.w}×${x.r.h}, ${formatBytes(f.size)} → ${formatBytes(x.r.blob.size)}` : 'Processing…'}</p>
                  </div>
                  {x?.r && <Btn size="sm" onClick={() => downloadBlob(x.r.blob, x.r.name)}><Download size={14} />Save</Btn>}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
