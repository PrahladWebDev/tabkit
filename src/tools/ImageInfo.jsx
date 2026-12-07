import { useState } from 'react'
import { Btn, Dropzone, Stat } from '../components/UI.jsx'
import { readExif } from '../lib/exif.js'
import { formatBytes } from '../lib/utils.js'

export default function ImageInfo() {
  const [info, setInfo] = useState(null)
  const [err, setErr] = useState('')
  const load = async ([f]) => {
    try {
      const url = URL.createObjectURL(f), img = new Image()
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
      const exif = f.type === 'image/jpeg' ? readExif(await f.arrayBuffer()) : null
      const g = (a, b) => (b ? g(b, a % b) : a), d = g(img.naturalWidth, img.naturalHeight)
      setInfo({ f, url, w: img.naturalWidth, h: img.naturalHeight, ratio: `${img.naturalWidth / d}:${img.naturalHeight / d}`, exif }); setErr('')
    } catch { setErr('This file could not be read as an image.') }
  }
  if (!info) return <div className="space-y-3"><Dropzone accept="image/*" onFiles={load} title="Drop an image to inspect it" hint="JPG shows camera and GPS data" />{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}</div>
  const { f, w, h, ratio, exif } = info
  const rows = exif ? Object.entries(exif.tags) : []
  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
        <img src={info.url} alt="" className="max-h-56 w-full rounded-xl border border-line bg-soft object-contain" />
        <div className="grid grid-cols-2 content-start gap-3">
          <Stat label="Dimensions" value={`${w}×${h}`} /><Stat label="Aspect ratio" value={ratio} />
          <Stat label="File size" value={formatBytes(f.size)} /><Stat label="Megapixels" value={(w * h / 1e6).toFixed(1)} />
          <div className="col-span-2 truncate rounded-xl bg-soft px-4 py-3 text-sm"><span className="text-muted">Name / type: </span>{f.name} · {f.type || 'unknown'}</div>
        </div>
      </div>
      {exif ? (
        <>
          {exif.gps && <div className="rounded-xl border border-[#e8890c]/50 bg-[#e8890c]/10 px-4 py-3 text-sm"><b>This photo contains GPS location data:</b> {exif.gps.lat.toFixed(5)}, {exif.gps.lon.toFixed(5)}. Anyone you send the original to can see where it was taken. Use “Remove Photo Metadata” before sharing.</div>}
          {rows.length > 0 ? <dl className="divide-y divide-line rounded-xl border border-line bg-surface">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-4 py-2.5"><dt className="text-sm text-muted">{k}</dt><dd className="break-all text-right font-mono text-[13px]">{String(v)}</dd></div>)}</dl> : <p className="text-sm text-muted">EXIF block found, but with no common tags.</p>}
        </>
      ) : <p className="text-sm text-muted">{f.type === 'image/jpeg' ? 'No EXIF data in this JPEG.' : 'EXIF metadata is only read from JPEG files.'}</p>}
      <Btn onClick={() => setInfo(null)}>Choose another image</Btn>
    </div>
  )
}
