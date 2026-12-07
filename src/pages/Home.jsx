import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, ClipboardPaste, Search, UploadCloud, X } from 'lucide-react'
import { SITE } from '../config.js'
import { TOOLS, POPULAR, BY_SLUG } from '../data/tools.js'
import { CATEGORIES } from '../data/categories.js'
import { Icon } from '../lib/icons.jsx'
import { searchTools } from '../lib/search.js'
import { useFavs, useLocal } from '../lib/store.js'
import { setPending } from '../lib/pending.js'
import { fileKind, formatBytes } from '../lib/utils.js'
import { ToolTile, ToolRow, tint } from '../components/ToolCard.jsx'

const KIND_LABEL = { image: 'image', pdf: 'PDF', zip: 'ZIP archive', audio: 'audio file', video: 'video', csv: 'CSV file', json: 'JSON file', text: 'text file', other: 'file' }
const QUICK = ['PDF', 'Image', 'JSON', 'CSV', 'QR', 'Password', 'Color']

export default function Home() {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [over, setOver] = useState(false)
  const [dropped, setDropped] = useState(null)
  const [catFilter, setCatFilter] = useState('all')
  const [favs] = useFavs()
  const [recent] = useLocal('tk-recent', [])
  const fileRef = useRef(null)
  useEffect(() => { document.title = `${SITE.name} — free online tools that run in your browser` }, [])

  const results = useMemo(() => (q.trim() ? searchTools(q, 30) : null), [q])
  const favTools = favs.map((s) => BY_SLUG[s]).filter(Boolean)
  const recentTools = recent.map((s) => BY_SLUG[s]).filter(Boolean).slice(0, 4)
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, TOOLS.filter((t) => t.cat === c.id).length])), [])
  const bigThree = useMemo(() => [...CATEGORIES].sort((a, b) => counts[b.id] - counts[a.id]).slice(0, 3).map((c) => c.id), [counts])

  const onFiles = (list) => {
    const files = [...list]
    if (!files.length) return
    const kind = fileKind(files[0])
    const suggestions = TOOLS.filter((t) => t.handles && (t.handles.includes(kind) || t.handles.includes('any')))
    setDropped({ files, kind, suggestions })
  }
  const open = (tool) => { setPending(dropped.files); nav(`/tools/${tool.slug}`) }

  // paste a file or screenshot anywhere on the page
  useEffect(() => {
    const h = (e) => {
      const f = e.clipboardData?.files
      if (f && f.length && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) { e.preventDefault(); onFiles(f) }
    }
    window.addEventListener('paste', h)
    return () => window.removeEventListener('paste', h)
  }, [])

  const directory = TOOLS.filter((t) => catFilter === 'all' || t.cat === catFilter)

  return (
    <div className="mx-auto max-w-6xl">
      {/* HERO */}
      <section className="relative -mx-4 -mt-8 overflow-hidden px-4 pb-12 pt-10 lg:-mx-8 lg:px-8 lg:pt-14">
        <div className="dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" aria-hidden="true" />
        <div className="relative grid items-start gap-8 xl:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="hero-in inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-semibold">
              <span className="pulse-dot h-2 w-2 rounded-full bg-[#12b886]" />
              Private by design · works offline once loaded
            </span>
            <h1 className="hero-in mt-5 text-balance font-display text-[2.8rem] font-extrabold leading-[0.96] tracking-[-0.035em] sm:text-[4.4rem]" style={{ animationDelay: '.06s' }}>
              Small jobs,<br />done in{' '}
              <span className="underline decoration-accent decoration-[5px] underline-offset-[10px] [text-decoration-style:wavy]">this tab.</span>
            </h1>
            <p className="hero-in mt-6 max-w-lg text-lg text-muted" style={{ animationDelay: '.12s' }}>
              {TOOLS.length} tools for files, text and code. Your files are handled on your own device and never uploaded.
            </p>

            <div className="hero-in mt-7 max-w-xl" style={{ animationDelay: '.18s' }}>
              <div className="flex items-center gap-2 rounded-2xl border-2 border-ink bg-surface p-2 pl-4 shadow-[5px_5px_0_0_var(--ink)]">
                <Search className="text-muted" size={20} />
                <input
                  value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search tools"
                  placeholder={`Search ${TOOLS.length} tools…`}
                  className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
                />
                {q && <button aria-label="Clear search" onClick={() => setQ('')} className="cursor-pointer rounded-lg p-2 text-muted hover:bg-soft"><X size={16} /></button>}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-muted">Try:</span>
                {QUICK.map((w) => (
                  <button key={w} onClick={() => setQ(w)} className="cursor-pointer rounded-full border border-line bg-surface px-3 py-1 text-[13px] font-medium transition-colors hover:border-ink hover:bg-soft">{w}</button>
                ))}
              </div>
            </div>

            <dl className="hero-in mt-9 flex max-w-xl divide-x divide-line" style={{ animationDelay: '.24s' }}>
              {[[TOOLS.length, 'tools'], [CATEGORIES.length, 'categories'], ['0', 'uploads']].map(([n, l]) => (
                <div key={l} className="px-5 first:pl-0">
                  <dt className="font-display text-3xl font-extrabold tracking-tight">{n}</dt>
                  <dd className="text-[13px] text-muted">{l}</dd>
                </div>
              ))}
            </dl>
          </div>

          {/* DROP ZONE */}
          <div
            className="hero-in"
            style={{ animationDelay: '.2s' }}
            onDragOver={(e) => { e.preventDefault(); setOver(true) }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false) }}
            onDrop={(e) => { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files) }}
          >
            <div className={`relative rounded-[28px] border-2 border-dashed p-6 transition-colors sm:p-8 ${over ? 'border-accent bg-accent/10' : 'border-ink/40 bg-surface'}`}>
              {!dropped ? (
                <div className="flex flex-col items-start">
                  <div className="float-a grid h-16 w-16 place-items-center rounded-2xl border-2 border-ink bg-mark text-mark-ink shadow-[4px_4px_0_0_var(--ink)]">
                    <UploadCloud size={30} />
                  </div>
                  <h2 className="mt-6 font-display text-3xl font-extrabold leading-tight tracking-tight">Got a file?<br />Drop it here.</h2>
                  <p className="mt-2 text-[15px] text-muted">We'll look at the type and suggest the right tool. It never leaves this device.</p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button onClick={() => fileRef.current?.click()} className="btn btn-primary"><UploadCloud size={16} />Choose file</button>
                    <span className="inline-flex items-center gap-2 text-[13px] text-muted"><ClipboardPaste size={15} />or press <span className="kbd">Ctrl</span><span className="kbd">V</span></span>
                  </div>
                  <input ref={fileRef} type="file" hidden multiple onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
                </div>
              ) : (
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-xl font-bold">{dropped.files.length > 1 ? `${dropped.files.length} files` : dropped.files[0].name}</p>
                      <p className="text-sm text-muted">{dropped.files.length > 1 ? 'Choose what to do with them' : `${KIND_LABEL[dropped.kind]}, ${formatBytes(dropped.files[0].size)}. What next?`}</p>
                    </div>
                    <button aria-label="Dismiss" onClick={() => setDropped(null)} className="cursor-pointer rounded-lg p-1.5 text-muted hover:bg-soft"><X size={16} /></button>
                  </div>
                  <div className="mt-4 flex max-h-64 flex-wrap gap-2 overflow-y-auto">
                    {dropped.suggestions.length ? dropped.suggestions.map((t) => (
                      <button key={t.slug} onClick={() => open(t)} className="btn btn-ghost btn-sm"><Icon name={t.icon} size={15} />{t.name}</button>
                    )) : <p className="text-sm text-muted">No tool opens this type of file yet. Try the ZIP Creator or Hash Generator.</p>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {results ? (
        <section aria-live="polite">
          <h2 className="mb-3 font-display text-xl font-bold">{results.length} result{results.length === 1 ? '' : 's'} for “{q}”</h2>
          {results.length ? (
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">{results.map((t) => <ToolRow key={t.slug} tool={t} />)}</div>
          ) : <p className="text-muted">Nothing matches. Try a file type (“pdf”, “png”) or a job (“compress”, “format”).</p>}
        </section>
      ) : (
        <>
          {(favTools.length > 0 || recentTools.length > 0) && (
            <div className="mb-12 grid gap-10 lg:grid-cols-2">
              {recentTools.length > 0 && (
                <section>
                  <h2 className="mb-3 font-display text-xl font-bold">Pick up where you left off</h2>
                  <div className="grid gap-3 sm:grid-cols-2">{recentTools.slice(0, 2).map((t) => <ToolTile key={t.slug} tool={t} />)}</div>
                </section>
              )}
              {favTools.length > 0 && (
                <section>
                  <div className="mb-3 flex items-baseline justify-between"><h2 className="font-display text-xl font-bold">Your favorites</h2><Link to="/favorites" className="text-sm font-semibold text-accent hover:underline">See all</Link></div>
                  <div className="grid gap-3 sm:grid-cols-2">{favTools.slice(0, 2).map((t) => <ToolTile key={t.slug} tool={t} />)}</div>
                </section>
              )}
            </div>
          )}

          {/* CATEGORY BENTO */}
          <section className="mb-16">
            <div className="mb-5 flex items-end justify-between">
              <h2 className="font-display text-3xl font-extrabold tracking-tight">Pick a shelf</h2>
              <span className="text-sm text-muted">{CATEGORIES.length} categories</span>
            </div>
            <div className="grid grid-flow-dense grid-cols-2 gap-3 xl:grid-cols-4">
              {CATEGORIES.map((c, i) => {
                const big = bigThree.includes(c.id)
                const sample = TOOLS.filter((t) => t.cat === c.id).slice(0, big ? 3 : 2)
                return (
                  <Link
                    key={c.id} to={`/c/${c.id}`}
                    className={`group relative flex min-h-44 flex-col justify-between overflow-hidden rounded-3xl border border-line p-5 transition-transform duration-200 hover:-translate-y-1 ${big ? 'xl:col-span-2' : ''}`}
                    style={{ background: `color-mix(in oklab, ${c.color} 12%, var(--surface))` }}
                  >
                    <span className="pointer-events-none absolute -right-3 -top-6 select-none font-display text-[7.5rem] font-extrabold leading-none opacity-[0.12]" style={{ color: c.color }}>{String(counts[c.id]).padStart(2, '0')}</span>
                    <div className="flex items-start justify-between">
                      <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: c.color, color: '#fff' }}><Icon name={c.icon} size={22} /></span>
                      <ArrowUpRight size={20} className="text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                    </div>
                    <div className="relative mt-6">
                      <div className="font-display text-2xl font-extrabold leading-none tracking-tight">{c.name}</div>
                      <div className="mt-1 text-[13px] text-muted">{counts[c.id]} tools</div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {sample.map((t) => <span key={t.slug} className="truncate rounded-full bg-surface/80 px-2.5 py-0.5 text-[12px] font-medium">{t.name}</span>)}
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>

          {/* MOST USED */}
          <section className="mb-16">
            <h2 className="mb-5 font-display text-3xl font-extrabold tracking-tight">Most used</h2>
            <ol className="grid gap-x-8 sm:grid-cols-2">
              {POPULAR.map((s, i) => {
                const t = BY_SLUG[s]
                if (!t) return null
                return (
                  <li key={s}>
                    <Link to={`/tools/${t.slug}`} className="group flex items-center gap-4 border-b border-line py-3.5">
                      <span className="w-9 font-mono text-sm text-muted">{String(i + 1).padStart(2, '0')}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-lg font-bold leading-tight group-hover:underline">{t.name}</span>
                        <span className="block truncate text-[13px] text-muted">{t.desc}</span>
                      </span>
                      <ArrowUpRight size={18} className="shrink-0 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                    </Link>
                  </li>
                )
              })}
            </ol>
          </section>

          {/* DIRECTORY */}
          <section>
            <h2 className="mb-4 font-display text-3xl font-extrabold tracking-tight">Everything</h2>
            <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-wrap lg:px-0" role="tablist" aria-label="Filter by category">
              {[{ id: 'all', name: 'All', color: 'var(--ink)' }, ...CATEGORIES].map((c) => {
                const on = catFilter === c.id
                return (
                  <button
                    key={c.id} role="tab" aria-selected={on} onClick={() => setCatFilter(c.id)}
                    className={`shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${on ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink/50'}`}
                  >{c.name}<span className="ml-1.5 opacity-60">{c.id === 'all' ? TOOLS.length : counts[c.id]}</span></button>
                )
              })}
            </div>
            <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">{directory.map((t) => <ToolRow key={t.slug} tool={t} />)}</div>
          </section>
        </>
      )}
    </div>
  )
}
