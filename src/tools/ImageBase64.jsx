import { useState } from 'react'
import { Download } from 'lucide-react'
import { Btn, CopyBtn, Dropzone, Seg, Textarea } from '../components/UI.jsx'
import { downloadBlob, formatBytes } from '../lib/utils.js'

const toBlob = (s) => {
  const m = s.trim().match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/)
  const type = m?.[1] || 'image/png', raw = m ? m[3] : s.trim()
  const bin = atob(decodeURIComponent(raw).replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'))
  return new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type })
}
export default function ImageBase64({ any = false }) {
  const [mode, setMode] = useState('enc')
  const [file, setFile] = useState(null), [url, setUrl] = useState('')
  const [text, setText] = useState(''), [err, setErr] = useState('')
  const enc = async ([f]) => { const r = new FileReader(); r.onload = () => { setFile(f); setUrl(r.result) }; r.readAsDataURL(f) }
  let pv = null
  if (mode === 'dec' && text.trim()) { try { pv = URL.createObjectURL(toBlob(text)) } catch {} }
  const raw = url.split(',')[1] || ''
  const out = (kind) => (kind === 'raw' ? raw : kind === 'img' ? `<img src="${url}" alt="">` : kind === 'css' ? `background-image: url("${url}");` : url)
  return (
    <div className="space-y-5">
      <Seg value={mode} onChange={setMode} options={[['enc', `${any ? 'File' : 'Image'} → Base64`], ['dec', `Base64 → ${any ? 'file' : 'image'}`]]} />
      {mode === 'enc' ? (
        !file ? <Dropzone accept={any ? '*' : 'image/*'} onFiles={enc} title={any ? 'Drop any file here' : 'Drop an image here'} /> : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-soft px-4 py-3 text-sm"><span className="truncate font-semibold">{file.name} <span className="font-normal text-muted">{formatBytes(file.size)} → {formatBytes(url.length)} as text</span></span><Btn size="sm" onClick={() => { setFile(null); setUrl('') }}>Choose another</Btn></div>
            {[['url', 'Data URL'], ['raw', 'Raw Base64'], ...(any ? [] : [['img', 'HTML <img> tag'], ['css', 'CSS background']])].map(([k, l]) => (
              <div key={k}><div className="mb-1.5 flex items-center justify-between"><span className="label !mb-0">{l}</span><CopyBtn text={out(k)} /></div><Textarea readOnly className="h-24 w-full" value={out(k).length > 20000 ? out(k).slice(0, 20000) + '…  (shortened here, Copy gets the whole string)' : out(k)} /></div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-3">
          <Textarea className="h-40 w-full" value={text} onChange={(e) => { setText(e.target.value); setErr('') }} placeholder="Paste a Base64 string or a data: URL…" />
          {text.trim() && !pv && <p className="text-sm text-[#c92a2a]" role="alert">That is not valid Base64.</p>}
          {pv && (
            <div className="space-y-3">
              {!any && <img src={pv} alt="Decoded" className="max-h-72 rounded-xl border border-line" onError={() => setErr('The data decoded, but it is not a viewable image.')} />}
              {err && <p className="text-sm text-[#c92a2a]">{err}</p>}
              <Btn variant="primary" onClick={() => { const b = toBlob(text); downloadBlob(b, `decoded.${(b.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace(/\+.*/, '')}`) }}><Download size={15} />Download file</Btn>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
