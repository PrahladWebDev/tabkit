import { useEffect, useState } from 'react'

export default function KeyCodes() {
  const [e, setE] = useState(null)
  useEffect(() => { const h = (ev) => { if (!['F5', 'F12'].includes(ev.key)) ev.preventDefault(); setE({ key: ev.key, code: ev.code, keyCode: ev.keyCode, loc: ev.location, mods: ['ctrlKey', 'shiftKey', 'altKey', 'metaKey'].filter((m) => ev[m]).map((m) => m.replace('Key', '')).join(' + ') || 'none' }) }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [])
  return (
    <div className="space-y-4"><div className="grid min-h-48 place-items-center rounded-2xl bg-ink p-8 text-center text-bg">{e ? <div><div className="font-display text-6xl font-extrabold">{e.key === ' ' ? 'Space' : e.key}</div><div className="mt-2 text-sm opacity-70">event.key</div></div> : <p className="text-lg opacity-80">Press any key…</p>}</div>
      {e && <dl className="grid gap-3 sm:grid-cols-4">{[['event.code', e.code], ['event.keyCode (deprecated)', e.keyCode], ['location', ['standard', 'left', 'right', 'numpad'][e.loc]], ['modifiers', e.mods]].map(([k, v]) => <div key={k} className="rounded-xl bg-soft px-4 py-3"><dt className="text-xs text-muted">{k}</dt><dd className="font-mono text-lg font-semibold">{String(v)}</dd></div>)}</dl>}</div>
  )
}
