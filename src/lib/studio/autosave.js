// Keeps the open project in this browser (IndexedDB), so a refresh or a closed tab does not lose it.
const LIMIT = 400e6 // bigger projects are not saved: it would fill the disk quota
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('tabkit-studio', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files') }
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)
})
const run = async (stores, mode, work) => {
  const db = await open()
  try { return await new Promise((ok, no) => { const t = db.transaction(stores, mode), out = work(...stores.map((s) => t.objectStore(s))); t.oncomplete = () => ok(out?.result); t.onerror = t.onabort = () => no(t.error) }) } finally { db.close() }
}
const saved = {} // name -> ids already stored in this visit
// files: { id: File }. Resolves to true when saved.
export async function saveProject(name, doc, files) {
  const ids = Object.keys(files)
  if (ids.reduce((s, id) => s + files[id].size, 0) > LIMIT) return false
  try {
    const have = (saved[name] ||= new Set())
    await run(['docs', 'files'], 'readwrite', (d, f) => {
      ids.filter((id) => !have.has(id)).forEach((id) => f.put(files[id], `${name}/${id}`))
      d.put({ doc, ids, at: Date.now() }, name)
    })
    ids.forEach((id) => have.add(id))
    return true
  } catch { return false }
}
export async function loadProject(name) {
  try {
    const rec = await run(['docs'], 'readonly', (d) => d.get(name))
    if (!rec) return null
    const files = {}
    for (const id of rec.ids) { files[id] = await run(['files'], 'readonly', (f) => f.get(`${name}/${id}`)); if (!files[id]) return null }
    return { ...rec, files }
  } catch { return null }
}
export const peekProject = (name) => run(['docs'], 'readonly', (d) => d.get(name)).then((r) => r && { at: r.at }).catch(() => null)
export async function dropProject(name) {
  delete saved[name]
  try { await run(['docs', 'files'], 'readwrite', (d, f) => { d.delete(name); f.delete(IDBKeyRange.bound(`${name}/`, `${name}/\uffff`)) }) } catch { /* nothing saved */ }
}
