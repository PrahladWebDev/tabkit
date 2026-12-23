import { useEffect, useMemo, useState } from 'react'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { Download, Plus, Trash2 } from 'lucide-react'
import { Btn, Field, Input, Select, Textarea } from '../components/UI.jsx'
import { DOCS } from '../lib/docs.js'
import { hexToRgb, pdfjs, winAnsi } from '../lib/pdf.js'
import { useLocal } from '../lib/store.js'
import { downloadBlob } from '../lib/utils.js'

const today = () => new Date().toISOString().slice(0, 10)
const money = (n, cur) => `${cur ? cur + ' ' : ''}${(Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const row = (cfg) => (cfg.expense ? { d: today(), desc: '', cat: '', qty: '1', rate: '' } : { desc: '', qty: '1', rate: '' })

export default function DocGenerator({ kind = 'invoice' }) {
  const cfg = DOCS[kind]
  const [me, setMe] = useLocal('tk-biz-me', { name: '', addr: '', contact: '', tax: '' })
  const [d, setD] = useState({ num: `${cfg.prefix}001`, issue: today(), due: '', cur: 'INR', party: '', partyAddr: '', rows: [row(cfg), row(cfg)], tax: '18', taxName: 'GST', disc: '0', notes: '', color: '#2b4bff', method: 'UPI', paid: true })
  const [pages, setPages] = useState([])
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }))
  const setRow = (i, k, v) => setD((p) => ({ ...p, rows: p.rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)) }))
  const sub = useMemo(() => d.rows.reduce((s, r) => s + (+r.qty || 0) * (+r.rate || 0), 0), [d.rows])
  const disc = cfg.discount ? (sub * (+d.disc || 0)) / 100 : 0
  const tax = cfg.tax ? ((sub - disc) * (+d.tax || 0)) / 100 : 0
  const total = sub - disc + tax

  const build = async () => {
    const doc = await PDFDocument.create(), F = await doc.embedFont(StandardFonts.Helvetica), B = await doc.embedFont(StandardFonts.HelveticaBold)
    const W = 595.28, H = 841.89, M = 44, col = rgb(...hexToRgb(d.color)), grey = rgb(0.4, 0.4, 0.45)
    let p = doc.addPage([W, H]), y = H - M
    const t = (s, x, yy, o = {}) => p.drawText(winAnsi(s), { x, y: yy, size: o.size || 10, font: o.bold ? B : F, color: o.color || rgb(0.1, 0.12, 0.16) })
    const tr = (s, xr, yy, o = {}) => { const f = o.bold ? B : F, w = f.widthOfTextAtSize(winAnsi(s), o.size || 10); t(s, xr - w, yy, o) }
    const wrap = (s, w, size = 10) => { const out = []; winAnsi(s).split('\n').forEach((ln) => { let cur = ''; ln.split(' ').forEach((wd) => { if (F.widthOfTextAtSize((cur + ' ' + wd).trim(), size) > w && cur) { out.push(cur); cur = wd } else cur = (cur + ' ' + wd).trim() }); out.push(cur) }); return out }
    p.drawRectangle({ x: 0, y: H - 10, width: W, height: 10, color: col })
    t(cfg.title, M, y - 14, { size: 24, bold: true, color: col })
    tr(`${cfg.numLabel} ${d.num}`, W - M, y - 4, { bold: true, size: 11 })
    let ry = y - 20; cfg.dates.forEach(([k, l]) => { if (d[k]) { tr(`${l}: ${d[k]}`, W - M, ry, { size: 9.5, color: grey }); ry -= 13 } })
    y -= 56
    const block = (title, name, lines, x) => { t(title.toUpperCase(), x, y, { size: 8, bold: true, color: grey }); let yy = y - 14; if (name) { t(name, x, yy, { bold: true, size: 11 }); yy -= 14 } wrap(lines, 230, 9.5).forEach((l) => { if (l) { t(l, x, yy, { size: 9.5 }); yy -= 12.5 } }); return yy }
    const a = block('From', me.name, [me.addr, me.contact, me.tax].filter(Boolean).join('\n'), M), b = block(cfg.party, d.party, d.partyAddr, W / 2 + 10)
    y = Math.min(a, b) - 22
    const cx = cfg.expense ? { d: M + 6, desc: M + 78, cat: 290, qty: 380, rate: 450, amt: W - M - 6 } : { desc: M + 6, qty: cfg.prices ? 340 : 440, rate: 430, amt: W - M - 6 }
    const head = () => { p.drawRectangle({ x: M, y: y - 6, width: W - M * 2, height: 22, color: col }); const hc = rgb(1, 1, 1); if (cfg.expense) { t('Date', cx.d, y, { bold: true, color: hc, size: 9 }); t('Description', cx.desc, y, { bold: true, color: hc, size: 9 }); t('Category', cx.cat, y, { bold: true, color: hc, size: 9 }) } else t(cfg.prices ? 'Description' : 'Item', cx.desc, y, { bold: true, color: hc, size: 9 }); if (!cfg.expense) { tr('Qty', cx.qty + 30, y, { bold: true, color: hc, size: 9 }) } if (cfg.prices && !cfg.expense) { tr('Rate', cx.rate + 50, y, { bold: true, color: hc, size: 9 }) } if (cfg.prices) tr('Amount', cx.amt, y, { bold: true, color: hc, size: 9 }); y -= 24 }
    head()
    d.rows.filter((r) => r.desc || +r.rate).forEach((r, i) => {
      const lines = wrap(r.desc || '-', cfg.expense ? 195 : cfg.prices ? 270 : 360), h = Math.max(1, lines.length) * 12.5 + 8
      if (y - h < M + 150) { p = doc.addPage([W, H]); y = H - M; head() }
      if (i % 2 === 0) p.drawRectangle({ x: M, y: y - h + 11, width: W - M * 2, height: h, color: rgb(0.965, 0.97, 0.98) })
      if (cfg.expense) { t(r.d || '', cx.d, y, { size: 9.5 }); t(r.cat || '', cx.cat, y, { size: 9.5 }) }
      lines.forEach((l, k) => t(l, cfg.expense ? cx.desc : cx.desc, y - k * 12.5, { size: 9.5 }))
      if (!cfg.expense) tr(String(r.qty || ''), cx.qty + 30, y, { size: 9.5 })
      if (cfg.prices && !cfg.expense) tr(money(+r.rate || 0, ''), cx.rate + 50, y, { size: 9.5 })
      if (cfg.prices) tr(money((+r.qty || 0) * (+r.rate || 0), ''), cx.amt, y, { size: 9.5 })
      y -= h
    })
    y -= 6
    if (cfg.prices) {
      const lab = W - M - 170, line = (l, v, bold, big) => { if (y < M + 40) { p = doc.addPage([W, H]); y = H - M } if (big) y -= 8
      if (big) p.drawRectangle({ x: lab - 10, y: y - 8, width: W - M - lab + 10, height: 26, color: col }); const c = big ? rgb(1, 1, 1) : undefined; t(l, lab, y, { bold, size: big ? 11 : 10, color: c }); tr(money(v, d.cur), W - M - 8, y, { bold, size: big ? 11 : 10, color: c }); y -= big ? 30 : 16 }
      if (cfg.tax || cfg.discount) line(cfg.expense ? 'Subtotal' : 'Subtotal', sub)
      if (disc) line(`Discount (${d.disc}%)`, -disc)
      if (tax) line(`${d.taxName || 'Tax'} (${d.tax}%)`, tax)
      line(cfg.expense ? 'Total claimed' : cfg.paid ? 'Amount paid' : 'Total', total, true, true)
      if (cfg.paid) { t(`Payment method: ${d.method}`, M, y + 14, { size: 9.5, color: grey }) }
    }
    if (d.notes) { y -= 8; t(cfg.notesLabel.toUpperCase(), M, y, { size: 8, bold: true, color: grey }); y -= 14; wrap(d.notes, W - M * 2).forEach((l) => { if (y < M) { p = doc.addPage([W, H]); y = H - M } t(l, M, y, { size: 9.5 }); y -= 12.5 }) }
    doc.getPages().forEach((pg, i, all) => pg.drawText(`${me.name ? winAnsi(me.name) + '  ·  ' : ''}Page ${i + 1} of ${all.length}`, { x: M, y: 24, size: 8, font: F, color: grey }))
    return doc.save()
  }
  const refresh = async () => {
    try {
      const bytes = await build(), m = await pdfjs(), doc = await m.getDocument({ data: bytes.slice() }).promise, imgs = []
      for (let i = 1; i <= Math.min(doc.numPages, 4); i++) { const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1.3 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; imgs.push(c.toDataURL('image/jpeg', 0.85)) }
      setPages(imgs)
    } catch (e) { console.warn(e) }
  }
  useEffect(() => { const t = setTimeout(refresh, 400); return () => clearTimeout(t) }, [d, me, cfg])
  const save = async () => downloadBlob(new Blob([await build()], { type: 'application/pdf' }), `${kind}-${d.num || 'document'}.pdf`)

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <fieldset className="space-y-3 rounded-xl border border-line p-4"><legend className="px-1 text-[13px] font-semibold text-muted">From (saved in this browser)</legend>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Name / business"><Input value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} /></Field><Field label="Email / phone"><Input value={me.contact} onChange={(e) => setMe({ ...me, contact: e.target.value })} /></Field><Field label="Address"><Input value={me.addr} onChange={(e) => setMe({ ...me, addr: e.target.value })} /></Field><Field label="Tax ID (GSTIN, VAT…)"><Input value={me.tax} onChange={(e) => setMe({ ...me, tax: e.target.value })} /></Field></div></fieldset>
        <fieldset className="space-y-3 rounded-xl border border-line p-4"><legend className="px-1 text-[13px] font-semibold text-muted">{cfg.party}</legend>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Name"><Input value={d.party} onChange={(e) => set('party', e.target.value)} /></Field><Field label="Address / details"><Input value={d.partyAddr} onChange={(e) => set('partyAddr', e.target.value)} /></Field></div></fieldset>
        <div className="grid gap-3 sm:grid-cols-4"><Field label={cfg.numLabel}><Input value={d.num} onChange={(e) => set('num', e.target.value)} /></Field>{cfg.dates.map(([k, l]) => <Field key={k} label={l}><Input type="date" value={d[k]} onChange={(e) => set(k, e.target.value)} /></Field>)}{cfg.prices && <Field label="Currency"><Input maxLength={4} value={d.cur} onChange={(e) => set('cur', e.target.value.toUpperCase())} /></Field>}</div>
        <div className="space-y-2">
          <div className="label">{cfg.expense ? 'Expenses' : 'Items'}</div>
          {d.rows.map((r, i) => (
            <div key={i} className={`grid items-center gap-2 ${cfg.expense ? 'grid-cols-2 border-b border-line pb-3 sm:grid-cols-[110px_minmax(0,1fr)_90px_80px_32px] sm:border-0 sm:pb-0' : ''}`} style={cfg.expense ? undefined : { gridTemplateColumns: cfg.prices ? 'minmax(0,1fr) 64px 90px 32px' : 'minmax(0,1fr) 80px 32px' }}>
              {cfg.expense && <Input type="date" aria-label="Date" value={r.d} onChange={(e) => setRow(i, 'd', e.target.value)} />}
              <Input placeholder={cfg.prices ? 'Description' : 'Item'} aria-label="Description" value={r.desc} onChange={(e) => setRow(i, 'desc', e.target.value)} />
              {cfg.expense && <Input placeholder="Category" aria-label="Category" value={r.cat} onChange={(e) => setRow(i, 'cat', e.target.value)} />}
              {!cfg.expense && <Input type="number" aria-label="Quantity" placeholder="Qty" value={r.qty} onChange={(e) => setRow(i, 'qty', e.target.value)} />}
              {cfg.prices && <Input type="number" aria-label={cfg.expense ? 'Amount' : 'Rate'} placeholder={cfg.expense ? 'Amount' : 'Rate'} value={r.rate} onChange={(e) => setRow(i, 'rate', e.target.value)} />}
              <button type="button" aria-label="Remove row" onClick={() => setD((p) => ({ ...p, rows: p.rows.filter((_, j) => j !== i) }))} className="cursor-pointer rounded-lg p-2 text-muted hover:bg-soft"><Trash2 size={15} /></button>
            </div>
          ))}
          <Btn size="sm" onClick={() => setD((p) => ({ ...p, rows: [...p.rows, row(cfg)] }))}><Plus size={14} />Add row</Btn>
        </div>
        {(cfg.tax || cfg.discount) && <div className="grid gap-3 sm:grid-cols-3">{cfg.tax && <><Field label="Tax name"><Input value={d.taxName} onChange={(e) => set('taxName', e.target.value)} /></Field><Field label="Tax %"><Input type="number" value={d.tax} onChange={(e) => set('tax', e.target.value)} /></Field></>}{cfg.discount && <Field label="Discount %"><Input type="number" value={d.disc} onChange={(e) => set('disc', e.target.value)} /></Field>}</div>}
        {cfg.method && <Field label="Payment method"><Select value={d.method} onChange={(e) => set('method', e.target.value)}>{['UPI', 'Cash', 'Card', 'Bank transfer', 'Cheque', 'Other'].map((m) => <option key={m}>{m}</option>)}</Select></Field>}
        <Field label={cfg.notesLabel}><Textarea className="h-24 w-full !font-sans" value={d.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
        <div className="flex flex-wrap items-center gap-3"><Field label="Accent color"><input type="color" className="h-10 w-16" value={d.color} onChange={(e) => set('color', e.target.value)} /></Field>{cfg.prices && <p className="ml-auto text-sm font-semibold">Total {money(total, d.cur)}</p>}</div>
        <Btn variant="primary" onClick={save}><Download size={15} />Download PDF</Btn>
      </div>
      <div className="min-h-[34rem]"><div className="label">Preview</div>{pages.length ? <div className="max-h-[48rem] space-y-3 overflow-auto rounded-xl bg-soft p-3">{pages.map((u, i) => <img key={i} src={u} alt={`Page ${i + 1} preview`} className="w-full bg-white shadow" />)}</div> : <div className="grid h-96 place-items-center rounded-xl bg-soft text-sm text-muted">Building preview…</div>}<p className="mt-2 text-[13px] text-muted">Currency is shown as a code (INR, USD…) because PDF base fonts have no symbols like ₹. Text supports Latin characters.</p></div>
    </div>
  )
}
