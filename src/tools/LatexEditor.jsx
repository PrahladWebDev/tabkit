import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Bold, ChevronDown, CircleX, Crosshair, Download, FileCode, FileText, FilePlus, FolderOpen, Heading, Image, Info, Italic, Link, List, ListOrdered, Maximize2, Minimize2, Omega, Pencil, Play, Quote, Redo2, Sigma, Square, Star, Table, Trash2, Undo2, Upload } from 'lucide-react'
import { redo, undo } from '@codemirror/commands'
import { setDiagnostics } from '@codemirror/lint'
import { Stat } from '../components/UI.jsx'
import PdfPane from '../components/latex/PdfPane.jsx'
import { Dialog, History, Projects, Symbols } from '../components/latex/Dialogs.jsx'
import { compile, packageNames, stopEngine } from '../lib/latex/engine.js'
import { EditorView, goToLine, insertAt, newState, spellEffect } from '../lib/latex/editor.js'
import { parseLog, parseSync, toPdf, toSource } from '../lib/latex/log.js'
import { EXPORTS, countWords, flatten, toHtml } from '../lib/latex/convert.js'
import { TEMPLATES, wrapOld } from '../lib/latex/templates.js'
import { cleanPath, createProject, isText, listProjects, listVersions, loadFiles, readUpload, removeFile, replaceFiles, saveFile, saveProject, saveVersion, writeZip } from '../lib/latex/store.js'
import { takePending } from '../lib/pending.js'
import { useLocal } from '../lib/store.js'
import { toast } from '../lib/toast.js'
import { downloadBlob, formatBytes } from '../lib/utils.js'

const FORMAT = [
  ['Bold (Ctrl+B)', Bold, '\\textbf{|}'], ['Italic (Ctrl+I)', Italic, '\\textit{|}'], ['Section', Heading, '\\section{|}\n'],
  ['Bulleted list', List, '\\begin{itemize}\n  \\item |\n\\end{itemize}\n'], ['Numbered list', ListOrdered, '\\begin{enumerate}\n  \\item |\n\\end{enumerate}\n'],
  ['Equation', Sigma, '\\begin{equation}\n  |\n\\end{equation}\n'],
  ['Table', Table, '\\begin{table}[htbp]\n  \\centering\n  \\caption{|}\n  \\begin{tabular}{lcc}\n    \\hline\n    A & B & C \\\\\n    \\hline\n    1 & 2 & 3 \\\\\n    \\hline\n  \\end{tabular}\n\\end{table}\n'],
  ['Link (needs the hyperref package)', Link, '\\href{https://}{|}'], ['Citation', Quote, '\\cite{|}'],
]
const tool = 'cursor-pointer rounded-lg p-1.5 text-muted hover:bg-soft hover:text-ink disabled:opacity-40'
const LEVEL = { error: [CircleX, 'text-[#c92a2a] dark:text-[#ff8787]'], warning: [AlertTriangle, 'text-[#b86e00] dark:text-[#ffc078]'], info: [Info, 'text-muted'] }
const pretty = { pdflatex: 'pdfLaTeX', xelatex: 'XeLaTeX' }
const same = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((p) => a[p] === b[p] || (a[p]?.length === b[p]?.length && typeof a[p] !== 'string' && typeof b[p] !== 'string')) }

function Menu({ label, children, className = '' }) {
  const ref = useRef(null)
  useEffect(() => { const h = (e) => { if (ref.current?.open && !ref.current.contains(e.target)) ref.current.open = false }; document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h) }, [])
  return (
    <details ref={ref} className={`relative ${className}`}>
      <summary className="btn btn-ghost btn-sm list-none [&::-webkit-details-marker]:hidden">{label}<ChevronDown size={14} /></summary>
      <div onClick={() => { ref.current.open = false }} className="absolute left-0 z-20 mt-1 w-52 sm:left-auto sm:right-0 rounded-xl border border-line bg-surface p-1 shadow-xl">{children}</div>
    </details>
  )
}
const Item = (p) => <button type="button" {...p} className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm hover:bg-soft disabled:opacity-40" />

