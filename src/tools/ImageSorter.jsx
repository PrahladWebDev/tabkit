import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, FolderOpen, Play, Plus, RotateCcw, Square, X } from 'lucide-react'
import { Btn, Dropzone, Input, Range } from '../components/UI.jsx'
import { DEFAULT_FOLDERS, OTHER, buildZip, classify, isImage, labelsOf, readImage } from '../lib/imagesort.js'
import { useLocal } from '../lib/store.js'
import { downloadBlob, formatBytes } from '../lib/utils.js'

const PREVIEW = 18
const UNREADABLE = 'unreadable'
const ERR = 'text-sm text-[#c92a2a] dark:text-[#ff8787]'
let nextId = 1

// Small promise wrapper around the model worker.
function useModel(onProgress) {
  const ref = useRef(null)
  const stop = useCallback(() => {
    const m = ref.current
    if (!m) return
    ref.current = null
    m.worker.terminate()
    m.waiting.forEach((p) => p.reject(new Error('stopped')))
  }, [])
  useEffect(() => stop, [stop])
  const call = useCallback((job, args = {}, transfer = []) => {
    if (!ref.current) {
      const m = { worker: new Worker(new URL('../workers/clip.worker.js', import.meta.url), { type: 'module' }), waiting: new Map(), n: 0 }
      m.worker.onmessage = ({ data }) => {
        if (data.type === 'progress') return onProgress(data)
        const p = m.waiting.get(data.id)
        m.waiting.delete(data.id)
        data.type === 'done' ? p?.resolve(data.result) : p?.reject(new Error(data.message))
      }
      m.worker.onerror = () => { m.waiting.forEach((p) => p.reject(new Error('worker'))); m.waiting.clear(); if (ref.current === m) ref.current = null; m.worker.terminate() }
      ref.current = m
    }
    const m = ref.current, id = ++m.n
    return new Promise((resolve, reject) => { m.waiting.set(id, { resolve, reject }); m.worker.postMessage({ id, job, ...args }, transfer) })
  }, [onProgress])
  return call
}

