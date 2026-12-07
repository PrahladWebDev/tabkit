// Minimal EXIF reader for JPEGs (IFD0, Exif and GPS blocks). Returns { tags, gps } or null.
const NAMES = { 0x010f: 'Camera make', 0x0110: 'Camera model', 0x0112: 'Orientation', 0x0131: 'Software', 0x0132: 'Modified', 0x9003: 'Taken', 0x829a: 'Exposure time', 0x829d: 'Aperture (f/)', 0x8827: 'ISO', 0x920a: 'Focal length (mm)', 0xa434: 'Lens', 0x9209: 'Flash', 0xa002: 'Width', 0xa003: 'Height', 0x013b: 'Artist', 0x8298: 'Copyright', 0x9204: 'Exposure bias', 0xa405: 'Focal length (35mm)' }
export function readExif(buf) {
  const v = new DataView(buf)
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null
  let off = 2
  while (off + 4 < v.byteLength) {
    const marker = v.getUint16(off), len = v.getUint16(off + 2)
    if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) return parseTiff(v, off + 10)
    if ((marker & 0xff00) !== 0xff00) break
    off += 2 + len
  }
  return null
}
function parseTiff(v, base) {
  const le = v.getUint16(base) === 0x4949
  const u16 = (o) => v.getUint16(base + o, le), u32 = (o) => v.getUint32(base + o, le)
  const SZ = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }
  const val = (type, count, o) => {
    const size = SZ[type] * count, at = size > 4 ? u32(o + 8) : o + 8
    if (type === 2) { let s = ''; for (let i = 0; i < count - 1; i++) s += String.fromCharCode(v.getUint8(base + at + i)); return s.trim() }
    const out = []
    for (let i = 0; i < count; i++) {
      const p = base + at + i * SZ[type]
      out.push(type === 3 ? v.getUint16(p, le) : type === 4 ? v.getUint32(p, le) : type === 9 ? v.getInt32(p, le) : type === 5 ? v.getUint32(p, le) / (v.getUint32(p + 4, le) || 1) : type === 10 ? v.getInt32(p, le) / (v.getInt32(p + 4, le) || 1) : v.getUint8(p))
    }
    return count === 1 ? out[0] : out
  }
  const ifd = (start) => { const r = {}; const n = u16(start); for (let i = 0; i < n; i++) { const e = start + 2 + i * 12; try { r[u16(e)] = val(u16(e + 2), u32(e + 4), e) } catch {} } return r }
  const t0 = ifd(u32(4)), tags = {}
  const take = (t) => Object.entries(t).forEach(([k, x]) => { if (NAMES[k] !== undefined && x !== '' && x !== undefined) tags[NAMES[k]] = x })
  take(t0)
  if (t0[0x8769]) take(ifd(t0[0x8769]))
  let gps = null
  if (t0[0x8825]) {
    const g = ifd(t0[0x8825]), dms = (a) => Array.isArray(a) ? a[0] + a[1] / 60 + a[2] / 3600 : null
    if (g[2] && g[4]) { const lat = dms(g[2]) * (g[1] === 'S' ? -1 : 1), lon = dms(g[4]) * (g[3] === 'W' ? -1 : 1); gps = { lat, lon } }
  }
  if (tags['Exposure time'] && tags['Exposure time'] < 1) tags['Exposure time'] = `1/${Math.round(1 / tags['Exposure time'])} s`
  return { tags, gps }
}
