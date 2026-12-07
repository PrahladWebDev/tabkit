import { PDFDocument } from 'pdf-lib'

let loaded
export function pdfjs() {
  if (!loaded) loaded = (async () => {
    const m = await import('pdfjs-dist')
    m.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    return m
  })()
  return loaded
}
export async function openPdf(file) {
  const m = await pdfjs()
  return m.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
}
export async function renderPage(doc, n, scale, canvas) {
  const page = await doc.getPage(n), vp = page.getViewport({ scale })
  const c = canvas || document.createElement('canvas')
  c.width = Math.round(vp.width); c.height = Math.round(vp.height)
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise
  return c
}
export const loadLib = async (file, opts = {}) => PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, ...opts })
// Helvetica / Times / Courier only know Windows-1252. Swap look-alikes, replace the rest with "?".
export const winAnsi = (s) => String(s).replace(/[‘’‚]/g, "'").replace(/[“”„]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/•/g, '*').replace(/\t/g, '    ').replace(/[^\x0a\x20-\x7e\xa0-\xff]/g, '?')
export const hexToRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] }
export const pdfOk = 'application/pdf,.pdf'
export const MM = 72 / 25.4
