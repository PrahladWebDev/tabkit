import { useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import { ArrowDown, ArrowUp, Download } from 'lucide-react'
import { Btn, Dropzone, Input, Seg, Textarea } from '../components/UI.jsx'
import { takePending } from '../lib/pending.js'
import { downloadBlob } from '../lib/utils.js'

const SAMPLE = 'name,city,qty,price\nAda,Paris,12,4.5\nLin,Oslo,8,\nMo,Rome,21,9.25\nZoe,Paris,5,3\nAda,Paris,12,4.5'
export default function CsvViewer({ start = 'table' }) {
  const [text, setText] = useState(SAMPLE), [tab, setTab] = useState(start), [q, setQ] = useState(''), [sort, setSort] = useState(null)
  useEffect(() => { const f = takePending()[0]; if (f) f.text().then(setText) }, [])
  const parsed = useMemo(() => Papa.parse(text.trim(), { header: true, skipEmptyLines: true, dynamicTyping: true }), [text])
  const cols = parsed.meta.fields || [], rows = parsed.data
  const view = useMemo(() => {
    let r = rows; if (q.trim()) { const k = q.toLowerCase(); r = r.filter((x) => cols.some((c) => String(x[c] ?? '').toLowerCase().includes(k))) }
    if (sort) r = [...r].sort((a, b) => { const x = a[sort.c], y = b[sort.c]; const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true }); return sort.dir * c })
    return r
  }, [rows, q, sort, cols])
  const stats = useMemo(() => cols.map((c) => {
    const v = rows.map((r) => r[c]), nn = v.filter((x) => x !== null && x !== undefined && x !== ''), nums = nn.filter((x) => typeof x === 'number'), u = new Set(nn.map(String))
    const type = !nn.length ? 'empty' : nums.length === nn.length ? 'number' : nums.length ? 'mixed' : nn.every((x) => /^\d{4}-\d{2}-\d{2}/.test(String(x))) ? 'date' : 'text'
    const top = [...nn.reduce((m, x) => m.set(String(x), (m.get(String(x)) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]).slice(0, 3)
    return { c, type, missing: v.length - nn.length, unique: u.size, min: nums.length ? Math.min(...nums) : null, max: nums.length ? Math.max(...nums) : null, mean: nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null, top }
  }), [rows, cols])
  const dupes = rows.length - new Set(rows.map((r) => JSON.stringify(r))).size
  return (
    <div className="space-y-4">
      {!text.trim() || tab === 'input' ? null : null}
      <div className="flex flex-wrap items-center gap-3"><Seg value={tab} onChange={setTab} options={[['table', 'Table'], ['stats', 'Column stats'], ['input', 'Edit data']]} />
        <span className="text-sm text-muted">{rows.length} rows · {cols.length} columns · {dupes} duplicate row{dupes === 1 ? '' : 's'}</span>
        <Btn size="sm" className="ml-auto" disabled={!view.length} onClick={() => downloadBlob(new Blob([Papa.unparse(view, { newline: '\n' })], { type: 'text/csv' }), 'filtered.csv')}><Download size={14} />Save CSV ({view.length})</Btn></div>
      {tab === 'input' && <div className="space-y-3"><Textarea className="h-72 w-full" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste CSV…" /><Dropzone accept=".csv,.tsv,.txt,text/csv" onFiles={async ([f]) => setText(await f.text())} title="Or drop a CSV file" /></div>}
      {parsed.errors.length > 0 && tab !== 'input' && <p className="text-[13px] text-[#b8620a]">Parsing note: {parsed.errors[0].message} (row {parsed.errors[0].row + 1})</p>}
      {tab === 'table' && (<><Input placeholder="Filter rows…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" aria-label="Filter rows" />
        <div className="max-h-[32rem] overflow-auto rounded-xl border border-line"><table className="w-full border-collapse text-sm"><thead className="sticky top-0 bg-soft"><tr><th className="border-b border-line px-3 py-2 text-left text-xs text-muted">#</th>{cols.map((c) => <th key={c} className="border-b border-line px-3 py-2 text-left"><button className="inline-flex cursor-pointer items-center gap-1 font-semibold" onClick={() => setSort((s) => (s?.c === c ? (s.dir === 1 ? { c, dir: -1 } : null) : { c, dir: 1 }))}>{c}{sort?.c === c && (sort.dir === 1 ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}</button></th>)}</tr></thead>
          <tbody>{view.slice(0, 500).map((r, i) => <tr key={i} className="odd:bg-surface even:bg-bg/40"><td className="px-3 py-1.5 text-xs text-muted">{i + 1}</td>{cols.map((c) => <td key={c} className={`px-3 py-1.5 ${typeof r[c] === 'number' ? 'text-right font-mono' : ''}`}>{r[c] === null || r[c] === undefined || r[c] === '' ? <span className="text-muted">—</span> : String(r[c])}</td>)}</tr>)}</tbody></table></div>
        {view.length > 500 && <p className="text-[13px] text-muted">Showing the first 500 of {view.length} rows. The saved CSV has them all.</p>}</>)}
      {tab === 'stats' && <div className="grid gap-3 sm:grid-cols-2">{stats.map((s) => <div key={s.c} className="rounded-xl border border-line bg-surface p-4"><div className="flex items-baseline justify-between"><span className="font-display text-lg font-bold">{s.c}</span><span className="rounded-md bg-soft px-2 py-0.5 text-xs font-semibold text-muted">{s.type}</span></div>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm"><dt className="text-muted">Missing</dt><dd className="text-right font-mono">{s.missing} ({rows.length ? Math.round((s.missing / rows.length) * 100) : 0}%)</dd><dt className="text-muted">Unique</dt><dd className="text-right font-mono">{s.unique}</dd>
          {s.mean !== null && <><dt className="text-muted">Min / Max</dt><dd className="text-right font-mono">{s.min} / {s.max}</dd><dt className="text-muted">Mean</dt><dd className="text-right font-mono">{+s.mean.toFixed(4)}</dd></>}</dl>
        {s.top.length > 0 && s.type !== 'number' && <p className="mt-2 text-[13px] text-muted">Most common: {s.top.map(([v, n]) => `${v} (${n})`).join(', ')}</p>}</div>)}</div>}
    </div>
  )
}
