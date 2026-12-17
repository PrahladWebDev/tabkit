// Talks to public/tex/worker.js, which runs the real TeX engine.
const BASE = `${import.meta.env.BASE_URL}tex/`
const VERSION = 1 // raise this when public/tex/worker.js changes, so browsers fetch the new one
let worker, waiting, count = 0

export function stopEngine() {
  worker?.terminate(); worker = null
  waiting?.reject(new Error('stopped')); waiting = null
}
export function compile({ project, files, main, engine }, onEvent) {
  if (waiting) return Promise.reject(new Error('busy'))
  if (!worker) worker = new Worker(`${BASE}worker.js?v=${VERSION}`)
  const id = ++count
  return new Promise((resolve, reject) => {
    waiting = { reject }
    worker.onmessage = ({ data }) => {
      if (data.id === undefined) return onEvent(data)
      if (data.id !== id) return
      waiting = null
      data.error ? reject(new Error(data.error)) : resolve(data)
    }
    worker.onerror = (e) => { e.preventDefault?.(); worker?.terminate(); worker = null; waiting = null; reject(new Error(e.message || 'The LaTeX engine could not start.')) }
    worker.postMessage({ id, project, main, engine, files: Object.entries(files).map(([path, data]) => ({ path, data })) })
  })
}

let names
// Package and class names the engine knows, for autocomplete.
export function packageNames() {
  return (names ||= fetch(`${BASE}index.json`).then((r) => r.json()).then((x) => {
    const all = Object.values(x.files).flat()
    return { sty: [...new Set([...x.core, ...all.filter((n) => n.endsWith('.sty')).map((n) => n.slice(0, -4))])].sort(), cls: all.filter((n) => n.endsWith('.cls')).map((n) => n.slice(0, -4)).sort() }
  }).catch(() => { names = null; return { sty: [], cls: [] } }))
}
