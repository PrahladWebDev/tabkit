import { useMemo, useState } from 'react'
import { diffJson } from 'diff'
import { Textarea } from '../components/UI.jsx'

export default function JsonDiff() {
  const [a, setA] = useState('{\n  "name": "Tabkit",\n  "tools": 120,\n  "tags": ["pdf", "json"]\n}')
  const [b, setB] = useState('{\n  "name": "Tabkit",\n  "tools": 160,\n  "tags": ["pdf", "image"],\n  "local": true\n}')
  const r = useMemo(() => {
    try { return { parts: diffJson(JSON.parse(a || 'null'), JSON.parse(b || 'null')) } } catch (e) { return { err: e.message } }
  }, [a, b])
  const add = r.parts?.filter((p) => p.added).reduce((n, p) => n + p.count, 0) || 0
  const del = r.parts?.filter((p) => p.removed).reduce((n, p) => n + p.count, 0) || 0
  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label><span className="label">Original JSON</span><Textarea rows={10} value={a} onChange={(e) => setA(e.target.value)} /></label>
        <label><span className="label">Changed JSON</span><Textarea rows={10} value={b} onChange={(e) => setB(e.target.value)} /></label>
      </div>
      {r.err ? <p className="rounded-xl bg-[color-mix(in_oklab,#e03131_12%,transparent)] px-4 py-3 text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{r.err}</p> : (
        <>
          <p className="text-sm text-muted">{add + del === 0 ? 'The two JSON documents are the same.' : <><span className="font-semibold text-[#2f9e44]">+{add}</span> added, <span className="font-semibold text-[#e03131]">−{del}</span> removed. Key order is ignored.</>}</p>
          <pre className="max-h-[28rem] overflow-auto rounded-xl border border-line bg-surface p-4 font-mono text-[13px] leading-6">
            {r.parts.map((p, i) => p.value.replace(/\n$/, '').split('\n').map((l, j) => (
              <div key={`${i}-${j}`} className={p.added ? 'bg-[color-mix(in_oklab,#2f9e44_18%,transparent)]' : p.removed ? 'bg-[color-mix(in_oklab,#e03131_16%,transparent)]' : ''}>{p.added ? '+ ' : p.removed ? '− ' : '  '}{l}</div>
            )))}
          </pre>
        </>
      )}
    </div>
  )
}
