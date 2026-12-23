import { useEffect, useMemo, useState } from 'react'
import { ClipboardPaste, Download, Trash2, Sparkles, ArrowLeftRight, AlertCircle } from 'lucide-react'
import { Btn, CopyBtn, Input, Select, Textarea, Field } from './UI.jsx'
import { downloadBlob } from '../lib/utils.js'
import { takePending } from '../lib/pending.js'

export default function TransformTool({ id }) {
  const [cfg, setCfg] = useState(null)
  const [input, setInput] = useState('')
  const [opts, setOpts] = useState({})

  useEffect(() => {
    let live = true
    import('../lib/transforms.js').then((m) => {
      if (!live) return
      const c = m.transforms[id]
      setCfg(c)
      setOpts(Object.fromEntries((c.options || []).map((o) => [o.key, o.default])))
    })
    return () => { live = false }
  }, [id])
  useEffect(() => { const f = takePending()[0]; if (f) f.text().then(setInput) }, [])

  const { out, err } = useMemo(() => {
    if (!cfg || !input.trim()) return { out: '', err: '' }
    try { return { out: String(cfg.run(input, opts)), err: '' } } catch (e) { return { out: '', err: e.message || 'Could not process this input.' } }
  }, [cfg, input, opts])

  if (!cfg) return <div className="text-sm text-muted">Loading…</div>
  const paste = async () => { try { setInput(await navigator.clipboard.readText()) } catch {} }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {(cfg.options || []).map((o) => (
          <Field key={o.key} label={o.label} className="min-w-44">
            {o.type === 'text' || o.type === 'number'
              ? <Input type={o.type} placeholder={o.placeholder} value={opts[o.key] ?? o.default} onChange={(e) => setOpts((p) => ({ ...p, [o.key]: e.target.value }))} />
              : <Select value={opts[o.key] ?? o.default} onChange={(e) => setOpts((p) => ({ ...p, [o.key]: e.target.value }))}>
                  {o.choices.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>}
          </Field>
        ))}
        <div className="ml-auto flex flex-wrap gap-2">
          <Btn size="sm" onClick={paste}><ClipboardPaste size={14} />Paste</Btn>
          {cfg.sample && <Btn size="sm" onClick={() => setInput(cfg.sample)}><Sparkles size={14} />Example</Btn>}
          <Btn size="sm" onClick={() => setInput('')} disabled={!input}><Trash2 size={14} />Clear</Btn>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field label={cfg.inLabel || 'Input'}>
          <Textarea className="h-72 w-full lg:h-[26rem]" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste or type here, or drop a text file on the home page…" />
        </Field>
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <span className="label !mb-0">{cfg.outLabel || 'Output'}</span>
            <div className="flex flex-wrap gap-1.5">
              <CopyBtn text={out} />
              <Btn size="sm" disabled={!out} onClick={() => downloadBlob(new Blob([out], { type: 'text/plain' }), `result.${cfg.ext || 'txt'}`)}><Download size={14} />Save</Btn>
              <Btn size="sm" disabled={!out} onClick={() => setInput(out)} title="Use the output as the new input"><ArrowLeftRight size={14} />Reuse</Btn>
            </div>
          </div>
          <Textarea readOnly className="h-72 w-full lg:h-[26rem]" value={out} placeholder="The result appears here as you type." />
          {err && (
            <div className="mt-2 flex items-start gap-2 rounded-xl bg-[color-mix(in_oklab,#e03131_12%,transparent)] px-3 py-2 text-[13px] text-[#c92a2a] dark:text-[#ff8787]" role="alert">
              <AlertCircle size={16} className="mt-0.5 shrink-0" /><span>{err}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
