import { useState } from 'react'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { Download } from 'lucide-react'
import { Btn, Field, Input, Range, Select, Textarea, Toggle } from '../components/UI.jsx'
import { winAnsi } from '../lib/pdf.js'
import { downloadBlob } from '../lib/utils.js'

const SIZES = { A4: [595.28, 841.89], Letter: [612, 792], A5: [419.53, 595.28] }
export default function TextToPdf() {
  const [text, setText] = useState('Meeting notes\n\n• Ship the build on Friday\n• Review the nginx config\n\nPaste or type your text here. Long lines wrap and pages are added automatically.')
  const [o, setO] = useState({ font: 'Helvetica', size: 12, lh: 1.4, margin: 56, page: 'A4', nums: true, title: '' })
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  const go = async () => {
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts[o.font]), bold = await doc.embedFont(StandardFonts[o.font + (o.font === 'TimesRoman' ? 'Bold' : 'Bold')])
    const [W, H] = SIZES[o.page], m = +o.margin, fs = +o.size, lh = fs * +o.lh, maxW = W - m * 2
    let page = doc.addPage([W, H]), y = H - m; const pages = [page]
    const nl = () => { y -= lh; if (y < m) { page = doc.addPage([W, H]); pages.push(page); y = H - m } }
    if (o.title) { page.drawText(winAnsi(o.title), { x: m, y: y - fs * 0.8, size: fs * 1.6, font: bold }); y -= fs * 2.6 }
    y += lh
    for (const raw of winAnsi(text).split('\n')) {
      let cur = ''
      const words = raw.split(' ')
      if (!raw.trim()) { nl(); continue }
      for (const w of words) {
        const t = cur ? cur + ' ' + w : w
        if (font.widthOfTextAtSize(t, fs) > maxW && cur) { nl(); page.drawText(cur, { x: m, y, size: fs, font }); cur = w } else cur = t
      }
      nl(); page.drawText(cur, { x: m, y, size: fs, font })
    }
    if (o.nums) pages.forEach((p, i) => { const t = `${i + 1} / ${pages.length}`; p.drawText(t, { x: W / 2 - font.widthOfTextAtSize(t, 9) / 2, y: m / 2.2, size: 9, font, color: rgb(0.45, 0.45, 0.45) }) })
    downloadBlob(new Blob([await doc.save()], { type: 'application/pdf' }), 'document.pdf')
  }
  const bad = /[^\x00-\xff‘’“”–—…•\t]/.test(text)
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div><Textarea className="h-96 w-full !font-sans !text-[15px]" value={text} onChange={(e) => setText(e.target.value)} aria-label="Text to convert" />{bad && <p className="mt-2 text-[13px] text-[#b8620a]">Some characters (emoji or non-Latin scripts) cannot be drawn with the built-in PDF fonts and will show as “?”.</p>}</div>
      <div className="space-y-4">
        <Field label="Title (optional)"><Input value={o.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Font"><Select value={o.font} onChange={(e) => set('font', e.target.value)}><option value="Helvetica">Helvetica (sans)</option><option value="TimesRoman">Times (serif)</option><option value="Courier">Courier (mono)</option></Select></Field>
        <Field label="Page"><Select value={o.page} onChange={(e) => set('page', e.target.value)}>{Object.keys(SIZES).map((s) => <option key={s}>{s}</option>)}</Select></Field>
        <Range label="Font size" value={o.size} onChange={(v) => set('size', v)} min={8} max={24} /><Range label="Margin" value={o.margin} onChange={(v) => set('margin', v)} min={24} max={100} />
        <Toggle checked={o.nums} onChange={(v) => set('nums', v)}>Page numbers</Toggle>
        <Btn variant="primary" className="w-full" onClick={go}><Download size={15} />Create PDF</Btn>
      </div>
    </div>
  )
}
