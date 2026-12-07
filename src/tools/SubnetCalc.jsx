import { useMemo, useState } from 'react'
import { Field, Input } from '../components/UI.jsx'

const toInt = (ip) => { const p = ip.trim().split('.').map(Number); if (p.length !== 4 || p.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) throw new Error('Enter a valid IPv4 address like 192.168.1.10.'); return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0 }
const toIp = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.')
export default function SubnetCalc() {
  const [v, setV] = useState('192.168.1.10/24')
  const r = useMemo(() => {
    try {
      const [ip, bitsS] = v.trim().split('/'); let bits = bitsS === undefined ? 24 : +bitsS
      if (bitsS && bitsS.includes('.')) { const m = toInt(bitsS); bits = 32 - Math.log2((~m >>> 0) + 1); if (!Number.isInteger(bits)) throw new Error('That subnet mask is not contiguous.') }
      if (!Number.isInteger(bits) || bits < 0 || bits > 32) throw new Error('The prefix must be a number from 0 to 32.')
      const a = toInt(ip), mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0, net = (a & mask) >>> 0, bc = (net | ~mask) >>> 0, total = 2 ** (32 - bits)
      const first = bits >= 31 ? net : net + 1, last = bits >= 31 ? bc : bc - 1, hosts = bits === 32 ? 1 : bits === 31 ? 2 : total - 2, f = a >>> 24
      const cls = f < 128 ? 'A' : f < 192 ? 'B' : f < 224 ? 'C' : f < 240 ? 'D (multicast)' : 'E (reserved)'
      const priv = (a >>> 24 === 10) || (a >>> 20 === 0xac1) || (a >>> 16 === 0xc0a8) ? 'Private (RFC 1918)' : a >>> 24 === 127 ? 'Loopback' : (a >>> 16) === 0xa9fe ? 'Link-local' : 'Public'
      return { rows: [['Network address', toIp(net) + '/' + bits], ['Subnet mask', toIp(mask)], ['Wildcard mask', toIp(~mask >>> 0)], ['Broadcast', toIp(bc)], ['First usable host', toIp(first)], ['Last usable host', toIp(last)], ['Usable hosts', hosts.toLocaleString('en-US')], ['Total addresses', total.toLocaleString('en-US')], ['Class', cls], ['Scope', priv], ['Mask (binary)', toIp(mask).split('.').map((x) => (+x).toString(2).padStart(8, '0')).join('.')]] }
    } catch (e) { return { err: e.message } }
  }, [v])
  return (
    <div className="space-y-5"><Field label="IPv4 address with prefix (CIDR) or mask"><Input value={v} onChange={(e) => setV(e.target.value)} className="font-mono text-lg" placeholder="10.0.0.0/16" /></Field>
      {r.err ? <p className="text-sm text-[#c92a2a] dark:text-[#ff8787]" role="alert">{r.err}</p> : <dl className="divide-y divide-line rounded-xl border border-line bg-surface">{r.rows.map(([k, x]) => <div key={k} className="flex flex-wrap justify-between gap-x-4 px-4 py-2.5"><dt className="text-sm text-muted">{k}</dt><dd className="break-all font-mono text-sm font-semibold">{x}</dd></div>)}</dl>}</div>
  )
}
