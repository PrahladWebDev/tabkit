import { useEffect, useMemo, useState } from 'react'
import { Btn, Stat, Textarea } from '../components/UI.jsx'
import { takePending } from '../lib/pending.js'

export default function WordCounter() {
  const [text, setText] = useState('')
  useEffect(() => { const f = takePending()[0]; if (f) f.text().then(setText) }, [])
  const s = useMemo(() => {
    const t = text.trim()
    const w = t ? t.split(/\s+/).length : 0
    const sentences = (t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || []).filter((x) => x.trim()).length
    const paragraphs = t ? t.split(/\n\s*\n/).filter((x) => x.trim()).length : 0
    const freq = {}
    t.toLowerCase().match(/[\p{L}\p{N}']+/gu)?.forEach((x) => { if (x.length > 3) freq[x] = (freq[x] || 0) + 1 })
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 6)
    return { w, chars: text.length, noSpace: text.replace(/\s/g, '').length, sentences, paragraphs, read: Math.ceil(w / 238), speak: Math.ceil(w / 150), top }
  }, [text])
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <div>
        <Textarea className="h-80 w-full !font-sans !text-[15px] lg:h-[28rem]" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type, paste or drop text here…" />
        <div className="mt-2"><Btn size="sm" onClick={() => setText('')} disabled={!text}>Clear</Btn></div>
      </div>
      <div className="grid grid-cols-2 content-start gap-3">
        <Stat label="Words" value={s.w} />
        <Stat label="Characters" value={s.chars} />
        <Stat label="Without spaces" value={s.noSpace} />
        <Stat label="Sentences" value={s.sentences} />
        <Stat label="Paragraphs" value={s.paragraphs} />
        <Stat label="Reading time" value={`${s.read} min`} />
        <Stat label="Speaking time" value={`${s.speak} min`} />
        {s.top.length > 0 && (
          <div className="col-span-2 rounded-xl bg-soft px-4 py-3">
            <div className="mb-2 text-[13px] font-semibold text-muted">Most used words</div>
            <ul className="space-y-1 text-sm">{s.top.map(([w, n]) => <li key={w} className="flex justify-between"><span>{w}</span><span className="font-mono text-muted">{n}</span></li>)}</ul>
          </div>
        )}
      </div>
    </div>
  )
}
