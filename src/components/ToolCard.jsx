import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { Icon } from '../lib/icons.jsx'
import { CAT } from '../data/categories.js'
import { useFavs } from '../lib/store.js'

export const tint = (c) => ({ background: `color-mix(in oklab, ${c} 15%, transparent)`, color: c })

function FavBtn({ slug, className = '' }) {
  const [favs, toggle] = useFavs()
  const on = favs.includes(slug)
  return (
    <button
      type="button" aria-label={on ? 'Remove from favorites' : 'Add to favorites'} aria-pressed={on}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(slug) }}
      className={`cursor-pointer rounded-lg p-1.5 text-muted transition-colors hover:bg-soft hover:text-ink ${className}`}
    >
      <Star size={16} className={on ? 'fill-mark text-ink' : ''} />
    </button>
  )
}
export { FavBtn }

// Large tile: used for the popular / favorites / recent shelves
export function ToolTile({ tool }) {
  const c = CAT[tool.cat]
  return (
    <Link to={`/tools/${tool.slug}`} className="group relative flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-ink/40">
      <div className="flex items-start justify-between">
        <span className="grid h-11 w-11 place-items-center rounded-xl" style={tint(c.color)}><Icon name={tool.icon} size={22} /></span>
        <FavBtn slug={tool.slug} className="-mr-1.5 -mt-1.5" />
      </div>
      <div>
        <div className="font-display text-[17px] font-semibold leading-tight">{tool.name}</div>
        <div className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted">{tool.desc}</div>
      </div>
    </Link>
  )
}

// Dense row: used for the full directory
export function ToolRow({ tool }) {
  const c = CAT[tool.cat]
  return (
    <Link to={`/tools/${tool.slug}`} className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-surface">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={tint(c.color)}><Icon name={tool.icon} size={16} /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-semibold">{tool.name}</span>
        <span className="block truncate text-[12.5px] text-muted">{tool.desc}</span>
      </span>
      <FavBtn slug={tool.slug} className="opacity-0 focus:opacity-100 group-hover:opacity-100" />
    </Link>
  )
}
