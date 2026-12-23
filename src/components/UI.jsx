import { useCallback, useEffect, useRef, useState } from 'react'
import { Copy, UploadCloud } from 'lucide-react'
import { copyText, matchAccept } from '../lib/utils.js'
import { takePending } from '../lib/pending.js'

export const Btn = ({ variant = 'ghost', size, className = '', ...p }) => (
  <button type="button" className={`btn btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`} {...p} />
)
export const Input = ({ className = '', ...p }) => <input className={`input ${className}`} {...p} />
export const Textarea = ({ className = '', ...p }) => <textarea spellCheck={false} className={`input resize-y ${className}`} {...p} />
export const Select = ({ className = '', children, ...p }) => <select className={`input cursor-pointer ${className}`} {...p}>{children}</select>
export const Field = ({ label, children, className = '' }) => (
  <label className={`block ${className}`}>
    <span className="label">{label}</span>
    {children}
  </label>
)
export const Card = ({ className = '', ...p }) => <div className={`card ${className}`} {...p} />
export const CopyBtn = ({ text, label = 'Copy', size = 'sm', variant = 'ghost', className }) => (
  <Btn size={size} variant={variant} className={className} onClick={() => copyText(text)} disabled={!text}><Copy size={14} />{label}</Btn>
)
export function Range({ label, value, onChange, min = 0, max = 100, step = 1, suffix = '' }) {
  return (
    <label className="block">
      <span className="label flex justify-between"><span>{label}</span><span className="font-mono text-ink">{value}{suffix}</span></span>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  )
}
export function Toggle({ checked, onChange, children }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex cursor-pointer items-center gap-2.5 text-sm">
      <span className={`relative h-5 w-9 rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-line'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
      {children}
    </button>
  )
}
export function Seg({ value, onChange, options }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-line bg-soft p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map(([v, l]) => (
        <button key={v} type="button" onClick={() => onChange(v)} className={`shrink-0 cursor-pointer rounded-[10px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${value === v ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{l}</button>
      ))}
    </div>
  )
}
export const Stat = ({ label, value, hint }) => (
  <div className="rounded-xl bg-soft px-4 py-3">
    <div className="font-display text-2xl font-bold tabular-nums">{value}</div>
    <div className="text-[13px] text-muted">{label}</div>
    {hint && <div className="mt-0.5 text-xs text-muted">{hint}</div>}
  </div>
)

export function Dropzone({ accept = '*', multiple = false, onFiles, title = 'Drop files here', hint = 'or click to choose' }) {
  const [over, setOver] = useState(false)
  const ref = useRef(null)
  const take = useCallback((list) => {
    let f = [...list].filter((x) => matchAccept(x, accept))
    if (!multiple) f = f.slice(0, 1)
    if (f.length) onFiles(f)
  }, [accept, multiple, onFiles])
  useEffect(() => { const p = takePending(); if (p.length) take(p) }, [])
  useEffect(() => {
    const h = (e) => { if (e.clipboardData?.files?.length) take(e.clipboardData.files) }
    window.addEventListener('paste', h)
    return () => window.removeEventListener('paste', h)
  }, [take])
  return (
    <div
      onClick={() => ref.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files) }}
      role="button" tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && ref.current?.click()}
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${over ? 'border-accent bg-accent/10' : 'border-line bg-surface hover:border-accent/60'}`}
    >
      <UploadCloud className="text-accent" size={30} />
      <div className="font-display text-lg font-semibold">{title}</div>
      <div className="text-sm text-muted">{hint}. Files stay on this device.</div>
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { take(e.target.files); e.target.value = '' }} />
    </div>
  )
}
