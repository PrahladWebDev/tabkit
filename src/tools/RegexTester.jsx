import { useMemo, useState } from 'react'
import { CopyBtn, Field, Input, Textarea } from '../components/UI.jsx'

const FLAGS = [['g', 'global'], ['i', 'ignore case'], ['m', 'multiline'], ['s', 'dot matches newline'], ['u', 'unicode']]

export default function RegexTester() {
  const [pat, setPat] = useState('(\\w+)@(\\w+)\\.com')
  const [flags, setFlags] = useState('gi')
  const [text, setText] = useState('Write to ada@example.com or grace@navy.com.\nNot this: someone@site.org')
  const [rep, setRep] = useState('$2: $1')
  const r = useMemo(() => {
    if (!pat) return { matches: [], segs: [{ t: text }] }
    try {
      const re = new RegExp(pat, flags.includes('g') ? flags : flags + 'g')
      const matches = []
      for (const m of text.matchAll(re)) { matches.push(m); if (matches.length >= 500) break }
      const segs = []; let last = 0
      for (const m of matches) {
        if (m[0] === '') continue
        segs.push({ t: text.slice(last, m.index) }, { t: m[0], hit: true }); last = m.index + m[0].length
      }
      segs.push({ t: text.slice(last) })
      let replaced = ''
      try { replaced = text.replace(new RegExp(pat, flags), rep) } catch {}
      return { matches, segs, replaced }
    } catch (e) { return { err: e.message, matches: [], segs: [{ t: text }] } }
  }, [pat, flags, text, rep])
  const toggle = (f) => setFlags((x) => (x.includes(f) ? x.replace(f, '') : x + f))
  return (
    <div className="space-y-4">
      <Field label="Pattern">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xl text-muted">/</span>
          <Input className="font-mono" value={pat} onChange={(e) => setPat(e.target.value)} spellCheck={false} />
          <span className="font-mono text-xl text-muted">/{flags}</span>
        </div>
      </Field>
      {r.err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{r.err}</p>}
      <div className="flex flex-wrap gap-2">
        {FLAGS.map(([f, l]) => (
          <button key={f} onClick={() => toggle(f)} aria-pressed={flags.includes(f)} className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[13px] font-semibold ${flags.includes(f) ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface'}`}>
            <span className="font-mono">{f}</span> {l}
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Field label="Test text"><Textarea className="h-56 w-full" value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <div>
          <span className="label">Matches ({r.matches.length})</span>
          <pre className="h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-3.5 font-mono text-[13px] leading-relaxed">
            {r.segs.map((s, i) => (s.hit ? <mark key={i} className="mark">{s.t}</mark> : <span key={i}>{s.t}</span>))}
          </pre>
        </div>
      </div>
      {r.matches.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-soft text-[13px] text-muted"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Match</th><th className="px-3 py-2">Index</th><th className="px-3 py-2">Groups</th></tr></thead>
            <tbody>{r.matches.slice(0, 50).map((m, i) => (
              <tr key={i} className="border-t border-line align-top font-mono text-[13px]">
                <td className="px-3 py-1.5 text-muted">{i + 1}</td><td className="px-3 py-1.5">{m[0] || '(empty)'}</td><td className="px-3 py-1.5">{m.index}</td>
                <td className="px-3 py-1.5">{m.slice(1).map((g, j) => <span key={j} className="mr-2">${j + 1}=“{g ?? ''}”</span>)}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Field label="Replace with"><Input className="font-mono" value={rep} onChange={(e) => setRep(e.target.value)} /></Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between"><span className="label !mb-0">Result</span><CopyBtn text={r.replaced || ''} /></div>
          <pre className="min-h-11 whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-3 font-mono text-[13px]">{r.replaced}</pre>
        </div>
      </div>
    </div>
  )
}
