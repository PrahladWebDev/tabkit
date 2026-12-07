import { useState } from 'react'
import { CopyBtn, Range, Toggle } from '../components/UI.jsx'
import { parseColor } from './ColorConverter.jsx'

export default function ShadowGenerator() {
  const [x, setX] = useState(0), [y, setY] = useState(18), [blur, setBlur] = useState(40), [spread, setSpread] = useState(-10)
  const [color, setColor] = useState('#0e1726'), [op, setOp] = useState(30), [inset, setInset] = useState(false), [radius, setRadius] = useState(24)
  const rgb = parseColor(color) || [0, 0, 0]
  const val = `${inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px rgba(${rgb.join(', ')}, ${(op / 100).toFixed(2)})`
  const out = `box-shadow: ${val};`
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="grid min-h-80 place-items-center rounded-2xl bg-soft p-10">
        <div className="h-44 w-44 bg-surface" style={{ boxShadow: val, borderRadius: radius }} role="img" aria-label="Shadow preview" />
      </div>
      <div className="space-y-4">
        <Range label="Horizontal offset" value={x} onChange={setX} min={-100} max={100} suffix="px" />
        <Range label="Vertical offset" value={y} onChange={setY} min={-100} max={100} suffix="px" />
        <Range label="Blur" value={blur} onChange={setBlur} min={0} max={150} suffix="px" />
        <Range label="Spread" value={spread} onChange={setSpread} min={-50} max={80} suffix="px" />
        <Range label="Opacity" value={op} onChange={setOp} min={0} max={100} suffix="%" />
        <Range label="Preview corner radius" value={radius} onChange={setRadius} min={0} max={80} suffix="px" />
        <div className="flex items-center gap-4">
          <input type="color" aria-label="Shadow color" className="h-10 w-12" value={color} onChange={(e) => setColor(e.target.value)} />
          <Toggle checked={inset} onChange={setInset}>Inset</Toggle>
        </div>
        <div className="flex items-start justify-between gap-3 rounded-xl bg-soft p-4"><code className="break-all font-mono text-[13px]">{out}</code><CopyBtn text={out} /></div>
      </div>
    </div>
  )
}
