import { useState } from 'react'
import jsQR from 'jsqr'
import { Btn, CopyBtn, Dropzone } from '../components/UI.jsx'

export default function QrReader() {
  const [res, setRes] = useState(null), [url, setUrl] = useState('')
  const load = async ([f]) => {
    const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k)
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, c.width, c.height)
    const d = x.getImageData(0, 0, c.width, c.height), code = jsQR(d.data, d.width, d.height, { inversionAttempts: 'attemptBoth' })
    setUrl(URL.createObjectURL(f)); setRes(code ? { ok: true, text: code.data } : { ok: false })
  }
  return (
    <div className="space-y-5">
      {!res ? <Dropzone accept="image/*" onFiles={load} title="Drop a picture with a QR code" hint="screenshots and photos work. Paste too" /> : (
        <div className="grid gap-5 sm:grid-cols-[220px_1fr]">
          <img src={url} alt="" className="max-h-64 rounded-xl border border-line object-contain" />
          <div className="space-y-3">
            {res.ok ? (<><div className="label">Decoded text</div><div className="break-all rounded-xl bg-soft p-4 font-mono text-sm">{res.text}</div>
              <div className="flex gap-2"><CopyBtn text={res.text} label="Copy" variant="primary" size="md" />{/^https?:\/\//.test(res.text) && <a className="btn btn-ghost" href={res.text} target="_blank" rel="noopener noreferrer">Open link</a>}</div>
              {/^https?:\/\//.test(res.text) && <p className="text-[13px] text-muted">Check the address before opening. QR codes are a common way to hide phishing links.</p>}</>) : <p className="text-sm">No QR code was found. Try a sharper, closer or larger picture.</p>}
            <Btn onClick={() => setRes(null)}>Scan another</Btn>
          </div>
        </div>
      )}
    </div>
  )
}
