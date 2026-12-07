import { useMemo, useState } from 'react'
import { CopyBtn, Field, Select } from '../components/UI.jsx'

const toHsl = (hex) => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360 } return [h, s, l] }
const toHex = (h, s, l) => { h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2, [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('') }
const SCHEMES = { complementary: [0, 180], analogous: [-30, 0, 30], triadic: [0, 120, 240], tetradic: [0, 90, 180, 270], 'split-complementary': [0, 150, 210], 'double-split': [-30, 0, 30, 150, 180, 210] }
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].reduce((a, c, i) => a + [0.2126, 0.7152, 0.0722][i] * ((c / 255) <= 0.03928 ? c / 255 / 12.92 : (((c / 255) + 0.055) / 1.055) ** 2.4), 0) }
const Sw = ({ hex }) => <button onClick={() => navigator.clipboard?.writeText(hex)} title="Click to copy" className="group flex h-28 min-w-0 flex-1 cursor-pointer flex-col justify-end p-2 text-left" style={{ background: hex, color: lum(hex) > 0.45 ? '#111' : '#fff' }}><span className="font-mono text-xs font-semibold opacity-90 group-hover:underline">{hex}</span></button>
export default function PaletteGen() {
  const [base, setBase] = useState('#2b4bff'), [scheme, setScheme] = useState('analogous')
  const { harmony, scale } = useMemo(() => { const [h, s, l] = toHsl(base); return { harmony: SCHEMES[scheme].map((d) => toHex(h + d, s, l)), scale: [0.96, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.12].map((L) => toHex(h, Math.min(1, s), L)) } }, [base, scheme])
  return (
    <div className="space-y-6"><div className="flex flex-wrap items-end gap-4"><Field label="Base color"><input type="color" className="h-11 w-24" value={base} onChange={(e) => setBase(e.target.value)} /></Field><Field label="Harmony" className="w-60"><Select value={scheme} onChange={(e) => setScheme(e.target.value)}>{Object.keys(SCHEMES).map((k) => <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>)}</Select></Field></div>
      <div><div className="label">Harmony</div><div className="flex overflow-hidden rounded-xl border border-line">{harmony.map((c) => <Sw key={c} hex={c} />)}</div><div className="mt-2"><CopyBtn text={harmony.join(', ')} label="Copy all" /></div></div>
      <div><div className="label">Tints and shades of the base hue</div><div className="flex overflow-hidden rounded-xl border border-line">{scale.map((c) => <Sw key={c} hex={c} />)}</div><div className="mt-2"><CopyBtn text={scale.map((c, i) => `--brand-${(i + 1) * 100}: ${c};`).join('\n')} label="Copy as CSS variables" /></div></div>
      <p className="text-[13px] text-muted">Click a swatch to copy its HEX code.</p></div>
  )
}
