import { useState } from 'react'
import JSZip from 'jszip'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input } from '../components/UI.jsx'
import { baseName, downloadBlob } from '../lib/utils.js'

export default function ImageSplit() {
  const [file, setFile] = useState(null), [bmp, setBmp] = useState(null), [url, setUrl] = useState('')
  const [r, setR] = useState('3'), [c, setC] = useState('3'), [busy, setBusy] = useState(false)
  const rows = Math.min(10, Math.max(1, +r || 1)), cols = Math.min(10, Math.max(1, +c || 1))
  const load = async ([f]) => { setFile(f); setBmp(await createImageBitmap(f)); setUrl(URL.createObjectURL(f)) }
  const go = async () => {
    setBusy(true); const z = new JSZip(), tw = Math.floor(bmp.width / cols), th = Math.floor(bmp.height / rows)
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const cv = document.createElement('canvas'); cv.width = tw; cv.height = th; cv.getContext('2d').drawImage(bmp, j * tw, i * th, tw, th, 0, 0, tw, th)
      z.file(`${baseName(file.name)}-${i * cols + j + 1}.png`, await new Promise((res) => cv.toBlob(res)))
    }
    downloadBlob(await z.generateAsync({ type: 'blob' }), `${baseName(file.name)}-grid.zip`); setBusy(false)
  }
  if (!bmp) return <Dropzone accept="image/*" onFiles={load} title="Drop an image to cut into tiles" hint="Great for Instagram grids and puzzles" />
  return (
    <div className="space-y-5">
      <div className="relative inline-block max-w-full"><img src={url} alt="" className="max-h-[60vh] rounded-xl border border-line" />
        <div className="pointer-events-none absolute inset-0 grid rounded-xl" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>{Array.from({ length: rows * cols }, (_, i) => <div key={i} className="border border-white/80 shadow-[inset_0_0_0_1px_rgba(0,0,0,.35)]" />)}</div></div>
      <div className="flex flex-wrap items-end gap-3"><Field label="Rows" className="w-24"><Input type="number" min="1" max="10" value={r} onChange={(e) => setR(e.target.value)} /></Field><Field label="Columns" className="w-24"><Input type="number" min="1" max="10" value={c} onChange={(e) => setC(e.target.value)} /></Field>
        <Btn variant="primary" disabled={busy} onClick={go}><Download size={15} />{busy ? 'Cutting…' : `Download ${rows * cols} tiles (ZIP)`}</Btn><Btn onClick={() => setBmp(null)}>Choose another</Btn></div>
      <p className="text-[13px] text-muted">Tiles are numbered left to right, top to bottom. For an Instagram grid, post them in reverse order.</p>
    </div>
  )
}
