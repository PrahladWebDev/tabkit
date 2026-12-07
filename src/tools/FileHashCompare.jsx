import { useEffect, useState } from 'react'
import { CheckCircle2, XCircle } from 'lucide-react'
import { Btn, CopyBtn, Dropzone, Field, Input, Seg } from '../components/UI.jsx'
import { formatBytes } from '../lib/utils.js'

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

export default function FileHashCompare() {
  const [files, setFiles] = useState([])
  const [algo, setAlgo] = useState('SHA-256')
  const [hashes, setHashes] = useState([])
  const [busy, setBusy] = useState(false)
  const [expected, setExpected] = useState('')

  useEffect(() => {
    let live = true
    if (!files.length) { setHashes([]); return }
    setBusy(true)
    Promise.all(files.map(async (f) => hex(await crypto.subtle.digest(algo, await f.arrayBuffer()))))
      .then((h) => { if (live) { setHashes(h); setBusy(false) } })
      .catch(() => { if (live) { setHashes([]); setBusy(false) } })
    return () => { live = false }
  }, [files, algo])

  const exp = expected.trim().toLowerCase().replace(/\s+/g, '')
  const allSame = hashes.length > 1 && hashes.every((h) => h === hashes[0])

  return (
    <div className="space-y-5">
      <Dropzone multiple onFiles={(f) => setFiles((p) => [...p, ...f])} title="Drop one or more files" hint="Add two files to see if they are identical" />
      <Seg value={algo} onChange={setAlgo} options={[['SHA-256', 'SHA-256'], ['SHA-1', 'SHA-1'], ['SHA-512', 'SHA-512']]} />
      {files.length > 0 && (
        <>
          <ul className="space-y-2">
            {files.map((f, i) => (
              <li key={i} className="rounded-xl border border-line bg-surface p-3">
                <div className="flex items-center justify-between gap-3 text-sm"><span className="truncate font-semibold">{f.name} <span className="font-normal text-muted">{formatBytes(f.size)}</span></span>
                  <button className="cursor-pointer text-xs font-semibold text-muted hover:text-ink" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}>Remove</button></div>
                <div className="mt-1.5 flex items-center gap-2"><code className="min-w-0 flex-1 break-all font-mono text-[12.5px]">{busy ? 'Calculating…' : hashes[i]}</code>{hashes[i] && <CopyBtn text={hashes[i]} />}</div>
                {exp && hashes[i] && <div className={`mt-1.5 flex items-center gap-1.5 text-[13px] font-semibold ${hashes[i] === exp ? 'text-[#2f9e44]' : 'text-[#c92a2a] dark:text-[#ff8787]'}`}>{hashes[i] === exp ? <><CheckCircle2 size={15} />Matches the expected hash</> : <><XCircle size={15} />Does not match the expected hash</>}</div>}
              </li>
            ))}
          </ul>
          {files.length > 1 && !busy && (
            <div className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${allSame ? 'bg-[color-mix(in_oklab,#2f9e44_14%,transparent)] text-[#2f9e44]' : 'bg-[color-mix(in_oklab,#e03131_12%,transparent)] text-[#c92a2a] dark:text-[#ff8787]'}`}>
              {allSame ? <><CheckCircle2 size={18} />All files are identical.</> : <><XCircle size={18} />The files are different.</>}
            </div>
          )}
          <Field label="Expected hash (optional). Paste the checksum from the download page"><Input className="font-mono" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="e3b0c44298fc1c14…" /></Field>
          <Btn size="sm" onClick={() => { setFiles([]); setExpected('') }}>Clear all</Btn>
        </>
      )}
    </div>
  )
}
