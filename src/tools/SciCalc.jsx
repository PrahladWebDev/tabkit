import { useEffect, useRef, useState } from 'react'
import { Btn, Seg } from '../components/UI.jsx'

const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round, fact: (n) => { if (n < 0 || !Number.isInteger(n) || n > 170) throw new Error('Factorial needs a whole number from 0 to 170'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r } }
function evaluate(src, deg) {
  const toks = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/√/g, 'sqrt').match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[a-z_]+\d*|[-+*/^%!(),]|\S/gi) || []
  let i = 0; const peek = () => toks[i], eat = (t) => { if (toks[i] !== t) throw new Error(`Expected “${t}”`); i++ }
  const trig = (f, x) => (deg && ['sin', 'cos', 'tan'].includes(f) ? FN[f]((x * Math.PI) / 180) : deg && ['asin', 'acos', 'atan'].includes(f) ? (FN[f](x) * 180) / Math.PI : FN[f](x))
  function primary() {
    const t = toks[i++]
    if (t === undefined) throw new Error('Incomplete expression')
    if (/^[\d.]/.test(t)) return parseFloat(t)
    if (t === '(') { const v = expr(); eat(')'); return v }
    if (t === '-') return -unary(); if (t === '+') return unary()
    const k = t.toLowerCase()
    if (k === 'pi') return Math.PI; if (k === 'e') return Math.E; if (k === 'ans') return Number.isFinite(+scope.ans) ? +scope.ans : 0
    if (FN[k]) { eat('('); const a = expr(); eat(')'); return ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'].includes(k) ? trig(k, a) : FN[k](a) }
    throw new Error(`Unknown “${t}”`)
  }
  function postfix() { let v = primary(); while (peek() === '!' || peek() === '%') { if (toks[i++] === '!') v = FN.fact(v); else v /= 100 } return v }
  function power() { const b = postfix(); if (peek() === '^') { i++; return b ** unary() } return b }
  function unary() { if (peek() === '-') { i++; return -unary() } if (peek() === '+') { i++; return unary() } return power() }
  function term() { let v = unary(); while (peek() === '*' || peek() === '/') { const o = toks[i++], r = unary(); v = o === '*' ? v * r : v / r } return v }
  function expr() { let v = term(); while (peek() === '+' || peek() === '-') { const o = toks[i++], r = term(); v = o === '+' ? v + r : v - r } return v }
  const v = expr(); if (i < toks.length) throw new Error(`Unexpected “${toks[i]}”`); return v
}
const scope = { ans: 0 }
const KEYS = [['sin(', 'sin'], ['cos(', 'cos'], ['tan(', 'tan'], ['ln(', 'ln'], ['log(', 'log'], ['sqrt(', '√'], ['^', 'xʸ'], ['!', 'n!'], ['(', '('], [')', ')'], ['pi', 'π'], ['e', 'e'], ['7'], ['8'], ['9'], ['÷', '÷'], ['4'], ['5'], ['6'], ['×', '×'], ['1'], ['2'], ['3'], ['-', '−'], ['0'], ['.'], ['%'], ['+', '+']]
export default function SciCalc() {
  const [s, setS] = useState(''), [deg, setDeg] = useState(true), [hist, setHist] = useState([]), [out, setOut] = useState({ v: '', err: '' }), ref = useRef(null)
  useEffect(() => { if (!s.trim()) return setOut({ v: '', err: '' }); try { const r = evaluate(s, deg); setOut({ v: Number.isFinite(r) ? String(+r.toPrecision(14)) : r > 0 ? '∞' : r < 0 ? '−∞' : 'undefined', err: '' }) } catch (e) { setOut({ v: '', err: e.message }) } }, [s, deg])
  const commit = () => { if (out.v && !['∞', '−∞', 'undefined'].includes(out.v)) { scope.ans = out.v; setHist((h) => [[s, out.v], ...h].slice(0, 12)); setS('') } }
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div className="space-y-3">
        <div className="rounded-2xl bg-ink p-4 text-bg"><input ref={ref} value={s} onChange={(e) => setS(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && commit()} aria-label="Expression" placeholder="2*(3+4)^2" className="w-full bg-transparent font-mono text-xl outline-none placeholder:text-bg/40" autoFocus /><div className="mt-1 min-h-9 text-right font-display text-3xl font-extrabold tabular-nums">{out.err ? <span className="text-base font-medium opacity-60">{out.err}</span> : out.v || '0'}</div></div>
        <div className="flex items-center justify-between"><Seg value={deg ? 'deg' : 'rad'} onChange={(v) => setDeg(v === 'deg')} options={[['deg', 'Degrees'], ['rad', 'Radians']]} /><span className="text-xs text-muted">Enter to save · ans = last answer</span></div>
        <div className="grid grid-cols-4 gap-2">{KEYS.map(([k, l]) => <button key={k} onClick={() => { setS((p) => p + k); ref.current?.focus() }} className="h-11 cursor-pointer rounded-xl bg-soft text-[15px] font-semibold hover:bg-line">{l || k}</button>)}
          <button onClick={() => setS('')} className="h-11 cursor-pointer rounded-xl bg-[#e03131]/15 font-semibold text-[#c92a2a]">C</button><button onClick={() => setS((p) => p.slice(0, -1))} className="h-11 cursor-pointer rounded-xl bg-soft font-semibold hover:bg-line">⌫</button><button onClick={() => setS((p) => p + 'ans')} className="h-11 cursor-pointer rounded-xl bg-soft font-semibold hover:bg-line">ans</button><button onClick={commit} className="h-11 cursor-pointer rounded-xl bg-accent font-bold text-white">=</button></div>
      </div>
      <div><div className="label">History</div>{hist.length ? <ul className="divide-y divide-line rounded-xl border border-line bg-surface">{hist.map(([a, b], i) => <li key={i}><button className="flex w-full cursor-pointer justify-between gap-3 px-4 py-2.5 text-left hover:bg-soft" onClick={() => setS(b)}><span className="truncate font-mono text-sm text-muted">{a}</span><span className="font-mono text-sm font-semibold">= {b}</span></button></li>)}</ul> : <p className="text-sm text-muted">Your calculations will appear here.</p>}</div>
    </div>
  )
}
