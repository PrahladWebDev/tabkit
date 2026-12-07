import { useMemo, useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { Btn, Field, Input } from '../components/UI.jsx'
import { parseColor, toHex } from './ColorConverter.jsx'

const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }

export default function ContrastChecker() {
  const [fg, setFg] = useState('#0e1726')
  const [bg, setBg] = useState('#ffe45c')
  const a = parseColor(fg), b = parseColor(bg)
  const ratio = useMemo(() => { if (!a || !b) return null; const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }, [fg, bg])
  const checks = ratio ? [['AA, normal text', 4.5], ['AA, large text', 3], ['AAA, normal text', 7], ['AAA, large text', 4.5], ['UI components', 3]] : []
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        {[['Text color', fg, setFg, a], ['Background', bg, setBg, b]].map(([l, v, s, p]) => (
          <div key={l} className="flex items-end gap-2">
            <Field label={l} className="w-44"><Input className="font-mono" value={v} onChange={(e) => s(e.target.value)} /></Field>
            <input type="color" aria-label={`${l} picker`} className="h-11 w-12" value={p ? toHex(p) : '#000000'} onChange={(e) => s(e.target.value)} />
          </div>
        ))}
        <Btn onClick={() => { setFg(bg); setBg(fg) }}><ArrowLeftRight size={15} />Swap</Btn>
      </div>
      {ratio ? (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-line p-6" style={{ background: toHex(b), color: toHex(a) }}>
            <p className="font-display text-3xl font-bold">Large sample text</p>
            <p className="mt-2 text-base">Regular body text at 16px. The quick brown fox jumps over the lazy dog.</p>
          </div>
          <div>
            <p className="font-display text-5xl font-extrabold tabular-nums">{ratio.toFixed(2)}<span className="text-2xl text-muted"> : 1</span></p>
            <ul className="mt-3 space-y-1.5">
              {checks.map(([l, min]) => (
                <li key={l} className="flex items-center justify-between rounded-lg bg-soft px-3 py-2 text-sm">
                  <span>{l}</span><span className={`font-semibold ${ratio >= min ? 'text-[#1b7a30] dark:text-[#8ce99a]' : 'text-[#c92a2a] dark:text-[#ff8787]'}`}>{ratio >= min ? 'Pass' : 'Fail'}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">Enter two valid colors, like #0e1726 or rgb(14, 23, 38).</p>}
    </div>
  )
}
