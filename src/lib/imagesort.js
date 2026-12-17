import JSZip from 'jszip'

export const OTHER = 'other'
// name = folder in the ZIP, desc = comma-separated descriptions of what belongs in it
export const DEFAULT_FOLDERS = [
  ['people', 'a photo of a person, a photo of a group of people, a selfie'],
  ['animals', 'a photo of an animal, a photo of a dog or cat, a photo of a bird'],
  ['food', 'a photo of food, a photo of a drink'],
  ['nature', 'a photo of a landscape, a photo of plants or flowers'],
  ['vehicles', 'a photo of a car, a photo of a motorcycle, a photo of a bus or train or plane'],
  ['buildings', 'a photo of a building, a photo of a city street'],
  ['gods', 'a picture of a Hindu god or goddess, a picture of Lord Shiva, a picture of Lord Krishna, a picture of Lord Ram or Hanuman, a picture of Lord Ganesha, a picture of Goddess Durga or Lakshmi, a religious picture of Jesus or Buddha or Guru Nanak'],
  ['anime', 'an anime character, a screenshot from a Japanese anime, a manga drawing'],
  ['cartoons', 'a cartoon character, a 3D animated movie character'],
  ['art', 'a painting, a pencil sketch or illustration'],
  ['memes', 'a funny meme with a caption'],
  ['quotes', 'a quote or text on a plain background, a poster with text'],
  ['documents', 'a scanned document, a photo of a receipt or bill'],
  ['screenshots', 'a screenshot of a phone or computer screen'],
  ['logos', 'a logo or icon, a graphic design or infographic'],
  ['wallpapers', 'an abstract background pattern, a dark aesthetic wallpaper'],
  ['fashion', 'a photo of clothes or an outfit, a photo of shoes or jewellery'],
  ['interiors', 'a photo of a room interior or furniture'],
  ['gadgets', 'a photo of a phone or laptop or electronic device'],
].map(([name, desc]) => ({ id: name, name, desc }))

const IMAGE_EXT = /\.(jpe?g|jfif|pjpe?g|png|webp|gif|avif|bmp|svg|heic|heif|tiff?)$/i
export const isImage = (f) => f.type.startsWith('image/') || IMAGE_EXT.test(f.name)

// Descriptions for one folder. Bare words like "dog" match better as a short sentence.
export function labelsOf(folder) {
  const list = folder.desc.split(',').map((s) => s.trim()).filter(Boolean)
  return [...new Set((list.length ? list : [folder.name.trim()]).filter(Boolean))]
    .map((s) => (s.split(/\s+/).length < 3 ? `a picture of ${s}` : s))
}

// Compares one image vector with every description. Returns the best folder and how sure the model is (0 to 1).
export function classify(vec, folders, textVecs) {
  const scored = []
  for (const f of folders) for (const l of labelsOf(f)) {
    const t = textVecs.get(l)
    if (!t) continue
    let dot = 0
    for (let i = 0; i < t.length; i++) dot += t[i] * vec[i]
    scored.push([f.id, dot * 100]) // 100 is CLIP's own scale
  }
  if (!scored.length) return { id: OTHER, score: 0 }
  const max = Math.max(...scored.map((s) => s[1]))
  const sums = {}
  let total = 0
  for (const [id, x] of scored) { const e = Math.exp(x - max); sums[id] = (sums[id] || 0) + e; total += e }
  const [id, sum] = Object.entries(sums).sort((a, b) => b[1] - a[1])[0]
  return { id, score: sum / total }
}

async function decode(file) {
  try { return await createImageBitmap(file) } catch { /* SVG and a few others only load through <img> */ }
  const url = URL.createObjectURL(file.type ? file : new Blob([file], { type: /\.svg$/i.test(file.name) ? 'image/svg+xml' : '' }))
  try { const img = new Image(); img.src = url; await img.decode(); return img } finally { URL.revokeObjectURL(url) }
}

const SIDE = 224 // what the model looks at
// Centre square of the image on white, plus a small preview of the same.
export async function readImage(file) {
  const src = await decode(file)
  const w = src.naturalWidth || src.width || SIDE, h = src.naturalHeight || src.height || SIDE
  const k = SIDE / Math.min(w, h)
  const c = document.createElement('canvas'); c.width = c.height = SIDE
  const x = c.getContext('2d', { willReadFrequently: true })
  x.fillStyle = '#fff'; x.fillRect(0, 0, SIDE, SIDE) // so black-on-transparent logos stay visible
  x.imageSmoothingQuality = 'high'
  x.drawImage(src, (SIDE - w * k) / 2, (SIDE - h * k) / 2, w * k, h * k)
  src.close?.()
  return { data: x.getImageData(0, 0, SIDE, SIDE).data.buffer, width: SIDE, height: SIDE, thumb: c.toDataURL('image/jpeg', 0.75) }
}

export const safeFolder = (n) => n.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^[.\s]+|[.\s]+$/g, '') || 'folder'

// groups: [{ name, files: File[] }]
export function buildZip(groups, onProgress) {
  const zip = new JSZip(), used = new Set()
  for (const g of groups) for (const f of g.files) {
    const dir = safeFolder(g.name), dot = f.name.lastIndexOf('.')
    const base = dot > 0 ? f.name.slice(0, dot) : f.name, ext = dot > 0 ? f.name.slice(dot) : ''
    let path = `${dir}/${f.name}`
    for (let i = 1; used.has(path.toLowerCase()); i++) path = `${dir}/${base}_${i}${ext}`
    used.add(path.toLowerCase())
    zip.file(path, f)
  }
  // images are already compressed, so just store them
  return zip.generateAsync({ type: 'blob', compression: 'STORE', streamFiles: true }, (m) => onProgress?.(Math.round(m.percent)))
}
