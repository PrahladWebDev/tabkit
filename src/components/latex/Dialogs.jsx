import { useEffect, useRef, useState } from 'react'
import { Copy, FilePlus, Pencil, Trash2, Upload, X } from 'lucide-react'
import { Btn } from '../UI.jsx'
import { TEMPLATES } from '../../lib/latex/templates.js'
import { createProject, deleteProject, listProjects, listVersions, loadFiles, readZip, saveProject } from '../../lib/latex/store.js'

const icon = 'cursor-pointer rounded-lg p-2 text-muted hover:bg-soft hover:text-ink'
const when = (t) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function Dialog({ title, onClose, children, wide }) {
  const ref = useRef(null)
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === ref.current && onClose()} aria-label={title}
      className={`m-auto max-h-[86dvh] w-[calc(100vw-2rem)] ${wide ? 'max-w-3xl' : 'max-w-lg'} overflow-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50`}>
      <div className="p-5">
        <div className="mb-4 flex items-center"><h2 className="flex-1 font-display text-xl font-bold">{title}</h2><button type="button" aria-label="Close" className={icon} onClick={onClose}><X size={18} /></button></div>
        {children}
      </div>
    </dialog>
  )
}

export function Projects({ current, onOpen, onClose, onRenamed }) {
  const [list, setList] = useState([]), [err, setErr] = useState('')
  const refresh = () => listProjects().then(setList)
  useEffect(() => { refresh() }, [])
  const make = async (p) => { try { onOpen(await createProject(p)) } catch { setErr('The project could not be saved. This browser may be out of storage.') } }
  const unzip = async (e) => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    try {
      const files = /\.zip$/i.test(f.name) ? await readZip(f) : { [f.name]: await f.text() }
      if (!Object.keys(files).some((p) => /\.tex$/i.test(p))) throw 0
      await make({ name: f.name.replace(/\.[^.]+$/, ''), files })
    } catch { setErr('That file has no LaTeX source in it. Choose a .tex file, or a ZIP with one inside.') }
  }
  const rename = async (p) => { const n = window.prompt('Project name', p.name)?.trim(); if (n) { await saveProject({ ...p, name: n }); if (p.id === current) onRenamed(n); refresh() } }
  const remove = async (p) => { if (window.confirm(`Delete “${p.name}” and its history? This cannot be undone.`)) { await deleteProject(p.id); const l = await listProjects(); setList(l); if (p.id === current) onOpen(l[0] || await createProject({ name: 'My document', files: TEMPLATES[0].files })) } }
  return (
    <Dialog title="Projects" onClose={onClose} wide>
      <h3 className="mb-2 text-sm font-semibold text-muted">Start a new one</h3>
      <div className="grid gap-2 sm:grid-cols-3">
        {TEMPLATES.map((t) => (
          <button key={t.name} type="button" onClick={() => make({ name: t.name === 'Blank' ? 'Untitled' : t.name, files: t.files })} className="cursor-pointer rounded-xl border border-line p-3 text-left hover:border-accent">
            <span className="flex items-center gap-2 text-sm font-semibold"><FilePlus size={15} className="shrink-0 text-accent" />{t.name}</span><span className="text-[13px] text-muted">{t.desc}</span>
          </button>
        ))}
      </div>
      <label className="btn btn-ghost mt-3"><Upload size={15} />Import ZIP or .tex<input type="file" accept=".zip,.tex" hidden onChange={unzip} /></label>
      {err && <p className="mt-2 text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{err}</p>}
      <h3 className="mb-1 mt-6 text-sm font-semibold text-muted">Your projects</h3>
      <ul className="divide-y divide-line">
        {list.map((p) => (
          <li key={p.id} className="flex items-center gap-1 py-1.5">
            <button type="button" onClick={() => onOpen(p)} className="min-w-0 flex-1 cursor-pointer rounded-lg px-2 py-1 text-left hover:bg-soft"><span className="block truncate text-sm font-semibold">{p.name}{p.id === current && <span className="ml-2 font-normal text-accent">open</span>}</span><span className="text-xs text-muted">{when(p.updated)}</span></button>
            <button type="button" aria-label={`Rename ${p.name}`} className={icon} onClick={() => rename(p)}><Pencil size={15} /></button>
            <button type="button" aria-label={`Copy ${p.name}`} className={icon} onClick={async () => { await createProject({ ...p, name: `${p.name} copy`, files: await loadFiles(p.id) }); refresh() }}><Copy size={15} /></button>
            <button type="button" aria-label={`Delete ${p.name}`} className={icon} onClick={() => remove(p)}><Trash2 size={15} /></button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[13px] text-muted">Projects are kept in this browser only. Clearing site data deletes them, so download a ZIP of anything important.</p>
    </Dialog>
  )
}

export function History({ pid, onSave, onRestore, onClose }) {
  const [list, setList] = useState(null)
  const refresh = () => listVersions(pid).then(setList)
  useEffect(() => { refresh() }, [])
  return (
    <Dialog title="History" onClose={onClose}>
      <Btn size="sm" onClick={async () => { const n = window.prompt('Name this version', ''); if (n !== null) { await onSave(n.trim() || 'Saved version'); refresh() } }}>Save this version</Btn>
      {list?.length === 0 && <p className="mt-4 text-sm text-muted">No versions yet. One is also saved now and then when you recompile.</p>}
      <ul className="mt-3 divide-y divide-line">
        {list?.map((v) => (
          <li key={v.id} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{v.label}</span><span className="text-xs text-muted">{when(v.at)}, {Object.keys(v.files).length} files</span></span><Btn size="sm" onClick={() => onRestore(v)}>Restore</Btn></li>
        ))}
      </ul>
    </Dialog>
  )
}

const SYMBOLS = {
  Greek: 'alpha α,beta β,gamma γ,delta δ,epsilon ϵ,varepsilon ε,zeta ζ,eta η,theta θ,kappa κ,lambda λ,mu μ,nu ν,xi ξ,pi π,rho ρ,sigma σ,tau τ,phi ϕ,varphi φ,chi χ,psi ψ,omega ω,Gamma Γ,Delta Δ,Theta Θ,Lambda Λ,Pi Π,Sigma Σ,Phi Φ,Psi Ψ,Omega Ω',
  Operators: 'times ×,div ÷,pm ±,mp ∓,cdot ⋅,ast ∗,circ ∘,oplus ⊕,otimes ⊗,sum ∑,prod ∏,int ∫,iint ∬,oint ∮,partial ∂,nabla ∇,infty ∞,prime ′',
  Relations: 'leq ≤,geq ≥,neq ≠,approx ≈,equiv ≡,sim ∼,cong ≅,propto ∝,ll ≪,gg ≫,in ∈,notin ∉,subset ⊂,subseteq ⊆,supset ⊃,cup ∪,cap ∩,emptyset ∅,perp ⊥,parallel ∥',
  'Arrows and logic': 'to →,leftarrow ←,leftrightarrow ↔,Rightarrow ⇒,Leftarrow ⇐,Leftrightarrow ⇔,mapsto ↦,uparrow ↑,downarrow ↓,forall ∀,exists ∃,neg ¬,land ∧,lor ∨,therefore ∴,angle ∠,ldots …,cdots ⋯,hbar ℏ,ell ℓ,Re ℜ,Im ℑ,aleph ℵ',
}
export function Symbols({ onPick, onClose }) {
  return (
    <Dialog title="Symbols" onClose={onClose}>
      {Object.entries(SYMBOLS).map(([g, l]) => (
        <div key={g} className="mb-4"><h3 className="mb-1.5 text-sm font-semibold text-muted">{g}</h3>
          <div className="flex flex-wrap gap-1">{l.split(',').map((s) => { const [c, ch] = s.split(' '); return <button key={c} type="button" title={`\\${c}`} aria-label={c} onClick={() => onPick(`\\${c} `)} className="h-9 w-9 cursor-pointer rounded-lg border border-line text-lg hover:border-accent hover:text-accent">{ch}</button> })}</div>
        </div>
      ))}
      <p className="text-[13px] text-muted">These work in math mode, between $ signs.</p>
    </Dialog>
  )
}