export default function LatexEditor() {
  const [project, setProject] = useState(null)
  const [paths, setPaths] = useState([]) // file list; contents are in files.current
  const [active, setActive] = useState('')
  const [rev, setRev] = useState(0) // bumps when text changes, for the outline
  const [dialog, setDialog] = useState('')
  const [full, setFull] = useState(false)
  const [tab, setTab] = useState('code') // phones show one pane at a time: files | code | pdf
  const [side, setSide] = useState('pdf') // right pane: pdf | log
  const [raw, setRaw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [dl, setDl] = useState(null)
  const [result, setResult] = useState(null) // { pdf, log, issues, sync, ms }
  const [err, setErr] = useState('')
  const [line, setLine] = useState(1)
  const [split, setSplit] = useLocal('tk-latex-split', 50)
  const [auto, setAuto] = useLocal('tk-latex-auto', false)
  const [spell, setSpell] = useLocal('tk-latex-spell', false)
  const [used, setUsed] = useLocal('tk-latex-used', false)

  const files = useRef({}), states = useRef({}), view = useRef(null), host = useRef(null), pdf = useRef(null), row = useRef(null)
  const now = useRef({}), timers = useRef({}), dirty = useRef(new Set()), lastSaved = useRef(null)
  now.current = { project, active, auto, spell, busy, used }

  const persist = useCallback(async () => {
    clearTimeout(timers.current.save)
    const { project: p } = now.current, list = [...dirty.current]
    dirty.current.clear()
    if (!p || !list.length) return
    try { for (const f of list) if (f in files.current) await saveFile(p.id, f, files.current[f]); await saveProject(p) }
    catch { setErr('Your changes could not be saved in this browser. It may be out of storage. Download a ZIP to keep them.') }
  }, [])

  /* ---------- compile ---------- */
  const run = useCallback(async () => {
    const { project: p, busy: b } = now.current
    if (!p) return
    if (b) { now.current.again = true; return }
    if (!p.main || !(p.main in files.current)) { setErr('Choose the main file first: press the star next to a .tex file.'); return }
    now.current.busy = true
    setBusy(true); setErr(''); setNote('Starting'); setDl(null); persist()
    const t = performance.now(), snapshot = { ...files.current }
    try {
      const r = await compile({ project: p.id, files: snapshot, main: p.main, engine: p.engine }, (e) => { if (e.progress) setDl(e.progress); if (e.status) { setNote(e.status); if (e.status !== 'Getting LaTeX packages' && !e.status.startsWith('Starting')) setDl(null) } })
      if (now.current.project?.id !== p.id) return
      setUsed(true)
      const issues = parseLog(r.log, r.bib, r.dir)
      setResult((old) => ({ pdf: r.pdf || old?.pdf, fresh: !!r.pdf, log: r.log + (r.bib ? `\n\n${r.bib}` : ''), issues, sync: parseSync(r.synctex, r.dir), ms: performance.now() - t }))
      setSide(r.pdf ? (s) => s : 'log')
      if (r.pdf) {
        const last = (await listVersions(p.id))[0]
        if (!last || (Date.now() - last.at > 6e5 && !same(last.files, snapshot))) await saveVersion(p.id, snapshot, 'Automatic', p.main)
      }
    } catch (e) {
      if (e.message !== 'stopped' && e.message !== 'busy') { stopEngine(); setErr(/download|fetch|import|load/i.test(e.message) ? 'The LaTeX engine could not be downloaded. Check your connection and try again.' : `The LaTeX engine stopped: ${e.message}`) }
    } finally {
      setBusy(false); setDl(null)
      const again = now.current.again
      now.current.again = false; now.current.busy = false
      if (again) setTimeout(() => runRef.current(), 0)
    }
  }, [persist])
  const runRef = useRef(run); runRef.current = run
  const stop = () => { now.current.again = false; stopEngine() }

  /* ---------- editor ---------- */
  const showDiagnostics = useCallback((issues, path) => {
    const v = view.current
    if (!v) return
    const doc = v.state.doc
    v.dispatch(setDiagnostics(v.state, (issues || []).filter((i) => i.file === path && i.line > 0 && i.line <= doc.lines && i.level !== 'info').map((i) => { const l = doc.line(i.line); return { from: l.from, to: l.to, severity: i.level, message: i.msg + (i.hint ? `\n${i.hint}` : '') } })))
  }, [])
  const open = useCallback((path) => {
    const v = view.current, prev = now.current.active
    if (!v || !(path in files.current)) return
    if (prev && prev in files.current && states.current[prev]) states.current[prev] = v.state
    setActive(path); now.current.active = path
    if (!isText(path)) return
    v.setState(states.current[path] ||= newState({
      doc: files.current[path], tex: /\.(tex|ltx|sty|cls|tikz|bib|bbl|def|clo)$/i.test(path), spellcheck: now.current.spell,
      onChange: (text) => {
        files.current[path] = text; dirty.current.add(path); setRev((n) => n + 1)
        clearTimeout(timers.current.save); timers.current.save = setTimeout(persist, 500)
        clearTimeout(timers.current.auto); if (now.current.auto && now.current.used) timers.current.auto = setTimeout(() => runRef.current(), 1500)
      },
      onCompile: () => runRef.current(), onCursor: setLine, getFiles: () => files.current, getPackages: packageNames,
    }))
    v.dispatch({ effects: spellEffect(now.current.spell) })
    setLine(v.state.doc.lineAt(v.state.selection.main.head).number)
  }, [persist])
  useEffect(() => { if (isText(active)) showDiagnostics(result?.issues, active) }, [result, active, showDiagnostics])
  useEffect(() => { view.current?.dispatch({ effects: spellEffect(spell) }) }, [spell])

  /* ---------- projects ---------- */
  const openProject = useCallback(async (p) => {
    await persist()
    if (now.current.busy) stopEngine()
    clearTimeout(timers.current.auto)
    files.current = await loadFiles(p.id)
    states.current = {}; now.current.active = ''
    setProject(p); now.current.project = p
    setPaths(Object.keys(files.current).sort()); setResult(null); setErr(''); setSide('pdf'); setDialog('')
    try { localStorage.setItem('tk-latex-open', p.id) } catch { /* storage unavailable */ }
    open(p.main in files.current ? p.main : Object.keys(files.current).find(isText) || '')
    setRev((n) => n + 1)
    if (now.current.used) setTimeout(() => runRef.current(), 50) // the engine is already cached, so show the PDF right away
  }, [open, persist])

  useEffect(() => {
    let live = true
    view.current = new EditorView({ parent: host.current })
    ;(async () => {
      const dropped = takePending().filter((f) => /\.(tex|txt)$/i.test(f.name))[0]
      const list = await listProjects()
      let p, id = ''
      try { id = localStorage.getItem('tk-latex-open') } catch { /* storage unavailable */ }
      if (dropped) p = await createProject({ name: dropped.name.replace(/\.[^.]+$/, ''), files: { 'main.tex': wrapOld(await dropped.text()) } })
      else if (list.length) p = list.find((x) => x.id === id) || list[0]
      else {
        let old = null
        try { old = localStorage.getItem('tabkit-latex') } catch { /* storage unavailable */ }
        if (!live) return
        p = await createProject(old ? { name: 'My document', files: { 'main.tex': wrapOld(old) } } : { name: 'My document', files: TEMPLATES[0].files })
      }
      if (live) await openProject(p)
    })().catch(() => live && setErr('This browser is blocking storage, so projects cannot be opened. Try a normal window instead of a private one.'))
    const save = () => persist()
    document.addEventListener('visibilitychange', save); window.addEventListener('pagehide', save)
    return () => { live = false; persist(); stopEngine(); view.current.destroy(); view.current = null; document.removeEventListener('visibilitychange', save); window.removeEventListener('pagehide', save); clearTimeout(timers.current.auto) }
  }, [])
  useEffect(() => { if (!full) return; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o } }, [full])

  const update = (patch) => { const p = { ...now.current.project, ...patch }; setProject(p); now.current.project = p; saveProject(p) }
  const refresh = () => { setPaths(Object.keys(files.current).sort()); setRev((n) => n + 1) }

  /* ---------- files ---------- */
  const freeName = (p) => { let n = p; const d = p.lastIndexOf('.'); for (let i = 1; n in files.current; i++) n = d > 0 ? `${p.slice(0, d)}-${i}${p.slice(d)}` : `${p}-${i}`; return n }
  const put = async (path, data) => { files.current[path] = data; delete states.current[path]; await saveFile(now.current.project.id, path, data) }
  const addFile = async () => {
    let p = cleanPath(window.prompt('File name. Use a slash for a folder, like chapters/one.tex', '') || '')
    if (!p) return
    if (!/\.[^./]+$/.test(p)) p += '.tex'
    if (p in files.current) { open(p); return }
    if (!isText(p)) { toast('Only text files can be created here. Upload pictures instead.'); return }
    await put(p, ''); refresh(); open(p); setTab('code')
  }
  const upload = async (list) => {
    const added = []
    for (const f of list) {
      try { const r = await readUpload(f); const keep = r.path in files.current && !window.confirm(`Replace ${r.path}?`); const path = keep ? freeName(r.path) : r.path; await put(path, r.data); added.push(path); if (path === now.current.active) { now.current.active = ''; open(path) } } catch { setErr(`${f.name} could not be added.`) }
    }
    if (added.length) { refresh(); toast(added.length > 1 ? `${added.length} files added` : `${added[0]} added`) }
    return added
  }
  const rename = async (path) => {
    const p = cleanPath(window.prompt('New name or folder', path) || '')
    if (!p || p === path) return
    if (p in files.current) { toast('That name is already used.'); return }
    const was = now.current.active === path
    await persist()
    const data = files.current[path]
    await put(p, data); delete files.current[path]; delete states.current[path]; await removeFile(now.current.project.id, path)
    if (now.current.project.main === path) update({ main: p })
    refresh(); if (was) { now.current.active = ''; open(p) }
  }
  const remove = async (path) => {
    if (!window.confirm(`Delete ${path}?`)) return
    dirty.current.delete(path); delete files.current[path]; delete states.current[path]
    await removeFile(now.current.project.id, path); refresh()
    if (now.current.active === path) { now.current.active = ''; setActive(''); open(now.current.project.main in files.current ? now.current.project.main : Object.keys(files.current).find(isText) || '') }
  }
  const insertImage = async (e) => {
    const added = await upload([...e.target.files]); e.target.value = ''
    if (added.length && view.current) insertAt(view.current, added.map((p) => `\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=0.8\\linewidth]{${p}}\n  \\caption{|}\n\\end{figure}\n`)[0])
  }
  const restore = async (v) => {
    await persist()
    const p = now.current.project
    await saveVersion(p.id, files.current, 'Before restoring', p.main)
    await replaceFiles(p.id, v.files)
    const next = { ...p, main: v.main || p.main }
    await saveProject(next); await openProject(next)
    toast('Version restored')
  }

  /* ---------- moving between source and PDF ---------- */
  const goTo = (file, n) => { if (file && file in files.current) { if (file !== now.current.active) open(file); setTab('code'); if (n) setTimeout(() => goToLine(view.current, n), 0) } }
  const pick = (page, x, y) => { const s = toSource(result?.sync, page, x, y); if (s) goTo(s.file, s.line) }
  const showInPdf = () => { setSide('pdf'); setTab('pdf'); const at = toPdf(result?.sync, active, line); at ? setTimeout(() => pdf.current?.show(at), 60) : toast('Recompile first to find this line in the PDF') }

  /* ---------- downloads ---------- */
  const base = (project?.name || 'document').replace(/[\\/:*?"<>|]/g, '_')
  const savePdf = () => downloadBlob(new Blob([result.pdf], { type: 'application/pdf' }), `${base}.pdf`)
  const exportAs = (k) => { const [data, ext, type] = EXPORTS[k](toHtml(flatten(files.current, project.main))); downloadBlob(new Blob([data], { type }), `${base}.${ext}`) }

  const outline = useMemo(() => {
    const s = files.current[active]
    if (typeof s !== 'string' || !/\.(tex|ltx)$/i.test(active)) return []
    return s.split('\n').flatMap((l, i) => { const m = l.match(/^\s*\\(part|chapter|(?:sub)*section|frametitle|begin\{frame\})\*?(?:\[[^\]]*\])?\{((?:[^{}]|\{[^{}]*\})*)\}/); return m ? [{ line: i + 1, title: m[2].replace(/\\[a-zA-Z]+\s*|[{}]/g, '') || '…', depth: m[1] === 'part' || m[1] === 'chapter' ? 0 : (m[1].match(/sub/g) || []).length + 1 }] : [] })
  }, [active, rev])
  const words = useMemo(() => (dialog === 'words' && project ? countWords(flatten(files.current, project.main)) : null), [dialog, rev, project])
  const issues = result?.issues || [], nErr = issues.filter((i) => i.level === 'error').length, nWarn = issues.filter((i) => i.level === 'warning').length
  const bin = active && !isText(active)
  const preview = useMemo(() => (bin && /\.(png|jpe?g)$/i.test(active) ? URL.createObjectURL(new Blob([files.current[active]])) : ''), [active, bin])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const drag = (e) => {
    e.preventDefault()
    const r = row.current.getBoundingClientRect()
    const move = (ev) => setSplit(Math.min(80, Math.max(20, ((ev.clientX - r.left) / r.width) * 100)))
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.style.userSelect = '' }
    document.body.style.userSelect = 'none'
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }
  const pane = (k) => (tab === k ? 'flex' : 'hidden lg:flex')
  const pct = dl?.total ? Math.round((dl.loaded / dl.total) * 100) : 0

  return (
    <div className={full ? 'fixed inset-0 z-40 flex flex-col bg-surface p-2 sm:p-3' : 'flex h-[82dvh] min-h-[34rem] flex-col'}>
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <button type="button" onClick={() => setDialog('projects')} className="btn btn-ghost btn-sm max-w-56"><FolderOpen size={15} className="shrink-0" /><span className="truncate">{project?.name || 'Projects'}</span><ChevronDown size={14} className="shrink-0" /></button>
        <select aria-label="Compiler" value={project?.engine || 'pdflatex'} onChange={(e) => update({ engine: e.target.value })} className="input !w-auto cursor-pointer !py-1.5 !text-[13px]">{Object.entries(pretty).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-[13px]"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />Auto</label>
          {busy ? <button type="button" onClick={stop} className="btn btn-primary btn-sm"><Square size={14} />Stop</button> : <button type="button" onClick={() => run()} title="Ctrl+Enter" className="btn btn-primary btn-sm"><Play size={14} />Recompile</button>}
          <button type="button" onClick={savePdf} disabled={!result?.pdf} className="btn btn-ghost btn-sm"><Download size={14} />PDF</button>
          <Menu label="More">
            <Item onClick={() => setDialog('history')}>History</Item>
            <Item onClick={() => setDialog('words')}>Word count</Item>
            <Item onClick={() => setSpell(!spell)}>{spell ? 'Turn off spell check' : 'Turn on spell check'}</Item>
            <hr className="my-1 border-line" />
            <Item onClick={async () => downloadBlob(await writeZip(files.current), `${base}.zip`)}>Download source ZIP</Item>
            {Object.keys(EXPORTS).map((k) => <Item key={k} onClick={() => exportAs(k)}>Export {k} (basic)</Item>)}
          </Menu>
          <button type="button" aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Full screen'} onClick={() => setFull(!full)} className={tool}>{full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</button>
        </div>
      </div>

      <div className="mb-2 flex gap-1 rounded-xl bg-soft p-0.5 lg:hidden" role="tablist">
        {[['files', 'Files'], ['code', 'Code'], ['pdf', nErr ? `PDF (${nErr} error${nErr > 1 ? 's' : ''})` : 'PDF']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 cursor-pointer rounded-[10px] py-1.5 text-[13px] font-semibold ${tab === k ? 'bg-surface shadow-sm' : 'text-muted'}`}>{l}</button>)}
      </div>
      {err && <p className="mb-2 rounded-xl bg-soft px-3 py-2 text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-line">
        {/* files and outline */}
        <div className={`${pane('files')} w-full shrink-0 flex-col border-line lg:w-52 lg:border-r`}>
          <div className="flex items-center border-b border-line py-1 pl-3 pr-1 text-[13px] font-semibold"><span className="flex-1">Files</span>
            <button type="button" aria-label="New file" title="New file" className={tool} onClick={addFile}><FilePlus size={16} /></button>
            <label aria-label="Upload files" title="Upload files" className={tool}><Upload size={16} /><input type="file" multiple hidden onChange={(e) => { const l = [...e.target.files]; e.target.value = ''; upload(l) }} /></label>
          </div>
          <ul className="min-h-24 flex-1 overflow-auto p-1" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload([...e.dataTransfer.files]) }}>
            {paths.map((p, i) => {
              const parts = p.split('/'), prev = (paths[i - 1] || '').split('/'), name = parts.pop(), dir = parts.join('/'), I = isText(p) ? (/\.tex$/i.test(p) ? FileText : FileCode) : Image
              return (
                <li key={p}>
                  {dir && dir !== prev.slice(0, -1).join('/') && <div className="truncate px-2 pb-0.5 pt-1.5 text-xs font-semibold text-muted">{dir}/</div>}
                  <div className={`group flex items-center rounded-lg ${p === active ? 'bg-soft' : 'hover:bg-soft/60'} ${dir ? 'ml-2' : ''}`}>
                    <button type="button" onClick={() => { open(p); setTab('code') }} title={p} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 px-2 py-1.5 text-left text-[13px]"><I size={14} className="shrink-0 text-muted" /><span className="truncate">{name}</span></button>
                    {/\.tex$/i.test(p) && <button type="button" aria-label={p === project?.main ? `${name} is the main file` : `Make ${name} the main file`} title={p === project?.main ? 'Main file' : 'Make this the main file'} onClick={() => update({ main: p })} className={`cursor-pointer p-1 ${p === project?.main ? 'text-accent' : 'text-muted lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100'}`}><Star size={13} fill={p === project?.main ? 'currentColor' : 'none'} /></button>}
                    <button type="button" aria-label={`Rename ${name}`} onClick={() => rename(p)} className="cursor-pointer p-1 text-muted hover:text-ink lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100"><Pencil size={13} /></button>
                    <button type="button" aria-label={`Delete ${name}`} onClick={() => remove(p)} className="cursor-pointer p-1 pr-2 text-muted hover:text-ink lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100"><Trash2 size={13} /></button>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="border-y border-line px-3 py-1.5 text-[13px] font-semibold">Outline</div>
          <ul className="min-h-16 flex-1 overflow-auto p-1">
            {outline.length === 0 && <li className="px-2 py-1 text-[13px] text-muted">Sections show up here.</li>}
            {outline.map((o) => <li key={o.line}><button type="button" onClick={() => goTo(active, o.line)} style={{ paddingLeft: 8 + o.depth * 10 }} className="block w-full cursor-pointer truncate rounded-lg py-1 pr-2 text-left text-[13px] hover:bg-soft">{o.title}</button></li>)}
          </ul>
        </div>

        <div ref={row} className={`${tab === 'files' ? 'hidden lg:flex' : 'flex'} min-w-0 flex-1`}>
          {/* source */}
          <div className={`${pane('code')} min-w-0 flex-col max-lg:!w-full`} style={{ width: `${split}%` }}>
            <div className="flex items-center gap-0.5 overflow-x-auto border-b border-line px-1.5 py-1">
              <button type="button" aria-label="Undo" title="Undo" className={tool} onClick={() => { undo(view.current); view.current.focus() }}><Undo2 size={16} /></button>
              <button type="button" aria-label="Redo" title="Redo" className={tool} onClick={() => { redo(view.current); view.current.focus() }}><Redo2 size={16} /></button>
              <button type="button" aria-label="Show this line in the PDF" title="Show this line in the PDF" disabled={!result?.sync || bin} className={tool} onClick={showInPdf}><Crosshair size={16} /></button>
              <span className="mx-1 h-5 w-px shrink-0 bg-line" />
              {FORMAT.map(([l, I, s]) => <button key={l} type="button" aria-label={l} title={l} disabled={bin} className={tool} onClick={() => insertAt(view.current, s)}><I size={16} /></button>)}
              <label aria-label="Insert picture" title="Insert picture" className={tool}><Image size={16} /><input type="file" accept="image/*,.pdf" hidden onChange={insertImage} /></label>
              <button type="button" aria-label="Symbols" title="Symbols" disabled={bin} className={tool} onClick={() => setDialog('symbols')}><Omega size={16} /></button>
            </div>
            <div ref={host} className={`min-h-0 flex-1 overflow-hidden ${bin ? 'hidden' : ''}`} />
            {bin && <div className="grid min-h-0 flex-1 place-items-center overflow-auto p-6 text-center text-sm text-muted"><div>{preview && <img src={preview} alt={active} className="mx-auto mb-3 max-h-80 max-w-full rounded-lg border border-line" />}{active}<br />{formatBytes(files.current[active]?.length || 0)}</div></div>}
          </div>
          <div role="separator" aria-orientation="vertical" aria-label="Resize" onPointerDown={drag} onDoubleClick={() => setSplit(50)} className="hidden w-1.5 shrink-0 cursor-col-resize touch-none border-x border-line bg-soft hover:bg-accent lg:block" />

          {/* PDF and messages */}
          <div className={`${pane('pdf')} min-w-0 flex-1 flex-col`}>
            <div className="flex items-center gap-1 border-b border-line px-2 py-1 text-[13px]">
              {[['pdf', 'PDF'], ['log', 'Messages']].map(([k, l]) => <button key={k} type="button" onClick={() => setSide(k)} aria-pressed={side === k} className={`cursor-pointer rounded-lg px-2.5 py-1 font-semibold ${side === k ? 'bg-soft' : 'text-muted hover:text-ink'}`}>{l}{k === 'log' && nErr + nWarn > 0 && <span className={`ml-1.5 rounded-full px-1.5 text-xs text-white ${nErr ? 'bg-[#c92a2a]' : 'bg-[#b86e00]'}`}>{nErr || nWarn}</span>}</button>)}
              <span className="ml-auto truncate text-muted" role="status">{busy ? (dl ? `${note}: ${formatBytes(dl.loaded)} of ${formatBytes(dl.total)}` : `${note}…`) : result && (result.fresh ? `Done in ${(result.ms / 1000).toFixed(1)} s` : result.pdf ? 'Failed. Showing the last good PDF' : 'No PDF made')}</span>
            </div>
            <div className="h-0.5">{busy && <div className={`h-full bg-accent ${dl ? '' : 'animate-pulse'}`} style={{ width: dl ? `${pct}%` : '100%' }} />}</div>
            <div className={`min-h-0 flex-1 ${side === 'pdf' ? '' : 'hidden'}`}>
              {!result?.pdf && <div className="grid h-full place-items-center p-6 text-center"><div className="max-w-sm text-sm text-muted">{busy ? <p>{used ? 'Compiling your document…' : 'Setting up LaTeX for the first time. This can take a minute on a slow connection.'}</p> : <><p className="font-display text-lg font-semibold text-ink">{result ? 'No PDF yet' : 'Press Recompile to make the PDF'}</p><p className="mt-1">{result ? 'Open Messages to see what went wrong.' : used ? '' : 'The first time downloads LaTeX itself, about 50 MB. Your browser keeps it for next time, and your document stays on this device.'}</p></>}</div></div>}
              <div className={result?.pdf ? 'h-full' : 'hidden'}><PdfPane ref={pdf} data={result?.pdf} onPick={pick} /></div>
            </div>
            {side === 'log' && (
              <div className="min-h-0 flex-1 overflow-auto p-3">
                {result && issues.length === 0 && <p className="text-sm text-muted">No errors or warnings.</p>}
                {!result && <p className="text-sm text-muted">Errors and warnings show up here after you recompile.</p>}
                <ul className="space-y-2">
                  {issues.map((x, i) => {
                    const [I, c] = LEVEL[x.level]
                    return (
                      <li key={i}><button type="button" onClick={() => goTo(x.file, x.line)} disabled={!x.file} className="flex w-full cursor-pointer gap-2.5 rounded-xl border border-line p-2.5 text-left text-sm hover:border-accent disabled:cursor-default disabled:hover:border-line">
                        <I size={16} className={`mt-0.5 shrink-0 ${c}`} /><span className="min-w-0"><span className="block break-words font-semibold">{x.msg}</span>{x.file && <span className="text-[13px] text-muted">{x.file}{x.line > 0 && `, line ${x.line}`}</span>}{x.ctx && <code className="mt-1 block truncate font-mono text-xs text-muted">{x.ctx}</code>}{x.hint && <span className="mt-1 block text-[13px]">{x.hint}</span>}</span>
                      </button></li>
                    )
                  })}
                </ul>
                {result?.log && <><button type="button" onClick={() => setRaw(!raw)} className="mt-3 cursor-pointer text-[13px] font-semibold text-accent">{raw ? 'Hide full log' : 'Show full log'}</button>{raw && <pre className="mt-2 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-soft p-3 font-mono text-xs">{result.log}</pre>}</>}
              </div>
            )}
          </div>
        </div>
      </div>

      {dialog === 'projects' && <Projects current={project?.id} onOpen={openProject} onClose={() => setDialog('')} onRenamed={(name) => { const p = { ...now.current.project, name }; setProject(p); now.current.project = p }} />}
      {dialog === 'history' && <History pid={project.id} onSave={async (l) => { await persist(); await saveVersion(project.id, files.current, l, project.main) }} onRestore={restore} onClose={() => setDialog('')} />}
      {dialog === 'symbols' && <Symbols onPick={(s) => insertAt(view.current, s)} onClose={() => setDialog('')} />}
      {words && (
        <Dialog title="Word count" onClose={() => setDialog('')}>
          <div className="grid grid-cols-3 gap-3"><Stat label="Words" value={words.words.toLocaleString()} /><Stat label="Letters" value={words.chars.toLocaleString()} /><Stat label="Display equations" value={words.math} /></div>
          <p className="mt-3 text-[13px] text-muted">Counts the main file and everything it includes, without commands and math.</p>
        </Dialog>
      )}
    </div>
  )
}
