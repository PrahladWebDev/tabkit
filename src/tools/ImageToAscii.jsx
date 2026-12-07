import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, CopyBtn, Dropzone, Range, Seg, Toggle } from '../components/UI.jsx'
import { downloadBlob } from '../lib/utils.js'

const SETS = { detailed: '@%#*+=-:. ', simple: '#+-. ', blocks: '█▓▒░ ' }
export default function ImageToAscii() {
  const [img, setImg] = useState(null)
  const [w, setW] = useState(100)
  const [set, setSet] = useState('detailed')
  const [inv, setInv] = useState(false)
  const [art, setArt] = useState('')

  useEffect(() => {
    if (!img) return
    const h = Math.max(1, Math.round((img.height / img.width) * w * 0.5))
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h)
    const d = x.getImageData(0, 0, w, h).data, chars = inv ? [...SETS[set]].reverse() : [...SETS[set]]
    let out = ''
    for (let y = 0; y < h; y++) { for (let i = 0; i < w; i++) { const p = (y * w + i) * 4, l = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255; out += chars[Math.min(chars.length - 1, Math.floor(l * chars.length))] } out += '\n' }
    setArt(out)
  }, [img, w, set, inv])

  const load = ([f]) => { const i = new Image(); i.onload = () => setImg(i); i.src = URL.createObjectURL(f) }
  if (!img) return <Dropzone accept="image/*" onFiles={load} title="Drop an image to turn into text art" />
  return (
    <div className="space-y-4">
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_auto_auto]">
        <Range label="Width (characters)" value={w} onChange={setW} min={30} max={220} />
        <Seg value={set} onChange={setSet} options={[['detailed', 'Detailed'], ['simple', 'Simple'], ['blocks', 'Blocks']]} />
        <Toggle checked={inv} onChange={setInv}>Invert</Toggle>
      </div>
      <pre className="max-h-[34rem] overflow-auto rounded-xl border border-line bg-surface p-3 font-mono text-[6px] leading-[6px] sm:text-[7px] sm:leading-[7px]">{art}</pre>
      <div className="flex flex-wrap gap-2"><CopyBtn text={art} variant="primary" size="md" label="Copy text" /><Btn onClick={() => downloadBlob(new Blob([art], { type: 'text/plain' }), 'ascii-art.txt')}><Download size={15} />Download .txt</Btn><Btn onClick={() => setImg(null)}>Choose another</Btn></div>
    </div>
  )
}
