import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { BY_SLUG } from '../data/tools.js'
import { useFavs } from '../lib/store.js'
import { ToolTile } from '../components/ToolCard.jsx'

export default function Favorites() {
  const [favs] = useFavs()
  const tools = favs.map((s) => BY_SLUG[s]).filter(Boolean)
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="mb-8 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Favorites</h1>
      {tools.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{tools.map((t) => <ToolTile key={t.slug} tool={t} />)}</div>
      ) : (
        <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
          <Star size={28} className="text-muted" />
          <p className="font-display text-xl font-bold">Nothing pinned yet</p>
          <p className="max-w-sm text-sm text-muted">Tap the star on any tool and it shows up here, saved in this browser only.</p>
          <Link to="/" className="btn btn-primary mt-2">Browse tools</Link>
        </div>
      )}
    </div>
  )
}
