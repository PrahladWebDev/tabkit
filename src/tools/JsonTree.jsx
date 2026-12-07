import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { Btn, CopyBtn, Textarea } from '../components/UI.jsx'
import { takePending } from '../lib/pending.js'
import { useEffect } from 'react'

const COL = { string: '#2f9e44', number: '#e8890c', boolean: '#8e44ec', null: '#868e96' }
function Node({ k, v, path, depth, open, setOpen, force }) {
  const isObj = v !== null && typeof v === 'object', arr = Array.isArray(v)
  const id = path, isOpen = force !== null ? force : open[id] ?? depth < 2
  const keys = isObj ? Object.keys(v) : []
  const label = k !== null && <><span className="text-[#1c7ed6]">{arr ? '' : JSON.stringify(k)}{!arr && ': '}</span></>
  if (!isObj) { const t = v === null ? 'null' : typeof v; return <div className="py-0.5 pl-5 font-mono text-[13px]" title={path}>{k !== null && !(typeof k === 'number') && <span className="text-[#1c7ed6]">{JSON.stringify(k)}: </span>}{typeof k === 'number' && <span className="text-muted">{k}: </span>}<span style={{ color: COL[t] }}>{JSON.stringify(v)}</span></div> }
  return (
    <div className="font-mono text-[13px]">
      <button type="button" onClick={() => setOpen((o) => ({ ...o, [id]: !isOpen }))} className="flex cursor-pointer items-center gap-1 py-0.5 text-left hover:bg-soft" title={path}>
        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {k !== null && (typeof k === 'number' ? <span className="text-muted">{k}: </span> : <span className="text-[#1c7ed6]">{JSON.stringify(k)}: </span>)}
        <span className="text-muted">{arr ? `[${keys.length}]` : `{${keys.length}}`}</span>
      </button>
      {isOpen && <div className="ml-2 border-l border-line pl-3">{keys.map((kk) => <Node key={kk} k={arr ? +kk : kk} v={v[kk]} path={`${path}${arr ? `[${kk}]` : /^[A-Za-z_$][\w$]*$/.test(kk) ? `.${kk}` : `["${kk}"]`}`} depth={depth + 1} open={open} setOpen={setOpen} force={force} />)}</div>}
    </div>
  )
}
export default function JsonTree() {
  const [text, setText] = useState('{"name":"Tabkit","tools":[{"id":1,"tags":["a","b"]},{"id":2,"tags":[]}],"local":true,"meta":null}')
  const [open, setOpen] = useState({}), [force, setForce] = useState(null)
  useEffect(() => { const f = takePending()[0]; if (f) f.text().then(setText) }, [])
  const { data, err } = useMemo(() => { try { return { data: JSON.parse(text), err: '' } } catch (e) { return { data: undefined, err: e.message } } }, [text])
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div><Textarea className="h-96 w-full lg:h-[30rem]" value={text} onChange={(e) => setText(e.target.value)} aria-label="JSON" placeholder="Paste JSON here…" /></div>
      <div>
        <div className="mb-2 flex gap-2"><Btn size="sm" onClick={() => { setForce(true); setTimeout(() => setForce(null), 0); setOpen({}) }}>Expand all</Btn><Btn size="sm" onClick={() => { setForce(false); setTimeout(() => setForce(null), 0); setOpen({}) }}>Collapse all</Btn><CopyBtn text={data !== undefined ? JSON.stringify(data, null, 2) : ''} label="Copy formatted" /></div>
        <div className="h-96 overflow-auto rounded-xl border border-line bg-surface p-3 lg:h-[30rem]">
          {err ? <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p> : data !== undefined && <Node k={null} v={data} path="$" depth={0} open={open} setOpen={setOpen} force={force} />}
        </div>
        <p className="mt-2 text-[13px] text-muted">Hover any value to see its path.</p>
      </div>
    </div>
  )
}
