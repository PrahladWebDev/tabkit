import { useMemo, useState } from 'react'
import { copyText } from '../lib/utils.js'
import { CopyBtn, Field, Input } from '../components/UI.jsx'

export function parseColor(s) {
  s = s.trim().toLowerCase()
  let m = s.match(/^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/)
  if (m) {
    let h = m[1]; if (h.length <= 4) h = [...h].map((c) => c + c).join('')
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  m = s.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/)
  if (m) return [+m[1], +m[2], +m[3]].map((x) => Math.min(255, x))
  m = s.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/)
  if (m) return hslToRgb(+m[1], +m[2], +m[3])
  return null
}
export const toHex = ([r, g, b]) => '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')
export function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  let h = 0, s = 0
  if (d) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
    h *= 60
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)]
}
export function hslToRgb(h, s, l) {
  s /= 100; l /= 100
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)]
}
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)

export default function ColorConverter() {
  const [v, setV] = useState('#2b4bff')
  const rgb = useMemo(() => parseColor(v), [v])
  const hsl = rgb && rgbToHsl(rgb)
  const scale = useMemo(() => rgb ? [0.9, 0.8, 0.6, 0.4, 0.2, 0, -0.15, -0.3, -0.45, -0.6, -0.75].map((t) => (t >= 0 ? mix(rgb, [255, 255, 255], t) : mix(rgb, [0, 0, 0], -t))) : [], [rgb])
  const rows = rgb ? [['HEX', toHex(rgb)], ['RGB', `rgb(${rgb.join(', ')})`], ['HSL', `hsl(${hsl[0]}, ${hsl[1]}%, ${hsl[2]}%)`]] : []
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Color (HEX, rgb() or hsl())" className="min-w-60 flex-1"><Input className="font-mono" value={v} onChange={(e) => setV(e.target.value)} spellCheck={false} /></Field>
        <input type="color" aria-label="Pick a color" className="h-11 w-14" value={rgb ? toHex(rgb) : '#000000'} onChange={(e) => setV(e.target.value)} />
      </div>
      {!rgb && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">Not a color we recognise. Try #2b4bff or rgb(43, 75, 255).</p>}
      {rgb && (
        <>
          <div className="h-28 rounded-2xl border border-line" style={{ background: toHex(rgb) }} />
          <dl className="divide-y divide-line rounded-xl border border-line bg-surface">
            {rows.map(([k, val]) => <div key={k} className="flex items-center justify-between px-4 py-2.5"><dt className="text-sm text-muted">{k}</dt><dd className="flex items-center gap-2 font-mono text-sm">{val}<CopyBtn text={val} label="" /></dd></div>)}
          </dl>
          <div>
            <span className="label">Tints and shades (click to copy)</span>
            <div className="grid grid-cols-11 overflow-hidden rounded-xl border border-line">
              {scale.map((c, i) => <button key={i} onClick={() => copyText(toHex(c))} title={toHex(c)} aria-label={`Copy ${toHex(c)}`} className="h-14 cursor-pointer" style={{ background: toHex(c) }} />)}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
