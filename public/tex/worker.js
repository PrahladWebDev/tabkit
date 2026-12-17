/* Tabkit LaTeX worker. Runs real pdfTeX / XeTeX (TeX Live 2023, compiled to WebAssembly by github.com/busytex/busytex)
   inside the browser. Nothing is uploaded: the engine and package files are downloaded from this site and cached.

   in:  { id, project, files: [{ path, data: string | Uint8Array }], main, engine: 'pdflatex' | 'xelatex' }
   out: { progress: { loaded, total } } | { status } | { id, pdf, synctex, log, bib, passes, notes } | { id, error } */
const CACHE = 'tabkit-tex'
const ROOT = '/texlive/texmf-dist/', WORK = '/work'
const enc = new TextEncoder(), dec = new TextDecoder()
let index, Module, FS, header, current
const loaded = new Map() // pack name -> its bytes, kept so the engine can be restarted quickly
const HEADER = 2 ** 26 // static memory of the engine; restored after each run so it starts fresh

const status = (s) => postMessage({ status: s })

/* ---------- downloads ---------- */
const sizes = {}
function tick(name, n) {
  sizes[name] = n
  const names = Object.keys(sizes)
  postMessage({ progress: { loaded: names.reduce((s, k) => s + sizes[k], 0), total: names.reduce((s, k) => s + index.packs[k].size, 0) } })
}
async function download(name) {
  const info = index.packs[name], url = `${name}.bin?v=${info.hash}`
  let cache = null
  try { cache = await caches.open(CACHE) } catch { /* private mode or http: just download again next time */ }
  let res = await cache?.match(url)
  if (!res) {
    tick(name, 0)
    const r = await fetch(url)
    if (!r.ok || /text\/html/.test(r.headers.get('content-type') || '')) throw new Error(`Could not download ${name}.bin (${r.status})`)
    const parts = [], reader = r.body.getReader()
    let n = 0
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; tick(name, n) }
    const blob = new Blob(parts)
    res = new Response(blob)
    if (cache && blob.size === info.size) {
      // drop older versions of this pack, then keep the new one
      for (const k of await cache.keys()) if (k.url.includes(`/${name}.bin?`)) await cache.delete(k)
      try { await cache.put(url, res.clone()) } catch { /* storage full */ }
    }
  }
  const blob = await res.blob()
  const magic = new Uint8Array(await blob.slice(0, 2).arrayBuffer())
  const gz = magic[0] === 0x1f && magic[1] === 0x8b // some servers unpack gzip on the way
  return new Uint8Array(await (gz ? new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(blob)).arrayBuffer())
}

/* ---------- virtual file system ---------- */
const made = new Set(['/', ''])
function mkdir(d) {
  if (made.has(d)) return
  mkdir(d.slice(0, d.lastIndexOf('/')))
  if (!FS.analyzePath(d).exists) FS.mkdir(d)
  made.add(d)
}
const tree = new Map() // directory -> file names, for the ls-R database TeX searches
function unpack(bytes) {
  const len = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true)
  const list = JSON.parse(dec.decode(bytes.subarray(4, 4 + len)))
  let at = 4 + len
  for (const [path, size] of list) {
    const i = path.lastIndexOf('/'), dir = path.slice(0, i), name = path.slice(i + 1)
    mkdir(ROOT + dir)
    FS.createDataFile(ROOT + dir, name, bytes.subarray(at, at + size), true, true, true) // last flag: no copy
    if (!tree.has(dir)) tree.set(dir, [])
    tree.get(dir).push(name)
    at += size
  }
}
function writeIndex() {
  let s = '% ls-R -- filename database for kpathsea; do not change this line.\n'
  const sub = new Map()
  for (const d of tree.keys()) {
    let c = d
    while (c) { const i = c.lastIndexOf('/'), p = i < 0 ? '' : c.slice(0, i), n = c.slice(i + 1); if (!sub.has(p)) sub.set(p, new Set()); sub.get(p).add(n); c = p }
  }
  for (const d of new Set([...tree.keys(), ...sub.keys()])) s += `\n./${d}${d ? '' : '.'}:\n`.replace('./.:', './:') + [...(tree.get(d) || []), ...(sub.get(d) || [])].join('\n') + '\n'
  FS.writeFile(ROOT + 'ls-R', s)
}
async function need(packs) {
  const list = packs.filter((p) => !loaded.has(p))
  if (!list.length) return
  status('Getting LaTeX packages')
  const data = await Promise.all(list.map(download))
  list.forEach((p, i) => { unpack(data[i]); loaded.set(p, data[i]) })
  writeIndex()
}

