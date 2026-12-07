import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Search, Moon, Sun, Menu, X, Star, House, WifiOff } from 'lucide-react'
import { SITE } from '../config.js'
import { CATEGORIES } from '../data/categories.js'
import { TOOLS } from '../data/tools.js'
import { Icon } from '../lib/icons.jsx'
import { useTheme } from '../lib/theme.js'
import { useFavs } from '../lib/store.js'
import Palette from './Palette.jsx'
import Toaster from './Toaster.jsx'
import { tint } from './ToolCard.jsx'

export function Logo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--accent)" />
      <rect x="14" y="14" width="16" height="16" rx="4" fill="var(--accent-ink)" />
      <rect x="34" y="14" width="16" height="16" rx="4" fill="var(--mark)" />
      <rect x="14" y="34" width="16" height="16" rx="4" fill="var(--accent-ink)" opacity=".55" />
      <rect x="34" y="34" width="16" height="16" rx="4" fill="var(--accent-ink)" opacity=".55" />
    </svg>
  )
}

const link = ({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-semibold transition-colors ${isActive ? 'bg-ink text-bg' : 'text-ink hover:bg-soft'}`

function SideNav({ onSearch }) {
  const [favs] = useFavs()
  return (
    <nav className="flex h-full flex-col gap-1 p-4" aria-label="Main">
      <Link to="/" className="mb-3 flex items-center gap-2.5 px-1">
        <Logo />
        <span className="font-display text-[22px] font-extrabold tracking-tight">{SITE.name}</span>
      </Link>
      <button onClick={onSearch} className="mb-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-left text-sm text-muted transition-colors hover:border-ink/40">
        <Search size={16} /><span className="flex-1">Search tools</span><span className="kbd">Ctrl K</span>
      </button>
      <NavLink to="/" end className={link}><House size={17} />All tools<span className="ml-auto text-xs opacity-60">{TOOLS.length}</span></NavLink>
      <NavLink to="/favorites" className={link}><Star size={17} />Favorites{favs.length > 0 && <span className="ml-auto text-xs opacity-60">{favs.length}</span>}</NavLink>
      <div className="mb-1 mt-4 px-3 text-[13px] font-semibold text-muted">Categories</div>
      {CATEGORIES.map((c) => (
        <NavLink key={c.id} to={`/c/${c.id}`} className={link}>
          <span className="grid h-6 w-6 place-items-center rounded-md" style={tint(c.color)}><Icon name={c.icon} size={14} /></span>
          {c.name}
          <span className="ml-auto text-xs opacity-60">{TOOLS.filter((t) => t.cat === c.id).length}</span>
        </NavLink>
      ))}
      <div className="mt-auto flex items-start gap-2.5 rounded-xl bg-soft p-3 text-[12.5px] leading-snug text-muted">
        <WifiOff size={16} className="mt-0.5 shrink-0 text-ink" />
        <span>Files are processed on your device. Nothing is uploaded.</span>
      </div>
    </nav>
  )
}

export default function Layout({ children }) {
  const [palette, setPalette] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const { theme, toggle } = useTheme()
  const { pathname } = useLocation()
  useEffect(() => setDrawer(false), [pathname])
  useEffect(() => {
    const h = (e) => {
      const tag = document.activeElement?.tagName
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p) }
      else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(tag) && !document.activeElement?.isContentEditable) { e.preventDefault(); setPalette(true) }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-r border-line lg:block"><SideNav onSearch={() => setPalette(true)} /></aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-bg/85 px-4 backdrop-blur lg:px-8">
          <button className="cursor-pointer rounded-lg p-2 hover:bg-soft lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={20} /></button>
          <Link to="/" className="flex items-center gap-2 lg:hidden"><Logo size={26} /><span className="font-display text-lg font-extrabold">{SITE.name}</span></Link>
          <div className="flex-1" />
          <button onClick={() => setPalette(true)} className="hidden cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 py-1.5 text-sm text-muted hover:border-ink/40 sm:flex lg:hidden"><Search size={15} />Search</button>
          <button onClick={() => setPalette(true)} aria-label="Search" className="cursor-pointer rounded-lg p-2 hover:bg-soft sm:hidden"><Search size={19} /></button>
          <button onClick={toggle} aria-label="Toggle dark mode" className="cursor-pointer rounded-lg p-2 hover:bg-soft">{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
        </header>
        <main className="px-4 py-8 lg:px-8">{children}</main>
        <footer className="border-t border-line px-4 py-8 text-sm text-muted lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{SITE.name} runs entirely in your browser. © {new Date().getFullYear()} {SITE.author}</span>
            <span className="flex gap-4">
              {SITE.links.github && <a className="hover:text-ink" href={SITE.links.github}>GitHub</a>}
              {SITE.links.x && <a className="hover:text-ink" href={SITE.links.x}>X</a>}
              {SITE.links.coffee && <a className="hover:text-ink" href={SITE.links.coffee}>Support this project</a>}
            </span>
          </div>
        </footer>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[290px] max-w-[85vw] overflow-y-auto bg-bg shadow-2xl">
            <button className="absolute right-3 top-3 z-10 cursor-pointer rounded-lg p-2 hover:bg-soft" aria-label="Close menu" onClick={() => setDrawer(false)}><X size={18} /></button>
            <SideNav onSearch={() => { setDrawer(false); setPalette(true) }} />
          </div>
        </div>
      )}
      <Palette open={palette} onClose={() => setPalette(false)} />
      <Toaster />
    </div>
  )
}
