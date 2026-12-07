import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Search, ShieldCheck } from 'lucide-react'
import { CAT, CATEGORIES } from '../data/categories.js'
import { TOOLS, POPULAR } from '../data/tools.js'
import { SITE } from '../config.js'
import { Icon } from '../lib/icons.jsx'
import { FavBtn, tint } from '../components/ToolCard.jsx'
import { useLocal } from '../lib/store.js'
import NotFound from './NotFound.jsx'

const KIND = { image: 'Images', pdf: 'PDF', zip: 'ZIP', audio: 'Audio', video: 'Video', csv: 'CSV', json: 'JSON', text: 'Text', any: 'Any file' }

function Tile({ tool, color }) {
  return (
    <Link to={`/tools/${tool.slug}`} className="group relative flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-ink/40">
      <div className="flex items-start justify-between">
        <span className="grid h-11 w-11 place-items-center rounded-xl" style={tint(color)}><Icon name={tool.icon} size={22} /></span>
        <div className="-mr-1.5 -mt-1.5 flex items-center gap-1">
          {tool.handles && <span className="rounded-md border border-line bg-soft px-1.5 py-0.5 text-[11px] font-semibold">{KIND[tool.handles[0]] || tool.handles[0]}</span>}
          <FavBtn slug={tool.slug} />
        </div>
      </div>
      <div>
        <div className="font-display text-[17px] font-semibold leading-tight">{tool.name}</div>
        <div className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">{tool.desc}</div>
      </div>
    </Link>
  )
}

const SORTS = [['rec', 'Recommended'], ['pop', 'Popular'], ['recent', 'Recently used'], ['az', 'A–Z']]

