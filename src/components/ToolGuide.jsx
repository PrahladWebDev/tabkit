import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { BY_SLUG, TOOLS } from '../data/tools.js'
import { SITE } from '../config.js'

const POPULAR = ['pdf-merge', 'pdf-editor', 'pdf-compress', 'json-formatter', 'qr-generator', 'password-generator', 'word-counter', 'latex-editor']

function Chips({ title, tools, more }) {
  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-muted">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {tools.map((t) => <Link key={t.slug} to={`/tools/${t.slug}`} className="rounded-full border border-line px-3.5 py-1.5 text-sm hover:border-accent hover:text-accent">{t.name}</Link>)}
        {more}
      </div>
    </div>
  )
}

export default function ToolGuide({ tool, category }) {
  const files = tool.handles?.length || ['pdf', 'images', 'files', 'media'].includes(tool.cat)
  const steps = [
    ['Start', files ? 'Drop your file onto the box above, or click to choose it.' : 'Type, paste or pick your values in the panel above.'],
    ['Shape it', `Use the controls to get what you need from ${tool.name}.`],
    ['Take it with you', 'Copy or download the result, where the tool offers it.'],
  ]
  const faq = [
    [`Is ${tool.name} free?`, 'Yes. You can use it without creating an account.'],
    ['Where does my data go?', 'It is processed in your browser on your own device and is not sent to a server.'],
    ['Which devices work?', 'Use a recent version of Chrome, Edge, Firefox or Safari. Some features can differ between browsers.'],
    ['Is there a size limit?', 'Large inputs depend on your device’s memory, so they may be slow or fail on older phones.'],
  ]
  const related = TOOLS.filter((t) => t.cat === tool.cat && t.slug !== tool.slug).slice(0, 10)
  const popular = POPULAR.filter((s) => s !== tool.slug).map((s) => BY_SLUG[s]).filter(Boolean)
  const contact = SITE.links.github || 'https://prahladsingh.in'
  const words = (tool.keywords || '').split(' ').filter(Boolean)

  return (
    <div className="mt-14 space-y-14">
      <section className="grid gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <h2 className="font-display text-2xl font-bold">How to use {tool.name}</h2>
          <p className="mt-2 text-muted">{tool.desc}</p>
          <ol className="mt-6 space-y-5 border-l-2 border-accent pl-5">
            {steps.map(([h, p]) => <li key={h}><h3 className="font-semibold">{h}</h3><p className="text-sm text-muted">{p}</p></li>)}
          </ol>
          {words.length > 0 && <p className="mt-6 text-sm text-muted">Related searches: {words.join(', ')}</p>}
        </div>
        <div>
          <h2 className="mb-3 font-display text-2xl font-bold">Questions</h2>
          {faq.map(([q, a]) => (
            <details key={q} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold">{q}<Plus size={18} className="shrink-0 text-accent group-open:rotate-45" /></summary>
              <p className="pb-4 text-sm text-muted">{a}</p>
            </details>
          ))}
          <p className="mt-6 rounded-2xl bg-soft p-4 text-sm">Found a bug or want a feature in {tool.name}? <a href={contact} target="_blank" rel="noreferrer" className="font-semibold text-accent underline">Tell {SITE.author}</a>.</p>
        </div>
      </section>
      <section className="space-y-6">
        <Chips title={`More ${category.name} tools`} tools={related} more={<Link to={`/c/${category.id}`} className="px-2 py-1.5 text-sm font-semibold text-accent">See all</Link>} />
        <Chips title="Popular on Tabkit" tools={popular} />
      </section>
    </div>
  )
}
