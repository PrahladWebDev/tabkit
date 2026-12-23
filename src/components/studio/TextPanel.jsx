import { AlignCenter, AlignLeft, AlignRight, Bold, CaseUpper, Italic } from 'lucide-react'
import { Select, Toggle } from '../UI.jsx'
import { FONTS, TEXT_STYLES } from '../../lib/studio/draw.js'
import { Chip, IconBtn, Section, Slide, Swatch } from './Shell.jsx'

// Everything about one piece of text. W is the canvas width, so sizes read the same on any canvas.
export function TextPanel({ item, W, onChange }) {
  const set = (p, tag) => onChange(p, tag)
  return (
    <>
      <Section title="Text">
        <textarea className="input min-h-20 resize-y !font-sans !text-[15px]" aria-label="Text" value={item.text} onChange={(e) => set({ text: e.target.value }, 'text')} />
        <Select aria-label="Font" value={item.font} onChange={(e) => set({ font: e.target.value })}>{FONTS.map(([f, n]) => <option key={f} value={f}>{n}</option>)}</Select>
        <div className="flex flex-wrap gap-1">
          <IconBtn label="Bold" on={item.bold} onClick={() => set({ bold: !item.bold })}><Bold size={16} /></IconBtn>
          <IconBtn label="Italic" on={item.italic} onClick={() => set({ italic: !item.italic })}><Italic size={16} /></IconBtn>
          <IconBtn label="Capitals" on={item.caps} onClick={() => set({ caps: !item.caps })}><CaseUpper size={18} /></IconBtn>
          <span className="w-2" />
          {[['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]].map(([a, I]) => <IconBtn key={a} label={`Align ${a}`} on={item.align === a} onClick={() => set({ align: a })}><I size={16} /></IconBtn>)}
        </div>
        <Slide label="Size" value={+((item.size / W) * 100).toFixed(1)} min={1} max={40} step={0.5} zero={null} onChange={(v) => set({ size: (v / 100) * W }, 'size')} />
        <Swatch label="Color" value={item.color} onChange={(v) => set({ color: v }, 'color')} />
      </Section>
      <Section title="Style">
        <div className="flex flex-wrap gap-1.5">{TEXT_STYLES.map(([n, s]) => <Chip key={n} onClick={() => set(s)}>{n}</Chip>)}</div>
        <Slide label="Letter spacing" value={item.spacing} min={-10} max={60} onChange={(v) => set({ spacing: v }, 'spacing')} />
        <Slide label="Line height" value={item.line} min={0.8} max={2.5} step={0.05} zero={1.2} onChange={(v) => set({ line: v }, 'line')} />
        <Slide label="Wrap width" value={Math.min(100, Math.round(item.wrap))} min={10} max={100} zero={90} onChange={(v) => set({ wrap: v }, 'wrap')} suffix="%" />
        <Slide label="Shadow" value={item.shadow} onChange={(v) => set({ shadow: v }, 'shadow')} />
        <Slide label="Outline" value={item.strokeW} max={40} onChange={(v) => set({ strokeW: v }, 'strokeW')} />
        {item.strokeW > 0 && <Swatch label="Outline color" value={item.stroke} onChange={(v) => set({ stroke: v }, 'stroke')} />}
        <Toggle checked={item.box} onChange={(v) => set({ box: v })}>Background box</Toggle>
        {item.box && <><Swatch label="Box color" value={item.boxColor} onChange={(v) => set({ boxColor: v }, 'boxColor')} /><Slide label="Box opacity" value={item.boxAlpha} zero={60} onChange={(v) => set({ boxAlpha: v }, 'boxAlpha')} suffix="%" /><Slide label="Box corners" value={item.boxRound} zero={25} onChange={(v) => set({ boxRound: v }, 'boxRound')} /></>}
      </Section>
    </>
  )
}
