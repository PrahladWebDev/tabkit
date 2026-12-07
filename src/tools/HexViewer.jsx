import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Btn, CopyBtn, Dropzone } from '../components/UI.jsx'
import { formatBytes } from '../lib/utils.js'

const PAGE = 4096
export default function HexViewer() {
  const [file, setFile] = useState(null)
  const [off, setOff] = useState(0)
  const [dump, setDump] = useState('')

  useEffect(() => {
    if (!file) return
    let live = true
    file.slice(off, off + PAGE).arrayBuffer().then((buf) => {
      if (!live) return
      const b = new Uint8Array(buf), lines = []
      for (let i = 0; i < b.length; i += 16) {
        const row = [...b.slice(i, i + 16)]
        const h = row.map((x) => x.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ')
        const a = row.map((x) => (x >= 32 && x < 127 ? String.fromCharCode(x) : '.')).join('')
        lines.push(`${(off + i).toString(16).padStart(8, '0')}  ${h}  ${a}`)
      }
      setDump(lines.join('\n'))
    })
    return () => { live = false }
  }, [file, off])

  if (!file) return <Dropzone onFiles={([f]) => { setFile(f); setOff(0) }} title="Drop any file to inspect its bytes" />
  const last = Math.max(0, Math.floor((file.size - 1) / PAGE) * PAGE)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-soft px-4 py-3 text-sm">
        <span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)}</span></span>
        <span className="flex items-center gap-2">
          <Btn size="sm" disabled={off === 0} onClick={() => setOff(Math.max(0, off - PAGE))}><ChevronLeft size={14} />Prev</Btn>
          <span className="font-mono text-xs text-muted">{off.toString(16).padStart(8, '0')} / {file.size.toString(16)}</span>
          <Btn size="sm" disabled={off >= last} onClick={() => setOff(Math.min(last, off + PAGE))}>Next<ChevronRight size={14} /></Btn>
        </span>
      </div>
      <pre className="max-h-[32rem] overflow-auto rounded-xl border border-line bg-surface p-4 font-mono text-[12px] leading-5">{dump}</pre>
      <div className="flex gap-2"><CopyBtn text={dump} label="Copy this page" /><Btn size="sm" onClick={() => setFile(null)}>Choose another</Btn></div>
    </div>
  )
}
