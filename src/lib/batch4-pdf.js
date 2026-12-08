// Batch 4: PDF logic kept free of React so it can be tested on its own.
import { PDFDocument } from 'pdf-lib'

export const PAGE_SIZES = { A3: [841.89, 1190.55], A4: [595.28, 841.89], A5: [419.53, 595.28], Letter: [612, 792], Legal: [612, 1008] }

// "3, 7, 10-12" -> sorted unique page numbers (1-based)
export function parsePageList(str, n) {
  const out = new Set()
  for (const part of String(str).split(',').map((x) => x.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    if (!m) throw new Error(`“${part}” is not a page number. Use numbers like 3, 7 or 10-12.`)
    const a = +m[1], b = m[2] ? +m[2] : a
    if (a < 1 || b < a || b > n) throw new Error(`“${part}” is outside this PDF, which has ${n} ${n === 1 ? 'page' : 'pages'}.`)
    for (let i = a; i <= b; i++) out.add(i)
  }
  if (!out.size) throw new Error('Enter at least one page number.')
  return [...out].sort((a, b) => a - b)
}

// modes: every-after, every-before, list-after, list-before, start, end, even
export async function addBlankPages(bytes, mode, list = '') {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true }), n = doc.getPageCount()
  const size = (i) => { const { width, height } = doc.getPage(i).getSize(); return [width, height] }
  let at = [] // [index to insert at, page whose size to copy]
  if (mode === 'every-after') for (let i = 0; i < n; i++) at.push([i + 1, i])
  else if (mode === 'every-before') for (let i = 0; i < n; i++) at.push([i, i])
  else if (mode === 'list-after') at = parsePageList(list, n).map((p) => [p, p - 1])
  else if (mode === 'list-before') at = parsePageList(list, n).map((p) => [p - 1, p - 1])
  else if (mode === 'start') at = [[0, 0]]
  else if (mode === 'end') at = [[n, n - 1]]
  else if (mode === 'even') at = n % 2 ? [[n, n - 1]] : []
  else throw new Error('Unknown mode.')
  if (!at.length) return { bytes: null, added: 0, total: n }
  const sizes = at.map(([, s]) => size(s))
  for (let k = at.length - 1; k >= 0; k--) doc.insertPage(at[k][0], sizes[k])
  return { bytes: await doc.save(), added: at.length, total: n + at.length }
}

// Scale every page to fit a standard sheet (centered, never cropped).
export async function resizePages(bytes, sizeName, orient = 'auto') {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true }), out = await PDFDocument.create()
  const [bw, bh] = PAGE_SIZES[sizeName]
  const pages = src.getPages()
  for (const pg of pages) {
    const { width, height } = pg.getSize(), land = orient === 'landscape' || (orient === 'auto' && width > height), [tw, th] = land ? [bh, bw] : [bw, bh]
    const sheet = out.addPage([tw, th])
    if (!pg.node.normalizedEntries().Contents) continue // an empty page has nothing to draw, so it stays blank
    const e = await out.embedPage(pg)
    const sc = Math.min(tw / e.width, th / e.height), w = e.width * sc, h = e.height * sc
    sheet.drawPage(e, { x: (tw - w) / 2, y: (th - h) / 2, width: w, height: h })
  }
  return { bytes: await out.save(), pages: pages.length }
}