/* ---------- engine ---------- */
const out = { text: '' }
let wasm
async function boot() {
  index = await (await fetch('index.json', { cache: 'no-cache' })).json()
  index.where = new Map(Object.entries(index.files).flatMap(([p, l]) => l.map((n) => [n, p])))
  status('Starting the LaTeX engine')
  importScripts(`busytex.js?v=${index.packs.engine.hash}`)
  const [w, core] = await Promise.all([download('engine').then((b) => WebAssembly.compile(b)), download('core')])
  wasm = w; loaded.set('core', core)
  await launch()
}
// Creates a clean engine with every pack that has been loaded so far.
async function launch() {
  const print = (t) => { out.text += `${t}\n` }
  const M = {
    thisProgram: '/bin/busytex', noInitialRun: true, print, printErr: print,
    preRun: [() => { Object.assign(M.ENV, {
      TEXMFDIST: '/texlive/texmf-dist', TEXMFVAR: '/texlive/texmf-dist/texmf-var', TEXMFCNF: '/texlive/texmf-dist/web2c',
      TEXMFLOG: '/tmp/texmf.log', FONTCONFIG_PATH: '/etc/fonts', max_print_line: '1000', BIBINPUTS: '.:/work//:', openout_any: 'a', SOURCE_DATE_EPOCH: undefined,
    }); delete M.ENV.SOURCE_DATE_EPOCH }],
    instantiateWasm(imports, ok) { WebAssembly.instantiate(wasm, imports).then(ok, (e) => { throw e }); return {} },
  }
  Module = await self.busytex(M)
  FS = Module.FS
  made.clear(); made.add('/').add(''); tree.clear()
  mkdir('/bin'); mkdir('/etc/fonts'); mkdir('/texlive')
  FS.writeFile('/bin/busytex', ' ')
  FS.writeFile('/etc/fonts/fonts.conf', '<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig><dir>/texlive/texmf-dist/fonts/opentype</dir><dir>/texlive/texmf-dist/fonts/truetype</dir><dir>/work</dir><cachedir>/tmp/fc</cachedir></fontconfig>')
  header = Module.HEAPU8.slice(0, HEADER)
  for (const b of loaded.values()) unpack(b)
  writeIndex()
}
function run(args) {
  out.text = ''
  let code
  try { code = Module.callMain([...args]); Module._flush_streams?.() } catch (e) { code = -1; out.text += `\n${e}` }
  Module.HEAPU8.fill(0); Module.HEAPU8.set(header)
  return { code, text: out.text }
}

// Moves the project's files into a clean engine. Needed after a fatal TeX error, which leaves the old one unusable.
async function restart() {
  const files = []
  const walk = (d) => { for (const n of FS.readdir(d)) if (n !== '.' && n !== '..') { const p = `${d}/${n}`; if (FS.isDir(FS.stat(p).mode)) walk(p); else files.push([p, FS.readFile(p)]) } }
  walk(WORK)
  await launch()
  mkdir(WORK)
  for (const [p, b] of files) { mkdir(p.slice(0, p.lastIndexOf('/'))); FS.writeFile(p, b) }
}

