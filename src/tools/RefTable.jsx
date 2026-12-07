import { useMemo, useState } from 'react'
import { Input } from '../components/UI.jsx'
import { REFS } from '../lib/refs.js'
import { toast } from '../lib/toast.js'

export default function RefTable({ id }) {
  const r = REFS[id], [q, setQ] = useState('')
  const rows = useMemo(() => { const k = q.trim().toLowerCase(); return k ? r.rows.filter((x) => x.some((c) => String(c).toLowerCase().includes(k))) : r.rows }, [q, r])
  const cp = (t) => { navigator.clipboard?.writeText(String(t)).then(() => toast('Copied')) }
  return (
    <div className="space-y-3"><Input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" aria-label="Search" />
      <div className="max-h-[34rem] overflow-auto rounded-xl border border-line"><table className="w-full border-collapse text-sm"><thead className="sticky top-0 bg-soft"><tr>{r.cols.map((c) => <th key={c} className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted">{c}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i} className="border-t border-line hover:bg-soft">{row.map((c, j) => <td key={j} className={`px-3 py-2 ${r.mono?.includes(j) ? 'font-mono' : ''}`}>{r.copy === j ? <button className="cursor-pointer text-left hover:text-accent" onClick={() => cp(c)} title="Click to copy">{c}</button> : String(c)}</td>)}</tr>)}</tbody></table>{!rows.length && <p className="p-4 text-sm text-muted">Nothing matches “{q}”.</p>}</div>
      {r.copy !== undefined && <p className="text-[13px] text-muted">Click the first column to copy it.</p>}</div>
  )
}
