import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, Redo2, RotateCcw, Undo2 } from 'lucide-react'

export const IconBtn = ({ label, on, className = '', children, ...p }) => (
  <button type="button" aria-label={label} title={label} aria-pressed={on} className={`grid h-9 min-w-9 shrink-0 cursor-pointer place-items-center rounded-lg px-1.5 transition-colors disabled:pointer-events-none disabled:opacity-35 ${on ? 'bg-ink text-bg' : 'text-ink hover:bg-soft'} ${className}`} {...p}>{children}</button>
)
// Slider with its value, and a reset button once it has moved away from `zero`
export function Slide({ label, value, onChange, min = 0, max = 100, step = 1, zero = 0, suffix = '' }) {
  return (
    <div>
      <div className="flex h-6 items-center justify-between text-[13px]">
        <span className="font-medium text-muted">{label}</span>
        <span className="flex items-center gap-1 font-mono text-ink">
          {value !== zero && zero !== null && <button type="button" aria-label={`Reset ${label}`} title="Reset" onClick={() => onChange(zero)} className="cursor-pointer rounded p-1 text-muted hover:text-ink"><RotateCcw size={12} /></button>}
          {Number.isInteger(value) ? value : +value.toFixed(2)}{suffix}
        </span>
      </div>
      <input type="range" aria-label={label} className="block w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </div>
  )
}
export const Swatch = ({ label, value, onChange }) => (
  <label className="flex items-center justify-between gap-3 text-[13px] font-medium text-muted">{label}<input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-12" /></label>
)
export const Section = ({ title, children, right }) => (
  <section className="space-y-3 border-b border-line pb-4 last:border-0 last:pb-0">
    {title && <h3 className="flex min-h-6 items-center justify-between gap-2 font-display text-[15px] font-bold">{title}{right}</h3>}
    {children}
  </section>
)
export const Chip = ({ on, className = '', ...p }) => <button type="button" aria-pressed={on} className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40 ${on ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink/50'} ${className}`} {...p} />

// Tool buttons + stage + settings. Everything folds into one column on a phone; nothing scrolls sideways.
export function Shell({ tools, tool, setTool, bar, stage, panel, below, hist, full, setFull }) {
  useEffect(() => {
    if (!full) return
    const old = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => { document.documentElement.style.overflow = old }
  }, [full])
  const panelRef = useRef(null)
  useEffect(() => { if (panelRef.current) panelRef.current.scrollTop = 0 }, [tool])
  return (
    <div className={`@container ${full ? 'fixed inset-0 z-50 flex flex-col bg-bg' : 'overflow-hidden rounded-xl border border-line bg-bg'}`}>
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1.5">
        <IconBtn label="Undo (Ctrl Z)" disabled={!hist.canUndo} onClick={hist.undo}><Undo2 size={17} /></IconBtn>
        <IconBtn label="Redo (Ctrl Shift Z)" disabled={!hist.canRedo} onClick={hist.redo}><Redo2 size={17} /></IconBtn>
        {bar}
        <IconBtn label={full ? 'Leave full screen' : 'Full screen'} onClick={() => setFull(!full)}>{full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</IconBtn>
      </div>
      {/* Phone order: picture, timeline, tools, settings. On a wide screen the timeline goes underneath everything. */}
      <div className={`flex min-w-0 flex-col ${full ? 'min-h-0 flex-1' : ''}`}>
      <div className={`contents min-w-0 @2xl:flex @2xl:flex-row ${full ? '@2xl:min-h-0 @2xl:flex-1' : '@2xl:h-[min(74vh,760px)]'}`}>
        <div role="toolbar" aria-label="Tools" className="order-3 grid shrink-0 grid-cols-5 gap-1 border-y border-line bg-surface p-1.5 @2xl:order-none @2xl:flex @2xl:w-[76px] @2xl:flex-col @2xl:overflow-y-auto @2xl:border-y-0 @2xl:border-r">
          {tools.map(([id, label, Icon]) => (
            <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)} className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg px-0.5 py-1.5 text-[11px] font-semibold leading-none transition-colors ${tool === id ? 'bg-ink text-bg' : 'text-muted hover:bg-soft hover:text-ink'}`}><Icon size={18} />{label}</button>
          ))}
        </div>
        <div className={`relative min-w-0 ${full ? 'min-h-[22dvh] flex-1' : 'h-[min(46vh,420px)] @2xl:h-auto @2xl:flex-1'}`}>{stage}</div>
        <div ref={panelRef} className={`order-4 min-w-0 shrink-0 space-y-4 border-line bg-surface p-4 @2xl:w-[280px] @2xl:overflow-y-auto @2xl:border-l @4xl:w-[310px] ${full ? 'max-h-[28dvh] overflow-y-auto @2xl:max-h-none' : ''}`}>{panel}</div>
      </div>
      {below && <div className="order-2 min-w-0 shrink-0 @2xl:order-none">{below}</div>}
      </div>
    </div>
  )
}
// Size of an element that only exists while `on` is true
export function useSize(ref, on) {
  const [size, set] = useState({ w: 0, h: 0 })
  useEffect(() => {
    if (!on || !ref.current) return
    const o = new ResizeObserver(([e]) => set({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }))
    o.observe(ref.current)
    return () => o.disconnect()
  }, [on])
  return size
}
export const typing = (e) => /^(TEXTAREA|SELECT)$/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && !/^(range|color|checkbox)$/.test(e.target.type))
// A button that was clicked keeps the focus, and Space would press it again. Only keyboard users want that.
export const spaceFree = (e) => { if (e.target.tagName !== 'BUTTON') return true; if (e.target.matches(':focus-visible')) return false; e.target.blur(); return true }
