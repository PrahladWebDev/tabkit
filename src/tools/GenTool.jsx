import { useMemo, useState } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { Btn, CopyBtn, Field, Input, Select, Textarea } from '../components/UI.jsx'
import { gens } from '../lib/gens.js'
import { downloadBlob } from '../lib/utils.js'

export default function GenTool({ id }) {
  const cfg = gens[id]
  const [v, setV] = useState(() => Object.fromEntries(cfg.fields.map((f) => [f.key, f.def])))
  const [tick, setTick] = useState(0)
  const set = (k, x) => setV((p) => ({ ...p, [k]: x }))
  const { out, err } = useMemo(() => {
    try { return { out: cfg.generate(v), err: '' } } catch (e) { return { out: null, err: e.message } }
  }, [v, tick, cfg])
  const text = out?.text || ''
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className="space-y-4">
        {cfg.fields.filter((f) => !f.when || f.when(v)).map((f) => (
          <Field key={f.key} label={f.label}>
            {f.type === 'select' ? <Select value={v[f.key]} onChange={(e) => set(f.key, e.target.value)}>{f.choices.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</Select>
              : f.type === 'textarea' ? <Textarea className="h-40 w-full !font-sans" value={v[f.key]} onChange={(e) => set(f.key, e.target.value)} />
              : <Input type={f.type === 'number' ? 'number' : 'text'} value={v[f.key]} onChange={(e) => set(f.key, e.target.value)} />}
          </Field>
        ))}
        {!cfg.static && <Btn variant="primary" className="w-full" onClick={() => setTick((t) => t + 1)}><RefreshCw size={15} />Generate again</Btn>}
      </div>
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <span className="label !mb-0">Result</span>
          <div className="flex gap-1.5"><CopyBtn text={text} /><Btn size="sm" disabled={!text} onClick={() => downloadBlob(new Blob([text], { type: 'text/plain' }), `${id}.txt`)}><Download size={14} />Save</Btn></div>
        </div>
        {cfg.swatches && text && <div className="mb-2 flex flex-wrap gap-1.5">{text.split('\n').map((c, i) => <span key={i} title={c} className="h-9 w-9 rounded-lg border border-line" style={{ background: c }} />)}</div>}
        <Textarea readOnly className="h-72 w-full lg:h-[26rem]" value={text} aria-label="Result" />
        {out?.hint && <p className="mt-2 text-[13px] text-muted">{out.hint}</p>}
        {err && <p className="mt-2 rounded-xl bg-[color-mix(in_oklab,#e03131_12%,transparent)] px-3 py-2 text-[13px] text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
      </div>
    </div>
  )
}