/* ---------- one compile ---------- */
const exists = (p) => FS.analyzePath(p).exists
const read = (p) => (exists(p) ? FS.readFile(p) : null)
const text = (p) => { const b = read(p); return b ? dec.decode(b) : '' }
function wipe(dir) {
  for (const n of FS.readdir(dir)) if (n !== '.' && n !== '..') {
    const p = `${dir}/${n}`
    if (FS.isDir(FS.stat(p).mode)) { wipe(p); FS.rmdir(p); made.delete(p) } else FS.unlink(p)
  }
}

// Packs a source file asks for, so most documents compile without a wasted pass.
function wanted(src, engine) {
  const w = new Set(engine === 'xelatex' ? ['xetex'] : [])
  const s = src.replace(/(^|[^\\])%.*$/gm, '$1')
  const add = (name) => { const p = index.where.get(name); if (p) w.add(p) }
  for (const m of s.matchAll(/\\(usepackage|RequirePackage|documentclass|LoadClass|usetheme|usetikzlibrary)\s*(?:\[[^\]]*\])?\s*\{([^}]*)\}/g)) for (const n of m[2].split(',').map((x) => x.trim())) {
    if (m[1] === 'documentclass' || m[1] === 'LoadClass') { add(`${n}.cls`); if (n === 'beamer') w.add('tikz') }
    else if (m[1] === 'usetheme') add(`beamertheme${n}.sty`)
    else if (m[1] === 'usetikzlibrary') w.add('tikz')
    else add(`${n}.sty`)
  }
  for (const m of s.matchAll(/\\bibliographystyle\{([^}]*)\}/g)) add(`${m[1].trim()}.bst`)
  return w
}
const missingPack = (log) => {
  for (const m of log.matchAll(/File [`']([^'\n]+)' not found|I (?:couldn't|couldn’t) (?:open|find) (?:style )?file (?:name )?[`']?([^'\s]+)|cannot find the (?:tikz )?library ['"`]?([\w.]+)/gi)) {
    const n = (m[1] || m[2] || m[3]).split('/').pop()
    for (const c of [n, `${n}.sty`, `${n}.tex`, `${n}.bst`, `tikzlibrary${n}.code.tex`]) { const p = index.where.get(c); if (p && !loaded.has(p)) return p }
  }
  if (/fontspec|\.(otf|ttf)/i.test(log) && /cannot be found|not loadable/i.test(log) && !loaded.has('xetex')) return 'xetex'
  return null
}

async function compile({ project, files, main, engine }) {
  if (!Module) await boot()
  const keep = project === current // same project: reuse .aux and .toc so references resolve in fewer passes
  mkdir(WORK)
  FS.chdir('/')
  if (!keep) wipe(WORK)
  else for (const p of compile.sources || []) if (exists(`${WORK}/${p}`)) FS.unlink(`${WORK}/${p}`)
  current = project
  compile.sources = files.map((f) => f.path)
  const packs = new Set()
  for (const f of files) {
    const p = `${WORK}/${f.path}`
    mkdir(p.slice(0, p.lastIndexOf('/')))
    FS.writeFile(p, f.data)
    if (typeof f.data === 'string' && /\.(tex|sty|cls|ltx)$/i.test(f.path)) for (const x of wanted(f.data, engine)) packs.add(x)
  }
  // \include writes .aux next to the included file, so folders must exist (they do, from the loop above)
  await need([...packs])

  const slash = main.lastIndexOf('/'), dir = slash < 0 ? WORK : `${WORK}/${main.slice(0, slash)}`
  const tex = main.slice(slash + 1), job = tex.replace(/\.[^.]+$/, ''), at = (ext) => `${dir}/${job}.${ext}`
  FS.chdir(dir)
  const fmt = `${ROOT}texmf-var/web2c/${engine === 'xelatex' ? 'xetex/xelatex' : 'pdftex/pdflatex'}.fmt`
  const cmd = [engine, '--no-shell-escape', '--interaction=nonstopmode', '--file-line-error', '--synctex=-1', ...(engine === 'xelatex' ? ['--no-pdf'] : ['--output-format=pdf']), '--fmt', fmt, tex]
  for (const x of ['pdf', 'xdv', 'synctex', 'log']) if (exists(at(x))) FS.unlink(at(x))
  const AUX = ['aux', 'toc', 'lof', 'lot', 'out', 'bbl', 'ind', 'gls', 'acr', 'nav', 'loa', 'lol']
  const snap = () => AUX.map((x) => text(at(x))).join('\u0000')
  const tool = (args) => { status(`Running ${args[0]}`); return run(args) }
  let log = '', bib = '', passes = 0, fatal = false, before = snap(), bibKey = keep ? compile.bibKey : '', idxKey = keep ? compile.idxKey : ''
  const bibFiles = files.filter((f) => /\.(bib|bst)$/i.test(f.path)).map((f) => f.data).join('\u0000')

  for (let guard = 0; passes < 5 && guard < 12; guard++) {
    status(passes ? `Compiling, pass ${passes + 1}` : 'Compiling')
    if (exists(at('log'))) FS.unlink(at('log'))
    const r = run(cmd)
    log = text(at('log')) || r.text
    const pack = missingPack(log)
    if (pack) { await need([pack]); FS.chdir(dir); continue } // the package exists, it just was not downloaded yet
    passes++
    if (r.code < 0 || (/Emergency stop|Fatal error occurred/.test(log) && !exists(at(engine === 'xelatex' ? 'xdv' : 'pdf')))) { fatal = true; break }
    let again = false
    const aux = text(at('aux'))
    if (/\\bibdata\{/.test(aux)) {
      const key = (aux.match(/\\(citation|bibdata|bibstyle|abx@aux@cite)\b.*/g) || []).join('\n') + bibFiles + text(`${dir}/${job}-blx.bib`)
      if (key !== bibKey) {
        let b = tool(['bibtex8', job]); bib = text(at('blg')) || b.text
        const p = missingPack(bib); if (p) { await need([p]); FS.chdir(dir); b = tool(['bibtex8', job]); bib = text(at('blg')) || b.text }
        bibKey = key; compile.bib = bib; again = true
      }
      bib = compile.bib || ''
    } else compile.bib = ''
    const idx = text(at('idx')) + text(at('glo')) + text(at('acn'))
    if (idx && idx !== idxKey) {
      if (exists(at('idx'))) tool(['makeindex', `${job}.idx`])
      if (exists(at('ist'))) for (const [a, b, c] of [['glo', 'gls', 'glg'], ['acn', 'acr', 'alg']]) if (text(at(a))) tool(['makeindex', '-s', `${job}.ist`, '-t', `${job}.${c}`, '-o', `${job}.${b}`, `${job}.${a}`])
      idxKey = idx; again = true
    }
    const after = snap()
    if (!again && after === before && !/Rerun to get|rerun LaTeX|Please rerun/i.test(log)) break
    if (!again && after === before && passes > 2) break
    before = after
  }
  compile.bibKey = bibKey; compile.idxKey = idxKey

  if (engine === 'xelatex' && exists(at('xdv'))) {
    status('Making the PDF')
    const r = run(['xdvipdfmx', '-q', '-o', `${job}.pdf`, `${job}.xdv`])
    if (!exists(at('pdf'))) log += `\n! xdvipdfmx could not make the PDF.\n${r.text}`
  }
  const pdf = read(at('pdf')), synctex = text(at('synctex'))
  // A half-written .aux can break every later run, so start clean after a failure.
  if (!pdf || !pdf.length) { current = null; if (fatal) await launch() }
  return { pdf: pdf?.length ? pdf.slice() : null, synctex: synctex.replaceAll(`${dir}/./`, `${dir}/`), dir: dir.slice(WORK.length + 1), log, bib, passes }
}

let queue = Promise.resolve()
onmessage = ({ data }) => {
  queue = queue.then(async () => {
    try { const r = await compile(data); postMessage({ id: data.id, ...r }, r.pdf ? [r.pdf.buffer] : []) }
    catch (e) { current = null; postMessage({ id: data.id, error: e?.message || String(e) }) }
  })
}
