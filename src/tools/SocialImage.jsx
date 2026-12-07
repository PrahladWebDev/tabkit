import { useEffect, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, Dropzone, Field, Input, Range, Select, Toggle } from '../components/UI.jsx'
import { PRESETS } from '../lib/social.js'
import { downloadBlob } from '../lib/utils.js'

const FONTS = { display: '"Bricolage Grotesque Variable", system-ui, sans-serif', sans: '"Instrument Sans Variable", system-ui, sans-serif', mono: '"JetBrains Mono Variable", ui-monospace, monospace', serif: 'Georgia, "Times New Roman", serif', impact: 'Impact, "Arial Black", sans-serif' }
const GRADS = { ink: ['#0e1726', '#2b4bff'], sunset: ['#ff6a3d', '#c2185b'], mint: ['#0f9d8a', '#1c7ed6'], grape: ['#6741d9', '#e64980'], sand: ['#f4e9d8', '#e8c9a0'], solid: ['#2b4bff', '#2b4bff'] }

export default function SocialImage({ preset = 'instagram-post', resizer = false }) {
  const [key, setKey] = useState(preset)
  const P = PRESETS[key]
  const [photo, setPhoto] = useState(null)
  const [fit, setFit] = useState('cover')
  const [o, setO] = useState({ title: resizer ? '' : 'Your headline goes here', sub: resizer ? '' : 'A short supporting line', grad: 'ink', color: '#ffffff', font: 'display', size: 9, align: 'left', scrim: 35, guides: false, circle: !!PRESETS[preset].circle })
  const cv = useRef(null)
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  useEffect(() => { if (resizer) setO((p) => ({ ...p, circle: false })) }, [key])

  useEffect(() => {
    let live = true
    ;(async () => {
      await Promise.all(Object.values(FONTS).slice(0, 3).map((f) => document.fonts.load(`800 40px ${f}`).catch(() => {})))
      if (!live) return
      const c = cv.current, { w, h } = P; c.width = w; c.height = h; const x = c.getContext('2d')
      if (o.circle) { x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, 7); x.clip() }
      const [a, b] = GRADS[o.grad]; const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h)
      if (photo) {
        if (fit === 'cover') { const s = Math.max(w / photo.width, h / photo.height); x.drawImage(photo, (w - photo.width * s) / 2, (h - photo.height * s) / 2, photo.width * s, photo.height * s) }
        else { const big = Math.max(w / photo.width, h / photo.height); x.save(); x.filter = 'blur(40px) brightness(.8)'; x.drawImage(photo, (w - photo.width * big) / 2, (h - photo.height * big) / 2, photo.width * big, photo.height * big); x.restore(); const s = Math.min(w / photo.width, h / photo.height); x.drawImage(photo, (w - photo.width * s) / 2, (h - photo.height * s) / 2, photo.width * s, photo.height * s) }
        if (o.scrim) { x.fillStyle = `rgba(0,0,0,${o.scrim / 100})`; x.fillRect(0, 0, w, h) }
      }
      if (o.title || o.sub) {
        const pad = Math.min(w, h) * 0.09, fs = (Math.min(w, h) * o.size) / 100, maxW = w - pad * 2 - (P.safeBox ? 0 : 0)
        x.fillStyle = o.color; x.textAlign = o.align; x.textBaseline = 'alphabetic'
        const ax = o.align === 'center' ? w / 2 : o.align === 'right' ? w - pad : pad
        const wrap = (t, size, weight) => { x.font = `${weight} ${size}px ${FONTS[o.font]}`; const out = []; let cur = ''; t.split(/\s+/).filter(Boolean).forEach((wd) => { if (x.measureText((cur + ' ' + wd).trim()).width > maxW && cur) { out.push(cur); cur = wd } else cur = (cur + ' ' + wd).trim() }); if (cur) out.push(cur); return out }
        const tl = o.title ? wrap(o.title, fs, 800) : [], sl = o.sub ? wrap(o.sub, fs * 0.5, 500) : []
        const th = tl.length * fs * 1.08, sh = sl.length * fs * 0.62, gap = tl.length && sl.length ? fs * 0.4 : 0
        let y = (h - (th + gap + sh)) / 2 + fs * 0.9
        x.font = `800 ${fs}px ${FONTS[o.font]}`; tl.forEach((l) => { x.fillText(l, ax, y); y += fs * 1.08 })
        y += gap - fs * 0.35; x.globalAlpha = 0.85; x.font = `500 ${fs * 0.5}px ${FONTS[o.font]}`; sl.forEach((l) => { x.fillText(l, ax, y); y += fs * 0.62 }); x.globalAlpha = 1
      }
      x.restore?.()
    })()
    return () => { live = false }
  }, [P, o, photo, fit])

  const save = (type) => cv.current.toBlob((b) => downloadBlob(b, `${key}-${P.w}x${P.h}.${type === 'image/png' ? 'png' : 'jpg'}`), type, 0.93)
  const guideStyle = (() => {
    if (!o.guides) return []
    const g = []
    if (P.safeTop) g.push({ top: 0, height: `${(P.safeTop / P.h) * 100}%` }, { bottom: 0, height: `${(P.safeBottom / P.h) * 100}%` })
    if (P.safeBox) g.push({ inset: 0, margin: 'auto', width: `${(P.safeBox[0] / P.w) * 100}%`, height: `${(P.safeBox[1] / P.h) * 100}%`, border: '2px dashed #ffe45c', background: 'transparent' })
    return g
  })()
  return (
    <div className="grid gap-6 lg:grid-cols-[310px_minmax(0,1fr)]">
      <div className="space-y-4">
        {resizer && <Field label="Platform size"><Select value={key} onChange={(e) => setKey(e.target.value)}>{Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.name} ({v.w}×{v.h})</option>)}</Select></Field>}
        <Dropzone accept="image/*" onFiles={async ([f]) => setPhoto(await createImageBitmap(f))} title={photo ? 'Replace photo' : 'Add a photo (optional)'} hint="or use a color background" />
        {photo && <div className="grid grid-cols-2 gap-3"><Field label="Photo fit"><Select value={fit} onChange={(e) => setFit(e.target.value)}><option value="cover">Fill (crop)</option><option value="contain">Fit (blur sides)</option></Select></Field><Range label="Darken" value={o.scrim} onChange={(v) => set('scrim', v)} min={0} max={80} suffix="%" /></div>}
        {!photo && <Field label="Background"><Select value={o.grad} onChange={(e) => set('grad', e.target.value)}>{Object.keys(GRADS).map((g) => <option key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</option>)}</Select></Field>}
        <Field label="Headline"><Input value={o.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Subtitle"><Input value={o.sub} onChange={(e) => set('sub', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Font"><Select value={o.font} onChange={(e) => set('font', e.target.value)}><option value="display">Display</option><option value="sans">Sans</option><option value="mono">Mono</option><option value="serif">Serif</option><option value="impact">Impact</option></Select></Field><Field label="Align"><Select value={o.align} onChange={(e) => set('align', e.target.value)}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></Select></Field></div>
        <div className="grid grid-cols-[1fr_auto] items-end gap-3"><Range label="Text size" value={o.size} onChange={(v) => set('size', v)} min={3} max={20} step={0.5} suffix="%" /><input type="color" aria-label="Text color" className="h-10 w-12" value={o.color} onChange={(e) => set('color', e.target.value)} /></div>
        {PRESETS[key].circle && <Toggle checked={o.circle} onChange={(v) => set('circle', v)}>Round (circle) avatar</Toggle>}
        {(P.safeTop || P.safeBox) && <Toggle checked={o.guides} onChange={(v) => set('guides', v)}>Show safe-area guides</Toggle>}
        <div className="flex gap-2"><Btn variant="primary" className="flex-1" onClick={() => save('image/png')}><Download size={15} />PNG</Btn><Btn className="flex-1" onClick={() => save('image/jpeg')}><Download size={15} />JPEG</Btn></div>
        <p className="text-[13px] text-muted">{P.name}: {P.w}×{P.h} px</p>
      </div>
      <div className="grid place-items-center rounded-xl border border-line bg-soft p-3">
        <div className="relative max-h-[72vh] max-w-full" style={{ aspectRatio: `${P.w}/${P.h}`, width: P.h > P.w ? 'min(100%, 380px)' : '100%' }}>
          <canvas ref={cv} className="h-full w-full rounded-lg shadow-lg" />
          {guideStyle.map((s, i) => <div key={i} className="pointer-events-none absolute left-0 right-0 bg-[#e03131]/30" style={s} />)}
        </div>
      </div>
    </div>
  )
}
