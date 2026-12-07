import { useState } from 'react'
import { StandardFonts, degrees, rgb } from 'pdf-lib'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Range, Select, Toggle } from '../components/UI.jsx'
import { hexToRgb, loadLib, pdfOk, winAnsi } from '../lib/pdf.js'
import { baseName, downloadBlob, formatBytes } from '../lib/utils.js'

export default function PdfStamp({ mode = 'watermark' }) {
  const [file, setFile] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const [o, setO] = useState({ text: 'CONFIDENTIAL', size: 64, opacity: 20, color: '#c92a2a', rot: 45, tile: false, fmt: 'Page {n} of {total}', pos: 'bc', start: 1, skip: false, fsize: 10 })
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  const go = async () => {
    setBusy(true); setErr('')
    try {
      const doc = await loadLib(file), font = await doc.embedFont(StandardFonts.HelveticaBold), pages = doc.getPages(), col = rgb(...hexToRgb(o.color))
      pages.forEach((p, i) => {
        const { width: w, height: h } = p.getSize()
        if (mode === 'watermark') {
          const t = winAnsi(o.text) || ' ', fs = +o.size, tw = font.widthOfTextAtSize(t, fs), a = (+o.rot * Math.PI) / 180
          const put = (cx, cy) => p.drawText(t, { x: cx - (tw / 2) * Math.cos(a) + (fs / 3) * Math.sin(a), y: cy - (tw / 2) * Math.sin(a) - (fs / 3) * Math.cos(a), size: fs, font, color: col, opacity: o.opacity / 100, rotate: degrees(+o.rot) })
          if (o.tile) { const gx = tw + fs * 2, gy = fs * 4; for (let x = -w; x < w * 2; x += gx) for (let y = -h; y < h * 2; y += gy) if (x > -gx && x < w + gx && y > -gy && y < h + gy) put(x, y) } else put(w / 2, h / 2)
        } else {
          if (o.skip && i === 0) return
          const t = winAnsi(o.fmt.replace('{n}', i + +o.start - (o.skip ? 1 : 0)).replace('{total}', pages.length - (o.skip ? 1 : 0))), fs = +o.fsize, tw = font.widthOfTextAtSize(t, fs), m = 28
          const x = o.pos.endsWith('l') ? m : o.pos.endsWith('r') ? w - tw - m : (w - tw) / 2, y = o.pos.startsWith('b') ? m - fs / 2 : h - m - fs / 2
          p.drawText(t, { x, y, size: fs, font, color: rgb(0.2, 0.2, 0.2) })
        }
      })
      downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), `${baseName(file.name)}-${mode === 'watermark' ? 'watermarked' : 'numbered'}.pdf`)
    } catch { setErr('Could not process this PDF. It may be damaged or password-protected.') }
    setBusy(false)
  }
  if (!file) return <Dropzone accept={pdfOk} onFiles={([f]) => setFile(f)} title="Drop a PDF here" />
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)}</span></span><Btn size="sm" onClick={() => setFile(null)}>Choose another</Btn></div>
      {mode === 'watermark' ? (
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <Field label="Watermark text" className="sm:col-span-2"><Input value={o.text} onChange={(e) => set('text', e.target.value)} /></Field>
          <Range label="Text size" value={o.size} onChange={(v) => set('size', v)} min={12} max={160} /><Range label="Opacity" value={o.opacity} onChange={(v) => set('opacity', v)} min={5} max={100} suffix="%" />
          <Range label="Angle" value={o.rot} onChange={(v) => set('rot', v)} min={-90} max={90} suffix="°" /><Field label="Color"><input type="color" className="h-10 w-full" value={o.color} onChange={(e) => set('color', e.target.value)} /></Field>
          <Toggle checked={o.tile} onChange={(v) => set('tile', v)}>Repeat across the page</Toggle>
        </div>
      ) : (
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <Field label="Format ({n} = page, {total} = pages)"><Input value={o.fmt} onChange={(e) => set('fmt', e.target.value)} /></Field>
          <Field label="Position"><Select value={o.pos} onChange={(e) => set('pos', e.target.value)}>{[['bc', 'Bottom center'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tc', 'Top center'], ['tr', 'Top right'], ['tl', 'Top left']].map(([a, b]) => <option key={a} value={a}>{b}</option>)}</Select></Field>
          <Field label="Start numbering at"><Input type="number" value={o.start} onChange={(e) => set('start', e.target.value)} /></Field><Range label="Font size" value={o.fsize} onChange={(v) => set('fsize', v)} min={7} max={24} />
          <Toggle checked={o.skip} onChange={(v) => set('skip', v)}>Leave the first page (cover) unnumbered</Toggle>
        </div>
      )}
      {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
      <Btn variant="primary" disabled={busy} onClick={go}><Download size={15} />{busy ? 'Working…' : mode === 'watermark' ? 'Add watermark and download' : 'Add page numbers and download'}</Btn>
      <p className="text-[13px] text-muted">Only Latin characters are supported in the text (the PDF base fonts have no others).</p>
    </div>
  )
}
