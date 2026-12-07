import { useEffect, useMemo, useState } from 'react'
import { CopyBtn, Field, Input, Textarea, Toggle } from '../components/UI.jsx'
import { takePending } from '../lib/pending.js'

export default function FindReplace() {
  const [text, setText] = useState('The cat sat on the mat. The Cat was happy.'), [find, setFind] = useState('cat'), [rep, setRep] = useState('dog')
  const [o, setO] = useState({ regex: false, ci: true, word: false })
  useEffect(() => { const f = takePending()[0]; if (f) f.text().then(setText) }, [])
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }))
  const { out, count, err } = useMemo(() => {
    if (!find) return { out: text, count: 0, err: '' }
    try {
      let src = o.regex ? find : find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (o.word) src = `\\b(?:${src})\\b`
      const re = new RegExp(src, 'g' + (o.ci ? 'i' : '') + 'u'); let n = 0
      return { out: text.replace(re, (...a) => { n++; return o.regex ? rep.replace(/\$(\d+|&)/g, (m, g) => (g === '&' ? a[0] : typeof a[+g] === 'string' ? a[+g] : '')) : rep }), count: n, err: '' }
    } catch (e) { return { out: text, count: 0, err: e.message } }
  }, [text, find, rep, o])
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Find"><Input value={find} onChange={(e) => setFind(e.target.value)} className="font-mono" /></Field><Field label="Replace with"><Input value={rep} onChange={(e) => setRep(e.target.value)} className="font-mono" /></Field></div>
      <div className="flex flex-wrap gap-x-6 gap-y-2"><Toggle checked={o.ci} onChange={(v) => set('ci', v)}>Ignore case</Toggle><Toggle checked={o.word} onChange={(v) => set('word', v)}>Whole words</Toggle><Toggle checked={o.regex} onChange={(v) => set('regex', v)}>Regular expression ($1, $& work)</Toggle></div>
      {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}
      <div className="grid gap-4 lg:grid-cols-2"><Field label="Original text"><Textarea className="h-72 w-full !font-sans" value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <div><div className="mb-1.5 flex items-center justify-between"><span className="label !mb-0">Result · {count} replacement{count === 1 ? '' : 's'}</span><CopyBtn text={out} /></div><Textarea readOnly className="h-72 w-full !font-sans" value={out} /></div></div>
    </div>
  )
}
