import { useState } from 'react'
import { CopyBtn, Field, Input } from '../components/UI.jsx'

const WHO = ['Owner', 'Group', 'Others'], BITS = [['r', 4], ['w', 2], ['x', 1]]
const PRE = [['644', 'Files (rw-r--r--)'], ['755', 'Scripts, dirs (rwxr-xr-x)'], ['600', 'Private (rw-------)'], ['700', 'Private dir'], ['777', 'Everyone (avoid)'], ['400', 'Read-only (SSH keys)']]
export default function ChmodCalc() {
  const [m, setM] = useState([6, 4, 4])
  const toggle = (i, b) => setM((p) => p.map((x, j) => (j === i ? x ^ b : x)))
  const oct = m.join(''), sym = m.map((x) => BITS.map(([c, b]) => (x & b ? c : '-')).join('')).join('')
  const setOct = (s) => { if (/^[0-7]{3}$/.test(s)) setM([...s].map(Number)) }
  return (
    <div className="space-y-5">
      <div className="overflow-x-auto"><table className="w-full max-w-lg text-sm"><thead><tr><th /> {BITS.map(([c]) => <th key={c} className="px-3 py-2 text-muted">{{ r: 'Read', w: 'Write', x: 'Execute' }[c]}</th>)}</tr></thead>
        <tbody>{WHO.map((w, i) => <tr key={w} className="border-t border-line"><td className="py-2 font-semibold">{w}</td>{BITS.map(([c, b]) => <td key={c} className="px-3 py-2 text-center"><input type="checkbox" className="h-5 w-5 cursor-pointer accent-[var(--accent)]" aria-label={`${w} ${c}`} checked={!!(m[i] & b)} onChange={() => toggle(i, b)} /></td>)}</tr>)}</tbody></table></div>
      <div className="grid max-w-lg gap-3 sm:grid-cols-2"><Field label="Octal"><Input value={oct} onChange={(e) => setOct(e.target.value)} className="font-mono text-lg" maxLength={3} /></Field><Field label="Symbolic"><Input readOnly value={sym} className="font-mono text-lg" /></Field></div>
      <div className="flex items-center gap-3 rounded-xl bg-ink px-4 py-3 font-mono text-bg"><span className="flex-1">chmod {oct} filename</span><CopyBtn text={`chmod ${oct} filename`} label="" /></div>
      <div className="flex flex-wrap gap-2">{PRE.map(([o, l]) => <button key={o} onClick={() => setOct(o)} className="cursor-pointer rounded-lg bg-soft px-3 py-1.5 text-sm hover:bg-line"><b className="font-mono">{o}</b> <span className="text-muted">{l}</span></button>)}</div>
    </div>
  )
}