function Group({ name, items, folders, onMove, onZip, busy }) {
  const [all, setAll] = useState(false)
  return (
    <section>
      <div className="mb-2 flex items-center gap-2">
        <h3 className="min-w-0 truncate font-display text-lg font-semibold">{name}</h3>
        <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-semibold text-muted">{items.length}</span>
        <Btn size="sm" className="ml-auto" disabled={busy} onClick={onZip} aria-label={`Download ${name} as ZIP`}><Download size={14} />ZIP</Btn>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {(all ? items : items.slice(0, PREVIEW)).map((x) => (
          <li key={x.id} className="min-w-0">
            {x.thumb ? <img src={x.thumb} alt={x.file.name} loading="lazy" className="aspect-square w-full rounded-xl border border-line object-cover" />
              : <div className="grid aspect-square w-full place-items-center rounded-xl border border-line bg-soft p-2 text-center text-xs text-muted">No preview</div>}
            <p className="mt-1 truncate text-xs text-muted" title={x.file.name}>{x.file.name}</p>
            {x.vec && (
              <select aria-label={`Folder for ${x.file.name}`} value={x.folder} onChange={(e) => onMove(x.id, e.target.value)} className="input mt-1 cursor-pointer !px-2 !py-1 !text-xs">
                {folders.map((f) => <option key={f.id} value={f.id}>{f.name || 'Untitled'}</option>)}
                <option value={OTHER}>{OTHER}</option>
              </select>
            )}
          </li>
        ))}
      </ul>
      {items.length > PREVIEW && <Btn size="sm" className="mt-3" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${items.length}`}</Btn>}
    </section>
  )
}

export default function ImageSorter() {
  const [folders, setFolders] = useLocal('tk-image-sorter', DEFAULT_FOLDERS)
  const [items, setItems] = useState([]) // { id, file, thumb, vec, bad, moved }
  const [textVecs, setTextVecs] = useState(() => new Map())
  const [min, setMin] = useState(25)
  const [phase, setPhase] = useState('idle') // idle | loading | sorting
  const [dl, setDl] = useState(null)
  const [zipping, setZipping] = useState(null)
  const [err, setErr] = useState('')
  const [ready, setReady] = useState(false)
  const dirInput = useRef(null)
  const run = useRef(0)
  const call = useModel(setDl)
  useEffect(() => () => { run.current++ }, [])

  const add = useCallback((list) => {
    const f = [...list].filter(isImage)
    setErr(f.length ? '' : 'No images found there.')
    if (f.length) setItems((x) => [...x, ...f.map((file) => ({ id: nextId++, file }))])
  }, [])

  const labels = useMemo(() => [...new Set(folders.flatMap(labelsOf))], [folders])
  const missing = useMemo(() => labels.filter((l) => !textVecs.has(l)), [labels, textVecs])
  // Folder edits only need the new descriptions read, not the images again.
  useEffect(() => {
    if (!ready || !missing.length) return
    let live = true
    const t = setTimeout(async () => {
      try {
        const v = await call('text', { labels: missing })
        if (live) setTextVecs((m) => new Map([...m, ...missing.map((l, i) => [l, v[i]])]))
      } catch { if (live) setErr('The folder descriptions could not be read. Try editing them again.') }
    }, 500)
    return () => { live = false; clearTimeout(t) }
  }, [ready, missing, call])

  const todo = items.filter((x) => !x.vec && !x.bad)
  const done = items.length - todo.length

  const start = async () => {
    const me = ++run.current, live = () => run.current === me
    setErr(''); setPhase('loading')
    try { await call('load') } catch {
      if (live()) { setPhase('idle'); setDl(null); setErr('The sorting model could not be loaded. Check your connection and try again.') }
      return
    }
    setReady(true)
    if (!live()) return
    setPhase('sorting')
    let patch = new Map(), last = performance.now()
    const flush = () => { const p = patch; patch = new Map(); last = performance.now(); if (p.size) setItems((x) => x.map((i) => (p.has(i.id) ? { ...i, ...p.get(i.id) } : i))) }
    for (const it of todo) {
      if (!live()) break
      let img
      try { img = await readImage(it.file) } catch { patch.set(it.id, { bad: true }); continue }
      try {
        const { thumb, ...px } = img
        patch.set(it.id, { vec: await call('image', px, [px.data]), thumb })
      } catch {
        if (live()) setErr('Sorting stopped because the model ran into a problem. Press Continue to carry on.')
        break
      }
      if (performance.now() - last > 300) flush()
    }
    flush()
    if (live()) setPhase('idle')
  }
  const stop = () => { run.current++; setPhase('idle') }
  const clear = () => { stop(); setItems([]); setErr('') }

  const groups = useMemo(() => {
    const ids = new Set(folders.map((f) => f.id)), by = new Map()
    const put = (k, x) => by.set(k, [...(by.get(k) || []), x])
    if (textVecs.size) for (const x of items) {
      if (x.bad) { put(UNREADABLE, x); continue }
      if (!x.vec) continue
      const c = classify(x.vec, folders, textVecs)
      const auto = c.score * 100 >= min ? c.id : OTHER
      const folder = x.moved && (x.moved === OTHER || ids.has(x.moved)) ? x.moved : auto
      put(folder, { ...x, folder })
    }
    const rank = (k) => (k === UNREADABLE ? 2 : k === OTHER ? 1 : 0)
    return [...by].map(([id, list]) => ({ id, list, name: folders.find((f) => f.id === id)?.name.trim() || (ids.has(id) ? 'Untitled' : id) }))
      .sort((a, b) => rank(a.id) - rank(b.id) || b.list.length - a.list.length)
  }, [items, folders, textVecs, min])

  const zip = async (list, name) => {
    setErr(''); setZipping(0)
    try { downloadBlob(await buildZip(list.map((g) => ({ name: g.name, files: g.list.map((x) => x.file) })), setZipping), `${name}.zip`) }
    catch { setErr('The ZIP could not be made, probably because it is too big for this device. Download the folders one at a time instead.') }
    setZipping(null)
  }
  const edit = (id, k, v) => setFolders((x) => x.map((f) => (f.id === id ? { ...f, [k]: v } : f)))
  const busy = phase !== 'idle'
  const pct = phase === 'loading' ? (dl?.total ? (dl.loaded / dl.total) * 100 : 0) : items.length ? (done / items.length) * 100 : 0

  return (
    <div className="space-y-5">
      <Dropzone accept="image/*" multiple onFiles={add} title={items.length ? 'Add more images' : 'Drop images here'} hint="JPG, PNG, WebP, GIF, AVIF or SVG" />
      <div className="flex flex-wrap items-center gap-3">
        <Btn onClick={() => dirInput.current?.click()}><FolderOpen size={15} />Choose a whole folder</Btn>
        <input ref={(el) => { dirInput.current = el; el?.setAttribute('webkitdirectory', '') }} type="file" hidden multiple onChange={(e) => { add(e.target.files); e.target.value = '' }} />
        {items.length > 0 && <span className="text-sm text-muted">{items.length} image{items.length > 1 ? 's' : ''}, {formatBytes(items.reduce((s, x) => s + x.file.size, 0))}</span>}
      </div>

      <details className="rounded-xl border border-line">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">Edit folders ({folders.length})</summary>
        <div className="space-y-3 border-t border-line p-4">
          <p className="text-sm text-muted">Describe what belongs in each folder, separated by commas. Keeping only the folders you need makes sorting more accurate.</p>
          {folders.map((f) => (
            <div key={f.id} className="flex gap-2">
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[160px_minmax(0,1fr)]">
                <Input aria-label="Folder name" placeholder="Folder name" value={f.name} onChange={(e) => edit(f.id, 'name', e.target.value)} />
                <Input aria-label={`What belongs in ${f.name || 'this folder'}`} placeholder="a photo of a dog, a photo of a puppy" value={f.desc} onChange={(e) => edit(f.id, 'desc', e.target.value)} />
              </div>
              <button type="button" aria-label={`Remove ${f.name || 'folder'}`} onClick={() => setFolders((x) => x.filter((y) => y.id !== f.id))} className="cursor-pointer self-start rounded-lg p-2.5 hover:bg-soft"><X size={16} /></button>
            </div>
          ))}
          <div className="flex flex-wrap gap-3">
            <Btn size="sm" onClick={() => setFolders((x) => [...x, { id: `f${Date.now()}`, name: '', desc: '' }])}><Plus size={14} />Add folder</Btn>
            <Btn size="sm" onClick={() => setFolders(DEFAULT_FOLDERS)}><RotateCcw size={14} />Reset to default</Btn>
          </div>
        </div>
      </details>

      {items.length > 0 && (
        <>
          <div className="max-w-md"><Range label="How sure it must be, or the image goes to “other”" value={min} onChange={setMin} min={0} max={90} step={5} suffix="%" /></div>
          <div className="flex flex-wrap items-center gap-3">
            {busy ? <Btn variant="primary" onClick={stop}><Square size={15} />Stop</Btn>
              : todo.length > 0 && <Btn variant="primary" disabled={!labels.length} onClick={start}><Play size={15} />{done ? `Continue (${todo.length} left)` : `Sort ${items.length} image${items.length > 1 ? 's' : ''}`}</Btn>}
            {groups.length > 0 && !busy && <Btn variant={todo.length ? 'ghost' : 'primary'} disabled={zipping !== null} onClick={() => zip(groups, 'sorted-images')}><Download size={15} />{zipping !== null ? `Zipping… ${zipping}%` : 'Download all as ZIP'}</Btn>}
            <Btn onClick={clear}>Clear</Btn>
          </div>
          {!ready && !busy && <p className="text-sm text-muted">The first sort downloads a model of about 160 MB, which your browser keeps for next time. Your images stay on this device.</p>}
        </>
      )}
      {busy && (
        <div role="status">
          <div className="h-2 overflow-hidden rounded-full bg-soft"><div className="h-full bg-accent transition-[width]" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1.5 text-sm text-muted">{phase === 'loading' ? (dl ? `Getting the model ready: ${formatBytes(dl.loaded)} of ${formatBytes(dl.total)}` : 'Getting the model ready…') : `Sorted ${done} of ${items.length}`}</p>
        </div>
      )}
      {err && <p className={ERR} role="alert">{err}</p>}

      {groups.map((g) => (
        <Group key={g.id} name={g.name} items={g.list} folders={folders} busy={zipping !== null || busy}
          onMove={(id, to) => setItems((x) => x.map((i) => (i.id === id ? { ...i, moved: to } : i)))} onZip={() => zip([g], g.name)} />
      ))}
    </div>
  )
}
