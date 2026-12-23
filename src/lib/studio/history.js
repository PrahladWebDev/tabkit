import { useCallback, useMemo, useRef, useState } from 'react'

export const uid = () => Math.random().toString(36).slice(2, 10)
// Undo history of whole documents. Changes that share a tag and follow each other closely (dragging a slider) count as
// one step; a tag that starts with # (one drag on the canvas) always does.
export function useHistory(initial) {
  const ref = useRef({ past: [], now: initial, next: [], tag: '', at: 0 })
  const [, tick] = useState(0)
  const change = useCallback((fn, tag = '') => {
    const h = ref.current, doc = typeof fn === 'function' ? fn(h.now) : fn, t = Date.now()
    if (doc === h.now) return
    if (!(tag && tag === h.tag && (tag[0] === '#' || t - h.at < 900))) { h.past.push(h.now); if (h.past.length > 100) h.past.shift() }
    h.now = doc; h.next = []; h.tag = tag; h.at = t
    tick((n) => n + 1)
  }, [])
  const undo = useCallback(() => { const h = ref.current; if (!h.past.length) return; h.next.push(h.now); h.now = h.past.pop(); h.tag = ''; tick((n) => n + 1) }, [])
  const redo = useCallback(() => { const h = ref.current; if (!h.next.length) return; h.past.push(h.now); h.now = h.next.pop(); h.tag = ''; tick((n) => n + 1) }, [])
  const reset = useCallback((doc) => { ref.current = { past: [], now: doc, next: [], tag: '', at: 0 }; tick((n) => n + 1) }, [])
  const h = ref.current
  return useMemo(() => ({ doc: h.now, live: ref, change, undo, redo, reset, canUndo: h.past.length > 0, canRedo: h.next.length > 0 }), [h.now, h.past.length, h.next.length, change, undo, redo, reset])
}
