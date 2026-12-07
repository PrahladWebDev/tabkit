import { useEffect, useMemo, useState } from 'react'
import { CopyBtn, Field, Input, Select, Seg, Textarea } from '../components/UI.jsx'

const enc = new TextEncoder(), dec = new TextDecoder()
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)))
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const b64u = (b) => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const fromB32 = (s) => { let bits = ''; for (const c of s.toUpperCase().replace(/[\s=-]/g, '')) { const i = B32.indexOf(c); if (i < 0) throw new Error('That is not a valid Base32 secret.'); bits += i.toString(2).padStart(5, '0') } const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Uint8Array.from(out) }
const hmac = async (algo, key, data) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: algo }, false, ['sign']), data)

function Hmac() {
  const [msg, setMsg] = useState('hello world'), [key, setKey] = useState('secret'), [algo, setAlgo] = useState('SHA-256'), [out, setOut] = useState({ hex: '', b64: '' })
  useEffect(() => { hmac(algo, enc.encode(key), enc.encode(msg)).then((s) => setOut({ hex: hex(s), b64: b64(s) })) }, [msg, key, algo])
  return <div className="space-y-4"><Field label="Message"><Textarea className="h-28 w-full" value={msg} onChange={(e) => setMsg(e.target.value)} /></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Secret key"><Input value={key} onChange={(e) => setKey(e.target.value)} className="font-mono" /></Field><Field label="Algorithm"><Select value={algo} onChange={(e) => setAlgo(e.target.value)}>{['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].map((a) => <option key={a}>{a}</option>)}</Select></Field></div>
    {[['Hex', out.hex], ['Base64', out.b64]].map(([l, v]) => <div key={l}><div className="mb-1 flex justify-between"><span className="label !mb-0">{l}</span><CopyBtn text={v} /></div><div className="break-all rounded-xl bg-soft p-3 font-mono text-sm">{v}</div></div>)}</div>
}
function Totp() {
  const [secret, setSecret] = useState('JBSWY3DPEHPK3PXP'), [digits, setDigits] = useState('6'), [period, setPeriod] = useState('30'), [code, setCode] = useState(''), [left, setLeft] = useState(0), [err, setErr] = useState('')
  useEffect(() => {
    let live = true
    const tick = async () => {
      const p = +period, now = Math.floor(Date.now() / 1000), ctr = Math.floor(now / p); setLeft(p - (now % p))
      try { const k = fromB32(secret), buf = new ArrayBuffer(8); new DataView(buf).setBigUint64(0, BigInt(ctr)); const h = new Uint8Array(await hmac('SHA-1', k, buf)), o = h[19] & 15, n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]; if (live) { setCode(String(n % 10 ** +digits).padStart(+digits, '0')); setErr('') } } catch (e) { if (live) { setErr(e.message); setCode('') } }
    }
    tick(); const t = setInterval(tick, 1000); return () => { live = false; clearInterval(t) }
  }, [secret, digits, period])
  return <div className="space-y-4"><Field label="Base32 secret (from the setup screen of the service)"><Input value={secret} onChange={(e) => setSecret(e.target.value)} className="font-mono" autoComplete="off" /></Field><div className="grid max-w-sm grid-cols-2 gap-3"><Field label="Digits"><Select value={digits} onChange={(e) => setDigits(e.target.value)}><option>6</option><option>8</option></Select></Field><Field label="Period"><Select value={period} onChange={(e) => setPeriod(e.target.value)}><option value="30">30 s</option><option value="60">60 s</option></Select></Field></div>
    {err ? <p className="text-sm text-[#c92a2a]" role="alert">{err}</p> : <div className="rounded-2xl bg-ink p-6 text-bg"><div className="font-mono text-5xl font-extrabold tracking-[0.2em]">{code.replace(/(\d{3})(\d+)/, '$1 $2')}</div><div className="mt-3 h-1.5 overflow-hidden rounded bg-white/20"><div className="h-full bg-accent transition-all" style={{ width: `${(left / +period) * 100}%` }} /></div><div className="mt-1 text-[13px] opacity-70">Changes in {left}s</div></div>}
    <p className="text-[13px] text-muted">Standard RFC 6238 (SHA-1). Do not paste secrets for accounts you cannot afford to expose; this runs locally, but a screen can still be seen.</p></div>
}
function Crypt() {
  const [mode, setMode] = useState('enc'), [text, setText] = useState(''), [pw, setPw] = useState(''), [out, setOut] = useState(''), [err, setErr] = useState('')
  useEffect(() => {
    if (!text || !pw) { setOut(''); setErr(''); return }
    let live = true
    ;(async () => {
      try {
        const key = async (salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
        if (mode === 'enc') { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(salt), enc.encode(text)); const all = new Uint8Array(28 + c.byteLength); all.set(salt); all.set(iv, 16); all.set(new Uint8Array(c), 28); if (live) { setOut(b64(all)); setErr('') } }
        else { const all = unb64(text.trim()), p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(16, 28) }, await key(all.slice(0, 16)), all.slice(28)); if (live) { setOut(dec.decode(p)); setErr('') } }
      } catch { if (live) { setOut(''); setErr(mode === 'enc' ? 'Encryption failed.' : 'Could not decrypt. Wrong password, or the text was changed.') } }
    })()
    return () => { live = false }
  }, [text, pw, mode])
  return <div className="space-y-4"><Seg value={mode} onChange={(m) => { setMode(m); setText(''); setOut('') }} options={[['enc', 'Encrypt'], ['dec', 'Decrypt']]} /><Field label={mode === 'enc' ? 'Message' : 'Encrypted text (Base64)'}><Textarea className="h-32 w-full" value={text} onChange={(e) => setText(e.target.value)} /></Field><Field label="Password"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" /></Field>
    {err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}{out && <div><div className="mb-1 flex justify-between"><span className="label !mb-0">{mode === 'enc' ? 'Encrypted (Base64)' : 'Decrypted'}</span><CopyBtn text={out} /></div><Textarea readOnly className="h-32 w-full" value={out} /></div>}
    <p className="text-[13px] text-muted">AES-256-GCM with a key derived from your password (PBKDF2, 250,000 rounds, random salt). There is no recovery: lose the password and the text is gone. Strength depends on the password you choose.</p></div>
}
function Jwt() {
  const [h, setH] = useState('{"alg":"HS256","typ":"JWT"}'), [p, setP] = useState(`{"sub":"1234567890","name":"Ada","iat":${Math.floor(Date.now() / 1000)}}`), [secret, setSecret] = useState('your-256-bit-secret'), [tok, setTok] = useState(''), [err, setErr] = useState('')
  useEffect(() => { (async () => { try { const hd = JSON.parse(h), alg = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }[hd.alg]; if (!alg) throw new Error('Use alg HS256, HS384 or HS512.'); const part = (o) => b64u(enc.encode(JSON.stringify(JSON.parse(o)))), data = `${part(h)}.${part(p)}`; setTok(`${data}.${b64u(await hmac(alg, enc.encode(secret), enc.encode(data)))}`); setErr('') } catch (e) { setTok(''); setErr(e.message) } })() }, [h, p, secret])
  return <div className="space-y-4"><div className="grid gap-4 lg:grid-cols-2"><Field label="Header (JSON)"><Textarea className="h-24 w-full" value={h} onChange={(e) => setH(e.target.value)} /></Field><Field label="Payload (JSON)"><Textarea className="h-24 w-full" value={p} onChange={(e) => setP(e.target.value)} /></Field></div><Field label="Secret"><Input value={secret} onChange={(e) => setSecret(e.target.value)} className="font-mono" /></Field>{err && <p className="text-sm text-[#c92a2a]" role="alert">{err}</p>}{tok && <div><div className="mb-1 flex justify-between"><span className="label !mb-0">Signed token</span><CopyBtn text={tok} /></div><div className="break-all rounded-xl bg-soft p-3 font-mono text-[13px]">{tok}</div></div>}<p className="text-[13px] text-muted">For testing. Never put a production secret into any website.</p></div>
}
const COMMON = ['password', '123456', '12345678', 'qwerty', 'abc123', 'letmein', 'welcome', 'admin', 'iloveyou', 'monkey', 'dragon', 'football', 'passw0rd', 'password1', 'india123', 'qwerty123', '111111', '000000']
function Strength() {
  const [pw, setPw] = useState('')
  const r = useMemo(() => {
    if (!pw) return null
    let pool = 0; if (/[a-z]/.test(pw)) pool += 26; if (/[A-Z]/.test(pw)) pool += 26; if (/\d/.test(pw)) pool += 10; if (/[^A-Za-z0-9]/.test(pw)) pool += 32
    let bits = pw.length * Math.log2(pool || 1); const issues = []
    if (COMMON.includes(pw.toLowerCase())) { bits = Math.min(bits, 8); issues.push('This is one of the most common passwords.') }
    if (/(.)\1{2,}/.test(pw)) { bits -= 6; issues.push('Repeated characters.') }
    if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|qwer|asdf|zxcv)/i.test(pw)) { bits -= 10; issues.push('Contains a keyboard or number sequence.') }
    if (/^[A-Za-z]+\d{1,4}$/.test(pw)) { bits -= 6; issues.push('A word followed by digits is easy to guess.') }
    if (pw.length < 12) issues.push('Use 12 or more characters.')
    bits = Math.max(0, bits)
    const secs = 2 ** bits / 1e10 / 2, fmt = (s) => s < 1 ? 'instantly' : s < 60 ? `${Math.round(s)} seconds` : s < 3600 ? `${Math.round(s / 60)} minutes` : s < 86400 ? `${Math.round(s / 3600)} hours` : s < 3.15e7 ? `${Math.round(s / 86400)} days` : s < 3.15e9 ? `${Math.round(s / 3.15e7)} years` : s < 3.15e15 ? 'centuries' : 'longer than the age of the universe'
    return { bits, label: bits < 28 ? 'Very weak' : bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong', pct: Math.min(100, (bits / 100) * 100), time: fmt(secs), issues }
  }, [pw])
  return <div className="space-y-4"><Field label="Password to test"><Input type="text" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" spellCheck={false} className="font-mono text-lg" placeholder="Type a password…" /></Field>
    {r && <><div><div className="mb-1 flex justify-between text-sm"><b>{r.label}</b><span className="text-muted">~{Math.round(r.bits)} bits</span></div><div className="h-2.5 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full transition-all" style={{ width: `${r.pct}%`, background: r.bits < 40 ? '#e03131' : r.bits < 60 ? '#f08c00' : '#2f9e44' }} /></div></div>
      <p className="text-sm">Offline cracking at 10 billion guesses per second would take about <b>{r.time}</b> on average.</p>{r.issues.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{r.issues.map((i) => <li key={i}>{i}</li>)}</ul>}</>}
    <p className="text-[13px] text-muted">An estimate from length, character mix and common patterns. It cannot know if a password has already leaked, so use a unique one per site and a password manager. Nothing you type leaves this page.</p></div>
}
export default function SecTool({ mode }) { return { hmac: <Hmac />, totp: <Totp />, crypt: <Crypt />, jwt: <Jwt />, strength: <Strength /> }[mode] }
