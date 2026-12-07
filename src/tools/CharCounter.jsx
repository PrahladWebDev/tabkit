import { useState } from 'react'
import { Textarea } from '../components/UI.jsx'

const LIMITS = [['X / Twitter post', 280], ['X Premium post', 25000], ['Instagram caption', 2200], ['Instagram bio', 150], ['LinkedIn post', 3000], ['LinkedIn headline', 220], ['Facebook post', 63206], ['YouTube title', 100], ['YouTube description', 5000], ['TikTok caption', 4000], ['Pinterest pin description', 500], ['Google title tag', 60], ['Meta description', 160], ['SMS (single GSM segment)', 160], ['WhatsApp status text', 700]]
const len = (s) => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].length
export default function CharCounter() {
  const [t, setT] = useState('')
  const n = t ? len(t) : 0
  return (
    <div className="space-y-4"><Textarea className="h-44 w-full !font-sans !text-base" value={t} onChange={(e) => setT(e.target.value)} placeholder="Type or paste your post…" aria-label="Post text" /><p className="text-sm text-muted"><b className="text-ink">{n}</b> characters · {t.trim() ? t.trim().split(/\s+/).length : 0} words · {(t.match(/#[\p{L}\p{N}_]+/gu) || []).length} hashtags</p>
      <ul className="grid gap-2 sm:grid-cols-2">{LIMITS.map(([name, max]) => { const over = n > max, pct = Math.min(100, (n / max) * 100); return <li key={name} className="rounded-xl border border-line bg-surface px-4 py-2.5"><div className="flex justify-between text-sm"><span className="font-semibold">{name}</span><span className={over ? 'font-bold text-[#e03131]' : 'text-muted'}>{n.toLocaleString('en-US')} / {max.toLocaleString('en-US')}</span></div><div className="mt-1.5 h-1.5 overflow-hidden rounded bg-soft"><div className="h-full" style={{ width: `${pct}%`, background: over ? '#e03131' : pct > 85 ? '#f08c00' : '#2f9e44' }} /></div></li> })}</ul>
      <p className="text-[13px] text-muted">Emoji and accented letters are counted as one character. Platforms count some things differently (X counts every link as 23). Limits change, so check the platform for anything critical.</p></div>
  )
}
