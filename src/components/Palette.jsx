import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, CornerDownLeft } from 'lucide-react'
import { searchTools } from '../lib/search.js'
import { Icon } from '../lib/icons.jsx'
import { CAT } from '../data/categories.js'
import { tint } from './ToolCard.jsx'

export default function Palette({ open, onClose }) {
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const nav = useNavigate()
  const ref = useRef(null)
  const results = useMemo(() => searchTools(q, 8), [q])
  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => ref.current?.focus(), 10) } }, [open])
  useEffect(() => setI(0), [q])
  if (!open) return null
  const go = (t) => { onClose(); nav(`/tools/${t.slug}`) }
  const onKey = (e) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)) }
    else if (e.key === 'Enter' && results[i]) go(results[i])
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-start bg-ink/40 px-4 pt-[12vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div role="dialog" aria-label="Search tools" className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="text-muted" />
          <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Search tools: pdf, json, compress…" className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted" />
          <span className="kbd">esc</span>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">No tool matches “{q}”. Try a file type like “pdf” or “png”.</li>}
          {results.map((t, idx) => (
            <li key={t.slug}>
              <button onClick={() => go(t)} onMouseEnter={() => setI(idx)} className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left ${idx === i ? 'bg-soft' : ''}`}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={tint(CAT[t.cat].color)}><Icon name={t.icon} size={18} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{t.name}</span><span className="block truncate text-xs text-muted">{t.desc}</span></span>
                {idx === i && <CornerDownLeft size={14} className="text-muted" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
