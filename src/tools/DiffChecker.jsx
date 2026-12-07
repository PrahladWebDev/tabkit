import { useMemo, useState } from 'react'
import { diffLines, diffWords, diffChars } from 'diff'
import { Seg, Textarea, Field } from '../components/UI.jsx'

export default function DiffChecker() {
  const [a, setA] = useState('The quick brown fox\njumps over the lazy dog\nand runs away.')
  const [b, setB] = useState('The quick red fox\njumps over the sleepy dog\nand runs far away.')
  const [mode, setMode] = useState('words')
  const parts = useMemo(() => ({ lines: diffLines, words: diffWords, chars: diffChars }[mode](a, b)), [a, b, mode])
  const stats = parts.reduce((s, p) => ({ add: s.add + (p.added ? p.value.length : 0), del: s.del + (p.removed ? p.value.length : 0) }), { add: 0, del: 0 })
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Seg value={mode} onChange={setMode} options={[['lines', 'Lines'], ['words', 'Words'], ['chars', 'Characters']]} />
        <p className="text-sm text-muted"><span className="font-semibold text-[#2f9e44]">+{stats.add}</span> added, <span className="font-semibold text-[#e03131]">−{stats.del}</span> removed</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Original"><Textarea className="h-48 w-full" value={a} onChange={(e) => setA(e.target.value)} /></Field>
        <Field label="Changed"><Textarea className="h-48 w-full" value={b} onChange={(e) => setB(e.target.value)} /></Field>
      </div>
      <div>
        <span className="label">Differences</span>
        <pre className="min-h-24 whitespace-pre-wrap break-words rounded-xl border border-line bg-surface p-4 font-mono text-[13px] leading-relaxed">
          {parts.map((p, i) => p.added
            ? <ins key={i} className="rounded-sm bg-[#2f9e44]/20 text-[#1b7a30] no-underline dark:text-[#8ce99a]">{p.value}</ins>
            : p.removed
              ? <del key={i} className="rounded-sm bg-[#e03131]/20 text-[#c92a2a] dark:text-[#ffa8a8]">{p.value}</del>
              : <span key={i}>{p.value}</span>)}
        </pre>
      </div>
    </div>
  )
}
