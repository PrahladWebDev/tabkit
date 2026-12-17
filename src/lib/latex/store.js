// Projects live in IndexedDB in this browser. Nothing is sent anywhere.
const DB = 'tabkit-latex'
let opening
function db() {
  return (opening ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => {
      const d = r.result
      d.createObjectStore('projects', { keyPath: 'id' })
      d.createObjectStore('files', { keyPath: ['pid', 'path'] })
      d.createObjectStore('versions', { keyPath: 'id' }).createIndex('pid', 'pid')
    }
    r.onsuccess = () => res(r.result)
    r.onerror = () => { opening = null; rej(r.error) }
  }))
}
async function tx(stores, mode, fn) {
  const d = await db(), t = d.transaction(stores, mode)
  const out = fn(...[].concat(stores).map((s) => t.objectStore(s)))
  return new Promise((res, rej) => { t.oncomplete = () => res(out?.result ?? out); t.onerror = t.onabort = () => rej(t.error) })
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
const range = (pid) => IDBKeyRange.bound([pid], [pid, []])

export const listProjects = async () => (await tx('projects', 'readonly', (s) => s.getAll())).sort((a, b) => b.updated - a.updated)
export const saveProject = (p) => tx('projects', 'readwrite', (s) => { s.put({ ...p, updated: Date.now() }) })
export const loadFiles = async (pid) => Object.fromEntries((await tx('files', 'readonly', (s) => s.getAll(range(pid)))).map((f) => [f.path, f.data]))
export const saveFile = (pid, path, data) => tx('files', 'readwrite', (s) => { s.put({ pid, path, data }) })
export const removeFile = (pid, path) => tx('files', 'readwrite', (s) => { s.delete([pid, path]) })
export const replaceFiles = (pid, files) => tx('files', 'readwrite', (s) => { s.delete(range(pid)); for (const [path, data] of Object.entries(files)) s.put({ pid, path, data }) })
export async function createProject({ name, files, main, engine }) {
  const p = { id: uid(), name, main: main || findMain(files), engine: engine || guessEngine(files), created: Date.now(), updated: Date.now() }
  await tx(['projects', 'files'], 'readwrite', (ps, fs) => { ps.put(p); for (const [path, data] of Object.entries(files)) fs.put({ pid: p.id, path, data }) })
  return p
}
export async function deleteProject(id) {
  const v = await listVersions(id)
  return tx(['projects', 'files', 'versions'], 'readwrite', (p, f, vs) => { p.delete(id); f.delete(range(id)); v.forEach((x) => vs.delete(x.id)) })
}
export const listVersions = async (pid) => (await tx('versions', 'readonly', (s) => s.index('pid').getAll(pid))).sort((a, b) => b.at - a.at)
export async function saveVersion(pid, files, label, main) {
  await tx('versions', 'readwrite', (s) => { s.put({ id: uid(), pid, at: Date.now(), label, files: { ...files }, main }) })
  const old = (await listVersions(pid)).slice(30)
  if (old.length) await tx('versions', 'readwrite', (s) => { old.forEach((v) => s.delete(v.id)) })
}

/* ---------- files ---------- */
const TEXT = /\.(tex|ltx|bib|sty|cls|bst|bbl|txt|md|csv|dat|def|clo|cfg|tikz|json|py|js|c|cpp|java|r|m|sql|xml|html|css|ya?ml)$/i
export const isText = (path) => TEXT.test(path)
export const isImage = (path) => /\.(png|jpe?g|pdf)$/i.test(path)
export function findMain(files) {
  const tex = Object.keys(files).filter((p) => /\.(tex|ltx)$/i.test(p) && /^[^%\n]*\\documentclass/m.test(files[p]))
  const depth = (p) => p.split('/').length
  return tex.find((p) => p === 'main.tex') || tex.sort((a, b) => depth(a) - depth(b) || /main/i.test(b) - /main/i.test(a) || a.localeCompare(b))[0] || Object.keys(files).find((p) => /\.tex$/i.test(p)) || ''
}
export const guessEngine = (files) => (Object.entries(files).some(([p, d]) => /\.(tex|sty|cls)$/i.test(p) && typeof d === 'string' && /^[^%\n]*\\(usepackage|RequirePackage)(\[[^\]]*\])?\{[^}]*(fontspec|polyglossia|unicode-math|xeCJK)/m.test(d)) ? 'xelatex' : 'pdflatex')
export const cleanPath = (p) => p.replace(/\\/g, '/').split('/').map((s) => s.trim()).filter((s) => s && s !== '.' && s !== '..').join('/')

async function toPng(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = url; await img.decode()
    const c = document.createElement('canvas'), svg = /svg/.test(file.type), k = svg ? Math.max(1, 1600 / (img.naturalWidth || 300)) : 1
    c.width = Math.round((img.naturalWidth || 300) * k); c.height = Math.round((img.naturalHeight || 300) * k)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer())
  } finally { URL.revokeObjectURL(url) }
}
// TeX reads PNG, JPG and PDF. Other pictures are turned into PNG on the way in.
export async function readUpload(file, path = file.name) {
  path = cleanPath(path)
  if (isText(path)) return { path, data: await file.text() }
  if (/\.(webp|gif|svg|avif|bmp)$/i.test(path)) return { path: path.replace(/\.[^.]+$/, '.png'), data: await toPng(file), converted: true }
  return { path, data: new Uint8Array(await file.arrayBuffer()) }
}
export async function readZip(file) {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(file)
  let list = Object.values(zip.files).filter((f) => !f.dir && !/(^|\/)(__MACOSX|\.git|\.DS_Store)/.test(f.name) && cleanPath(f.name))
  const root = list[0]?.name.split('/')[0]
  const strip = list.length && list.every((f) => f.name.startsWith(`${root}/`)) ? root.length + 1 : 0
  const files = {}
  for (const f of list) { const path = cleanPath(f.name.slice(strip)); files[path] = isText(path) ? await f.async('string') : await f.async('uint8array') }
  return files
}
export async function writeZip(files) {
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  for (const [p, d] of Object.entries(files)) zip.file(p, d)
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}
