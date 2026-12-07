import { useState } from 'react'
import JSZip from 'jszip'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Select, Input } from '../components/UI.jsx'
import { downloadBlob } from '../lib/utils.js'

const SIZES = [16, 32, 48, 64, 128, 180, 192, 256, 512]
const png = (bmp, n, bg) => new Promise((res) => {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, n, n) }
  const s = Math.min(bmp.width, bmp.height); x.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, n, n)
  c.toBlob(res, 'image/png')
})
async function ico(blobs) { // PNG-in-ICO
  const bufs = await Promise.all(blobs.map((b) => b.blob.arrayBuffer()))
  const head = new DataView(new ArrayBuffer(6 + 16 * bufs.length)); head.setUint16(2, 1, true); head.setUint16(4, bufs.length, true)
  let off = head.byteLength
  bufs.forEach((b, i) => { const p = 6 + i * 16, n = blobs[i].n; head.setUint8(p, n >= 256 ? 0 : n); head.setUint8(p + 1, n >= 256 ? 0 : n); head.setUint16(p + 4, 1, true); head.setUint16(p + 6, 32, true); head.setUint32(p + 8, b.byteLength, true); head.setUint32(p + 12, off, true); off += b.byteLength })
  return new Blob([head.buffer, ...bufs], { type: 'image/x-icon' })
}
export default function FaviconGen() {
  const [bmp, setBmp] = useState(null), [prev, setPrev] = useState([])
  const [bg, setBg] = useState('transparent'), [name, setName] = useState('My Site')
  const load = async ([f]) => { const b = await createImageBitmap(f); setBmp(b); setPrev(await Promise.all([16, 32, 64].map(async (n) => URL.createObjectURL(await png(b, n, null))))) }
  const go = async () => {
    const z = new JSZip(), fill = bg === 'transparent' ? null : bg
    const made = []
    for (const n of SIZES) { const blob = await png(bmp, n, fill); made.push({ n, blob }) }
    made.forEach(({ n, blob }) => z.file(n === 180 ? 'apple-touch-icon.png' : n === 192 ? 'android-chrome-192x192.png' : n === 512 ? 'android-chrome-512x512.png' : `favicon-${n}x${n}.png`, blob))
    z.file('favicon.ico', await ico(made.filter((m) => [16, 32, 48].includes(m.n))))
    z.file('site.webmanifest', JSON.stringify({ name, short_name: name, icons: [{ src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' }, { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' }], theme_color: '#ffffff', background_color: '#ffffff', display: 'standalone' }, null, 2))
    z.file('README.txt', `Put these files in your site root, then add to <head>:\n\n<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n<link rel="manifest" href="/site.webmanifest">\n`)
    downloadBlob(await z.generateAsync({ type: 'blob' }), 'favicons.zip')
  }
  if (!bmp) return <Dropzone accept="image/*" onFiles={load} title="Drop a logo or square image" hint="PNG or SVG-rendered images work best, at least 512×512" />
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-xl bg-soft p-4">{prev.map((u, i) => <img key={i} src={u} alt="" className="rounded border border-line bg-surface" style={{ width: [16, 32, 64][i], height: [16, 32, 64][i] }} />)}<span className="ml-2 text-sm text-muted">Preview at 16, 32 and 64 px. The image is centre-cropped to a square.</span></div>
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Background" className="w-48"><Select value={bg === 'transparent' ? 'transparent' : 'color'} onChange={(e) => setBg(e.target.value === 'transparent' ? 'transparent' : '#ffffff')}><option value="transparent">Transparent</option><option value="color">Solid color</option></Select></Field>
        {bg !== 'transparent' && <Field label="Color"><input type="color" className="h-10 w-20" value={bg} onChange={(e) => setBg(e.target.value)} /></Field>}
        <Field label="Site name (for manifest)" className="w-56"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      </div>
      <div className="flex gap-2"><Btn variant="primary" onClick={go}><Download size={15} />Download favicon pack (ZIP)</Btn><Btn onClick={() => setBmp(null)}>Choose another</Btn></div>
      <p className="text-[13px] text-muted">Includes favicon.ico, PNGs from 16 to 512 px, apple-touch-icon, a web manifest and a paste-in HTML snippet.</p>
    </div>
  )
}
