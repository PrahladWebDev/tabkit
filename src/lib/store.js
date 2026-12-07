import { useCallback, useEffect, useState } from 'react'

function read(key, def) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def } catch { return def }
}
export function useLocal(key, def) {
  const [v, setV] = useState(() => read(key, def))
  useEffect(() => {
    const h = (e) => { if (e.detail === key) setV(read(key, def)) }
    window.addEventListener('tk-store', h)
    return () => window.removeEventListener('tk-store', h)
  }, [key])
  const set = useCallback((next) => {
    const val = typeof next === 'function' ? next(read(key, def)) : next
    try { localStorage.setItem(key, JSON.stringify(val)) } catch {}
    window.dispatchEvent(new CustomEvent('tk-store', { detail: key }))
  }, [key])
  return [v, set]
}
export function useFavs() {
  const [favs, setFavs] = useLocal('tk-favs', [])
  const toggle = (slug) => setFavs((f) => (f.includes(slug) ? f.filter((x) => x !== slug) : [...f, slug]))
  return [favs, toggle]
}
