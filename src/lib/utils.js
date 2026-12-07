import { toast } from './toast.js'

export const formatBytes = (n) => {
  if (!Number.isFinite(n)) return '–'
  const u = ['B', 'KB', 'MB', 'GB']
  let i = 0
  while (n >= 1024 && i < 3) { n /= 1024; i++ }
  return `${n >= 100 || i === 0 ? Math.round(n) : n.toFixed(1)} ${u[i]}`
}
export function downloadBlob(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t) }
  catch {
    const ta = document.createElement('textarea')
    ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove()
  }
  toast('Copied')
}
export const baseName = (n) => n.replace(/\.[^.]+$/, '')
export function matchAccept(file, accept) {
  if (!accept || accept === '*') return true
  const name = file.name.toLowerCase()
  return accept.split(',').map((s) => s.trim().toLowerCase()).some((a) =>
    a.startsWith('.') ? name.endsWith(a) : a.endsWith('/*') ? file.type.startsWith(a.slice(0, -1)) : file.type === a)
}
export function fileKind(f) {
  const n = f.name.toLowerCase()
  if (f.type.startsWith('image/')) return 'image'
  if (f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac)$/.test(n)) return 'audio'
  if (f.type.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/.test(n)) return 'video'
  if (f.type === 'application/pdf' || n.endsWith('.pdf')) return 'pdf'
  if (n.endsWith('.zip')) return 'zip'
  if (n.endsWith('.csv')) return 'csv'
  if (n.endsWith('.json')) return 'json'
  if (f.type.startsWith('text/') || /\.(txt|md|sql|ya?ml|xml|html?|css|js|ts)$/.test(n)) return 'text'
  return 'other'
}