export default function Category() {
  const { id } = useParams()
  const c = CAT[id]
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState('rec')
  const [kind, setKind] = useState('all')
  const [recent] = useLocal('tk-recent', [])
  useEffect(() => { if (c) document.title = `${c.name} tools | ${SITE.name}` }, [id])
  useEffect(() => { setFilter(''); setSort('rec'); setKind('all') }, [id])

  const tools = useMemo(() => TOOLS.filter((t) => t.cat === id), [id])
  // popularity order: curated POPULAR first, then the rest in data order
  const ranked = useMemo(() => {
    const pop = POPULAR.map((s) => tools.find((t) => t.slug === s)).filter(Boolean)
    return [...pop, ...tools.filter((t) => !pop.includes(t))]
  }, [tools])
  const featured = ranked.slice(0, 3)
  const popular = ranked.slice(3, 11)
  const kinds = useMemo(() => {
    const m = {}
    tools.forEach((t) => (t.handles || []).forEach((h) => { m[h] = (m[h] || 0) + 1 }))
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [tools])
  if (!c) return <NotFound />

  const idx = CATEGORIES.findIndex((x) => x.id === id)
  const base = sort === 'pop' ? ranked
    : sort === 'az' ? [...tools].sort((a, b) => a.name.localeCompare(b.name))
    : sort === 'recent' ? [...tools].sort((a, b) => { const ia = recent.indexOf(a.slug), ib = recent.indexOf(b.slug); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) })
    : tools
  const q = filter.trim().toLowerCase()
  const shown = base
    .filter((t) => kind === 'all' || (t.handles || []).includes(kind))
    .filter((t) => !q || `${t.name} ${t.desc} ${t.keywords || ''}`.toLowerCase().includes(q))
  const stack = tools.slice(0, 3)

  return (
    <div className="mx-auto max-w-6xl">
      {/* BANNER */}
      <header
        className="relative overflow-hidden rounded-[28px] border border-line px-6 py-9 sm:px-10 sm:py-12"
        style={{ background: `linear-gradient(120deg, color-mix(in oklab, ${c.color} 22%, var(--surface)), color-mix(in oklab, ${c.color} 6%, var(--surface)))` }}
      >
        <div className="dots pointer-events-none absolute inset-0 opacity-70 [mask-image:linear-gradient(to_right,black,transparent_75%)]" aria-hidden="true" />
        <div className="relative max-w-xl">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ background: c.color }}><Icon name={c.icon} size={18} /></span>
            <span className="font-mono text-[13px] text-muted">{String(idx + 1).padStart(2, '0')} / {CATEGORIES.length} · Category</span>
          </div>
          <h1 className="mt-5 font-display text-5xl font-extrabold leading-none tracking-[-0.04em] sm:text-7xl">{c.name}</h1>
          <p className="mt-4 text-lg text-muted">{c.blurb}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <span className="rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-semibold text-bg">{tools.length} tools</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-surface/70 px-3.5 py-1.5 text-[13px] font-semibold"><ShieldCheck size={14} />Nothing is uploaded</span>
          </div>
        </div>

        {/* floating tool stack */}
        <div className="pointer-events-none absolute right-8 top-1/2 hidden -translate-y-1/2 lg:block" aria-hidden="true">
          {stack.map((t, i) => (
            <div
              key={t.slug}
              className={`${i % 2 ? 'float-b' : 'float-a'} mb-3 flex w-56 items-center gap-3 rounded-2xl border-2 border-ink bg-surface p-3 shadow-[4px_4px_0_0_var(--ink)]`}
              style={{ transform: `translateX(${[0, -28, 14][i]}px) rotate(${[-3, 2, -1][i]}deg)` }}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ background: c.color }}><Icon name={t.icon} size={18} /></span>
              <span className="truncate text-[14px] font-bold">{t.name}</span>
            </div>
          ))}
        </div>
      </header>

      {/* SIBLING CATEGORIES */}
      <nav className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" aria-label="Categories">
        {CATEGORIES.map((x) => (
          <Link
            key={x.id} to={`/c/${x.id}`}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors ${x.id === id ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink/50'}`}
          >{x.name}</Link>
        ))}
      </nav>

      {/* FEATURED */}
      {featured.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 flex items-center gap-4 font-display text-2xl font-extrabold tracking-tight">Featured<span className="h-px flex-1 bg-line" /></h2>
          <div className="grid gap-4 md:grid-cols-3">
            {featured.map((t, i) => (
              <Link key={t.slug} to={`/tools/${t.slug}`} className="group overflow-hidden rounded-3xl border border-line bg-surface transition-transform duration-200 hover:-translate-y-1">
                <div className="dots relative grid h-36 place-items-center" style={{ background: `color-mix(in oklab, ${c.color} 14%, var(--surface))` }}>
                  <span className="absolute left-4 top-3 font-mono text-[12px] text-muted">0{i + 1}</span>
                  <span className="grid h-16 w-16 -rotate-6 place-items-center rounded-2xl border-2 border-ink text-white shadow-[4px_4px_0_0_var(--ink)] transition-transform group-hover:rotate-0" style={{ background: c.color }}><Icon name={t.icon} size={30} /></span>
                  {t.handles && (
                    <span className="absolute bottom-3 right-4 flex gap-1.5">
                      {t.handles.slice(0, 2).map((h) => <span key={h} className="rounded-md bg-surface/90 px-2 py-0.5 text-[11px] font-semibold">{KIND[h] || h}</span>)}
                    </span>
                  )}
                </div>
                <div className="p-5">
                  <h3 className="font-display text-xl font-bold leading-tight">{t.name}</h3>
                  <p className="mt-1 line-clamp-2 text-[14px] text-muted">{t.desc}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold">Open<ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* POPULAR */}
      {popular.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 flex items-center gap-4 font-display text-2xl font-extrabold tracking-tight">Popular<span className="h-px flex-1 bg-line" /></h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {popular.map((t) => (
              <Link key={t.slug} to={`/tools/${t.slug}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-ink/40">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={tint(c.color)}><Icon name={t.icon} size={19} /></span>
                <span className="min-w-0">
                  <span className="block truncate text-[14.5px] font-bold leading-tight">{t.name}</span>
                  <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-muted">{t.desc}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ALL TOOLS */}
      <section className="mt-12">
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <h2 className="flex flex-1 items-center gap-4 font-display text-2xl font-extrabold tracking-tight">All {c.name} tools<span className="h-px flex-1 bg-line" /></h2>
          {tools.length > 8 && (
            <label className="flex w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 sm:w-72">
              <Search size={15} className="text-muted" />
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Filter ${tools.length} tools`} aria-label="Filter tools" className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" />
            </label>
          )}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] font-semibold text-muted">Sort</span>
          {SORTS.map(([k, l]) => (
            <button key={k} onClick={() => setSort(k)} aria-pressed={sort === k} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${sort === k ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink/50'}`}>{l}</button>
          ))}
        </div>
        {kinds.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <button onClick={() => setKind('all')} aria-pressed={kind === 'all'} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${kind === 'all' ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink/50'}`}>All</button>
            {kinds.map(([k, n]) => (
              <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${kind === k ? 'border-ink bg-ink text-bg' : 'border-line bg-surface hover:border-ink/50'}`}>
                Works with {KIND[k] || k}<span className="ml-1.5 opacity-60">{n}</span>
              </button>
            ))}
          </div>
        )}

        {shown.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{shown.map((t) => <Tile key={t.slug} tool={t} color={c.color} />)}</div>
        ) : <p className="text-muted">No tool matches these filters.</p>}
      </section>
    </div>
  )
}
