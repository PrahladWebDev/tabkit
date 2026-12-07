import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Range, Seg, Toggle } from '../components/UI.jsx'
import { baseName, downloadBlob } from '../lib/utils.js'

export default function AddTextImage() {
  const [img, setImg] = useState(null)
  const [name, setName] = useState('image')
  const [text, setText] = useState('Your text here')
  const [size, setSize] = useState(8)
  const [color, setColor] = useState('#ffffff')
  const [stroke, setStroke] = useState('#000000')
  const [pos, setPos] = useState('bottom')
  const [bold, setBold] = useState(true)
  const cv = useRef(null)

  useEffect(() => {
    if (!img || !cv.current) return
    const c = cv.current, x = c.getContext('2d')
    c.width = img.naturalWidth; c.height = img.naturalHeight
    x.drawImage(img, 0, 0)
    const fs = (c.width * size) / 100, lines = text.split('\n')
    x.font = `${bold ? '800' : '500'} ${fs}px "Instrument Sans Variable", Arial, sans-serif`
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'
    x.lineWidth = fs / 6; x.strokeStyle = stroke; x.fillStyle = color
    const lh = fs * 1.15, total = lh * lines.length
    const cy = pos === 'top' ? fs * 0.8 + total / 2 : pos === 'center' ? c.height / 2 : c.height - fs * 0.8 - total / 2
    lines.forEach((l, i) => { const y = cy - total / 2 + lh * (i + 0.5); if (stroke) x.strokeText(l, c.width / 2, y, c.width * 0.95); x.fillText(l, c.width / 2, y, c.width * 0.95) })
  }, [img, text, size, color, stroke, pos, bold])

  const load = ([f]) => { setName(baseName(f.name)); const i = new Image(); i.onload = () => setImg(i); i.src = URL.createObjectURL(f) }
  if (!img) return <Dropzone accept="image/*" onFiles={load} title="Drop an image to write on" />
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <canvas ref={cv} className="max-h-[70vh] w-full rounded-xl border border-line bg-soft object-contain" />
      <div className="space-y-4">
        <Field label="Text (new lines allowed)"><textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Range label="Size" value={size} onChange={setSize} min={2} max={25} suffix="%" />
        <Seg value={pos} onChange={setPos} options={[['top', 'Top'], ['center', 'Center'], ['bottom', 'Bottom']]} />
        <div className="grid grid-cols-2 gap-3"><Field label="Text color"><Input type="color" className="h-10 !p-1" value={color} onChange={(e) => setColor(e.target.value)} /></Field><Field label="Outline color"><Input type="color" className="h-10 !p-1" value={stroke} onChange={(e) => setStroke(e.target.value)} /></Field></div>
        <Toggle checked={bold} onChange={setBold}>Bold</Toggle>
        <div className="flex gap-2"><Btn variant="primary" onClick={() => cv.current.toBlob((b) => downloadBlob(b, `${name}-text.png`))}><Download size={15} />Download PNG</Btn><Btn onClick={() => setImg(null)}>Choose another</Btn></div>
      </div>
    </div>
  )
}
