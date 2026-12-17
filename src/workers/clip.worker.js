// Runs the CLIP model off the main thread so the page stays responsive.
// It turns images and short descriptions into vectors; the sorting itself is in lib/imagesort.js.
// Model files come from Hugging Face on first use and are then cached by the browser. Images are never sent anywhere.
import { AutoProcessor, AutoTokenizer, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage, env } from '@huggingface/transformers'

const MODEL = 'Xenova/clip-vit-base-patch32'
env.allowLocalModels = false // without this it probes /models/ on our own domain, which answers with index.html

let loading = null
function load() {
  if (loading) return loading
  const files = {}
  const progress_callback = (p) => {
    if (p.status !== 'progress' || !p.total) return
    files[`${p.name}/${p.file}`] = [p.loaded, p.total]
    const all = Object.values(files)
    postMessage({ type: 'progress', loaded: all.reduce((s, x) => s + x[0], 0), total: all.reduce((s, x) => s + x[1], 0) })
  }
  const o = { dtype: 'q8', device: 'wasm', progress_callback }
  loading = Promise.all([
    AutoProcessor.from_pretrained(MODEL, { progress_callback }),
    AutoTokenizer.from_pretrained(MODEL, { progress_callback }),
    CLIPVisionModelWithProjection.from_pretrained(MODEL, o),
    CLIPTextModelWithProjection.from_pretrained(MODEL, o),
  ])
  loading.catch(() => { loading = null }) // let the next attempt retry
  return loading
}

const rows = (t) => {
  const [n, d] = t.dims
  return Array.from({ length: n }, (_, i) => {
    const v = Float32Array.from(t.data.subarray(i * d, (i + 1) * d))
    const len = Math.hypot(...v) || 1
    return v.map((x) => x / len)
  })
}

const JOBS = {
  load: async () => { await load() },
  text: async ({ labels }) => {
    const [, tokenizer, , text] = await load()
    return rows((await text(tokenizer(labels, { padding: true, truncation: true }))).text_embeds)
  },
  image: async ({ data, width, height }) => {
    const [processor, , vision] = await load()
    const img = new RawImage(new Uint8ClampedArray(data), width, height, 4).rgb()
    return rows((await vision(await processor(img))).image_embeds)[0]
  },
}

let queue = Promise.resolve() // one job at a time
self.onmessage = ({ data: { id, job, ...args } }) => {
  queue = queue.then(async () => {
    try { postMessage({ type: 'done', id, result: await JOBS[job](args) }) }
    catch (e) { postMessage({ type: 'error', id, message: e?.message || String(e) }) }
  })
}
