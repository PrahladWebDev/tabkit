import { useMemo, useState } from 'react'
import { CopyBtn, Textarea } from '../components/UI.jsx'

const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsImlhdCI6MTUxNjIzOTAyMiwiZXhwIjo5OTk5OTk5OTk5fQ.signature'
const b64 = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); s += '='.repeat((4 - (s.length % 4)) % 4); return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))) }

export default function JwtDecoder() {
  const [token, setToken] = useState(SAMPLE)
  const r = useMemo(() => {
    const t = token.trim().replace(/^Bearer\s+/i, '')
    if (!t) return null
    const p = t.split('.')
    if (p.length < 2) return { err: 'A JWT has three parts separated by dots.' }
    try { return { header: JSON.parse(b64(p[0])), payload: JSON.parse(b64(p[1])), sig: p[2] || '' } } catch { return { err: 'Could not decode this token. Check that it was copied completely.' } }
  }, [token])
  const when = (n) => (typeof n === 'number' ? new Date(n * 1000).toLocaleString() : null)
  const exp = r?.payload?.exp
  return (
    <div className="space-y-4">
      <Textarea className="h-28 w-full break-all" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste a JWT…" aria-label="JWT" />
      {r?.err && <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{r.err}</p>}
      {r && !r.err && (
        <>
          {typeof exp === 'number' && (
            <p className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${exp * 1000 < Date.now() ? 'bg-[#e03131]/12 text-[#c92a2a] dark:text-[#ff8787]' : 'bg-[#2f9e44]/12 text-[#1b7a30] dark:text-[#8ce99a]'}`}>
              {exp * 1000 < Date.now() ? 'Expired' : 'Not expired'}: {when(exp)}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {[['Header', r.header], ['Payload', r.payload]].map(([l, v]) => (
              <div key={l}>
                <div className="mb-1.5 flex items-center justify-between"><span className="label !mb-0">{l}</span><CopyBtn text={JSON.stringify(v, null, 2)} /></div>
                <pre className="overflow-auto rounded-xl border border-line bg-surface p-3.5 font-mono text-[13px] leading-relaxed">{JSON.stringify(v, null, 2)}</pre>
              </div>
            ))}
          </div>
          <ul className="space-y-1 text-sm text-muted">
            {['iat', 'nbf', 'exp'].filter((k) => typeof r.payload[k] === 'number').map((k) => <li key={k}><span className="font-mono text-ink">{k}</span> = {when(r.payload[k])}</li>)}
          </ul>
          <p className="text-[13px] text-muted">This tool decodes a token but cannot verify its signature. Never trust a token’s claims without verifying it on your server.</p>
        </>
      )}
    </div>
  )
}
