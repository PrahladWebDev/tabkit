import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Download } from 'lucide-react'
import { Btn, Field, Range, Select, Textarea } from '../components/UI.jsx'
import { downloadBlob } from '../lib/utils.js'

export default function QrGenerator() {
  const [text, setText] = useState('https://example.com')
  const [size, setSize] = useState(512)
  const [fg, setFg] = useState('#0e1726')
  const [bg, setBg] = useState('#ffffff')
  const [ec, setEc] = useState('M')
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')
  const opts = { width: size, margin: 2, errorCorrectionLevel: ec, color: { dark: fg, light: bg } }
  useEffect(() => {
    if (!text) { setUrl(''); setErr(''); return }
    QRCode.toDataURL(text, opts).then((u) => { setUrl(u); setErr('') }).catch(() => { setUrl(''); setErr('That text is too long to fit in a QR code. Shorten it or lower the error correction.') })
  }, [text, size, fg, bg, ec])
  const png = async () => downloadBlob(await (await fetch(url)).blob(), 'qr-code.png')
  const svg = async () => downloadBlob(new Blob([await QRCode.toString(text, { ...opts, type: 'svg' })], { type: 'image/svg+xml' }), 'qr-code.svg')
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <Field label="Text or link"><Textarea className="h-28 w-full !font-sans !text-[15px]" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://… or any text, Wi-Fi string, phone number" /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Range label="Size" value={size} onChange={setSize} min={128} max={1024} step={32} suffix="px" />
          <Field label="Error correction"><Select value={ec} onChange={(e) => setEc(e.target.value)}><option value="L">Low (7%)</option><option value="M">Medium (15%)</option><option value="Q">Quartile (25%)</option><option value="H">High (30%)</option></Select></Field>
        </div>
        <div className="flex gap-5">
          <label className="flex items-center gap-2 text-sm font-semibold">Dots <input type="color" className="h-10 w-12" value={fg} onChange={(e) => setFg(e.target.value)} /></label>
          <label className="flex items-center gap-2 text-sm font-semibold">Background <input type="color" className="h-10 w-12" value={bg} onChange={(e) => setBg(e.target.value)} /></label>
        </div>
        <p className="text-[13px] text-muted">Keep strong contrast between dots and background, with dark dots on a light background, or phones may not scan it.</p>
      </div>
      <div className="flex flex-col items-center gap-3">
        <div className="grid aspect-square w-full max-w-72 place-items-center rounded-2xl border border-line bg-soft p-3">
          {url ? <img src={url} alt="QR code preview" className="w-full rounded-lg" /> : <span className="px-4 text-center text-sm text-muted">{err || 'Your QR code appears here.'}</span>}
        </div>
        <div className="flex gap-2"><Btn variant="primary" disabled={!url} onClick={png}><Download size={15} />PNG</Btn><Btn disabled={!url} onClick={svg}><Download size={15} />SVG</Btn></div>
      </div>
    </div>
  )
}
