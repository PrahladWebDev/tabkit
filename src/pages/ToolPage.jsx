import { lazy, Suspense, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { BY_SLUG, TOOLS } from '../data/tools.js'
import { CAT } from '../data/categories.js'
import { SITE } from '../config.js'
import { Icon } from '../lib/icons.jsx'
import { useLocal } from '../lib/store.js'
import { FavBtn, ToolTile, tint } from '../components/ToolCard.jsx'
import NotFound from './NotFound.jsx'

const loaders = import.meta.glob('../tools/*.jsx')
const cache = {}
const getLazy = (f) => cache[f] || (cache[f] = lazy(loaders[`../tools/${f}.jsx`]))
const TransformTool = lazy(() => import('../components/TransformTool.jsx'))

export default function ToolPage() {
  const { slug } = useParams()
  const tool = BY_SLUG[slug]
  const [, setRecent] = useLocal('tk-recent', [])

  useEffect(() => {
    if (!tool) return
    document.title = `${tool.name} — free, private, in your browser | ${SITE.name}`
    document.querySelector('meta[name=description]')?.setAttribute('content', `${tool.desc} Runs on your device — nothing is uploaded.`)
    setRecent((r) => [slug, ...r.filter((x) => x !== slug)].slice(0, 12))
    return () => { document.title = `${SITE.name} — free online tools that run in your browser` }
  }, [slug])

  if (!tool) return <NotFound />
  const c = CAT[tool.cat]
  const Tool = tool.component ? getLazy(tool.component) : null
  const related = TOOLS.filter((t) => t.cat === tool.cat && t.slug !== slug).slice(0, 4)

  return (
    <div className="mx-auto max-w-none">
      <nav className="mb-5 text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">All tools</Link><span className="mx-2">/</span>
        <Link to={`/c/${c.id}`} className="hover:text-ink">{c.name}</Link>
      </nav>
      <header className="mb-7 flex items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl" style={tint(c.color)}><Icon name={tool.icon} size={28} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{tool.name}</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-muted">{tool.desc}</p>
        </div>
        <FavBtn slug={slug} className="mt-1" />
      </header>

      <section className="card p-4 sm:p-6">
        <Suspense fallback={<div className="py-10 text-center text-sm text-muted">Loading tool…</div>}>
          {tool.transform ? <TransformTool key={slug} id={slug} /> : <Tool key={slug} {...(tool.props || {})} />}
        </Suspense>
      </section>

      <p className="mt-4 flex items-center gap-2 text-[13px] text-muted"><ShieldCheck size={15} />Runs on your device. Your input is never sent to a server.</p>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 font-display text-xl font-bold">More in {c.name}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{related.map((t) => <ToolTile key={t.slug} tool={t} />)}</div>
        </section>
      )}
    </div>
  )
}
