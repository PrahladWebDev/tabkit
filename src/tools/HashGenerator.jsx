import { useEffect, useState } from 'react'
import { Btn, CopyBtn, Dropzone, Textarea } from '../components/UI.jsx'
import { formatBytes } from '../lib/utils.js'

const ALGOS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export default function HashGenerator() {
  const [text, setText] = useState('hello world')
  const [file, setFile] = useState(null)
  const [out, setOut] = useState({})
  useEffect(() => {
    let live = true
    ;(async () => {
      const data = file ? await file.arrayBuffer() : new TextEncoder().encode(text)
      const r = {}
      for (const a of ALGOS) r[a] = hex(await crypto.subtle.digest(a, data))
      if (live) setOut(r)
    })()
    return () => { live = false }
  }, [text, file])
  return (
    <div className="space-y-4">
      {file ? (
        <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">({formatBytes(file.size)})</span></span><Btn size="sm" onClick={() => setFile(null)}>Use text instead</Btn></div>
      ) : (
        <>
          <Textarea className="h-28 w-full" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type text to hash…" aria-label="Text to hash" />
          <Dropzone onFiles={(f) => setFile(f[0])} title="Or drop a file to get its checksum" hint="any file type" />
        </>
      )}
      <dl className="divide-y divide-line rounded-xl border border-line bg-surface">
        {ALGOS.map((a) => (
          <div key={a} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><dt className="w-20 text-sm font-semibold">{a}</dt><dd className="min-w-0 flex-1 break-all font-mono text-[13px]">{out[a]}</dd><CopyBtn text={out[a] || ''} label="" /></div>
        ))}
      </dl>
    </div>
  )
}
