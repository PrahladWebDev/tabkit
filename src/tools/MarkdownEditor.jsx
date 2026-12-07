import { useMemo, useState } from 'react'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { Download } from 'lucide-react'
import { Btn, CopyBtn, Textarea } from '../components/UI.jsx'
import { downloadBlob } from '../lib/utils.js'

const START = `# Hello, Markdown

Write on the left, read on the right.

- **Bold**, *italic* and \`code\`
- Lists, [links](https://example.com) and tables

| Tool | Runs locally |
|------|--------------|
| Tabkit | Yes |

> A quote worth keeping.
`

export default function MarkdownEditor() {
  const [md, setMd] = useState(START)
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(md, { gfm: true, breaks: true })), [md])
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        <CopyBtn text={md} label="Copy Markdown" />
        <CopyBtn text={html} label="Copy HTML" />
        <Btn size="sm" onClick={() => downloadBlob(new Blob([md], { type: 'text/markdown' }), 'document.md')}><Download size={14} />Save .md</Btn>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Textarea className="h-[28rem] w-full" value={md} onChange={(e) => setMd(e.target.value)} aria-label="Markdown source" />
        <div className="prose-lite h-[28rem] overflow-auto rounded-xl border border-line bg-surface p-5" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  )
}
