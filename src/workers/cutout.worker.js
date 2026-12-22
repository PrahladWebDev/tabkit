// Runs the ISNet cutout model off the main thread. One worker holds one session: when a setup fails
// (no GPU, out of memory), lib/cutout.js throws the worker away and starts a new one with a lighter setup.
// The model is served from our own domain (public/models). Images never leave the device.
import gpuWasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import cpuWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

const MODEL = `${import.meta.env.BASE_URL}models/isnet-general-q8.onnx`
const BYTES = 45679758 // exact file size, so a cut-off download or an HTML error page is never used
const CACHE = 'tabkit-cutout-v1' // raise this together with the model file

const fail = (code, e) => Object.assign(new Error(e?.message || code), { code })
let ort, session

async function download() {
  const res = await fetch(MODEL)
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
  const buf = new Uint8Array(BYTES), reader = res.body.getReader()
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (n + value.length > BYTES) throw new Error('unexpected file')
    buf.set(value, n); n += value.length
    postMessage({ type: 'progress', loaded: n, total: BYTES })
  }
  if (n !== BYTES) throw new Error('incomplete file')
  return buf
}
async function modelBytes() {
  // The Cache API is missing on plain http and can be blocked in private windows. Both only cost a second download.
  const cache = await self.caches?.open(CACHE).catch(() => null)
  const hit = await cache?.match(MODEL).catch(() => null)
  if (hit) {
    const b = new Uint8Array(await hit.arrayBuffer())
    if (b.length === BYTES) return b
  }
  const b = await download()
  if (cache) {
    await cache.put(MODEL, new Response(b)).catch(() => {})
    for (const k of await caches.keys()) if (k.startsWith('tabkit-cutout-') && k !== CACHE) await caches.delete(k)
  }
  return b
}

const JOBS = {
  load: async ({ gpu }) => {
    if (gpu) {
      const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null)
      if (!a || a.isFallbackAdapter || a.info?.isFallbackAdapter) throw fail('setup') // software GPUs are slower than the CPU path
    }
    let bytes
    try { bytes = await modelBytes() } catch (e) { throw fail('network', e) }
    postMessage({ type: 'starting' })
    try { ort = await (gpu ? import('onnxruntime-web/webgpu') : import('onnxruntime-web/wasm')) } catch (e) { throw fail('network', e) }
    ort.env.wasm.wasmPaths = { wasm: gpu ? gpuWasm : cpuWasm }
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, Math.ceil((navigator.hardwareConcurrency || 2) / 2)) : 1
    ort.env.logLevel = 'error'
    session = await ort.InferenceSession.create(bytes, { executionProviders: [gpu ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all' })
  },
  // RGBA square in, one byte of opacity per pixel out
  cut: async ({ data, side }) => {
    const px = new Uint8ClampedArray(data), n = side * side, x = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = px[i * 4 + c] / 255 - 0.5
    const input = new ort.Tensor('float32', x, [1, 3, side, side])
    const { output_image: out } = await session.run({ input_image: input })
    const y = await out.getData()
    const mask = new Uint8Array(n)
    let max = 0
    for (let i = 0; i < n; i++) {
      if (!(y[i] >= -0.01 && y[i] <= 1.01)) throw new Error('bad output') // some GPU drivers return NaN
      mask[i] = Math.round(y[i] * 255)
      if (mask[i] > max) max = mask[i]
    }
    input.dispose(); out.dispose()
    return { mask, side, found: max > 100 }
  },
}

let queue = Promise.resolve() // one job at a time
self.onmessage = ({ data: { id, job, ...args } }) => {
  queue = queue.then(async () => {
    try { postMessage({ type: 'done', id, result: await JOBS[job](args) }) }
    catch (e) { postMessage({ type: 'error', id, code: e?.code || 'setup', message: e?.message || String(e) }) }
  })
}
