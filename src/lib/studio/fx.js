// Colour engine shared by Photo Studio and Video Studio. One WebGL shader does every adjustment, so it is
// quick enough for live video. Every value runs from -100 to 100 (or 0 to 100), and 0 means "no change".
export const ADJUST = [
  ['Light', [['exposure', 'Exposure'], ['brightness', 'Brightness'], ['contrast', 'Contrast'], ['highlights', 'Highlights'], ['shadows', 'Shadows'], ['whites', 'Whites'], ['blacks', 'Blacks']]],
  ['Color', [['temp', 'Temperature'], ['tint', 'Tint'], ['saturation', 'Saturation'], ['vibrance', 'Vibrance'], ['hue', 'Hue']]],
  ['Detail', [['clarity', 'Clarity'], ['sharpen', 'Sharpen', 0], ['blur', 'Blur', 0], ['focus', 'Keep center sharp', 0]]],
  ['Effects', [['vignette', 'Vignette'], ['grain', 'Grain', 0], ['fade', 'Fade', 0], ['sepia', 'Sepia', 0]]],
]
export const ADJUST_KEYS = ADJUST.flatMap(([, l]) => l.map(([k]) => k))
const RANGE = Object.fromEntries(ADJUST.flatMap(([, l]) => l.map(([k, , min = -100]) => [k, min])))

export const FILTERS = [
  ['none', 'None', {}],
  ['vivid', 'Vivid', { contrast: 15, saturation: 22, vibrance: 30, clarity: 12 }],
  ['bright', 'Bright', { exposure: 18, shadows: 25, contrast: 5, vibrance: 15 }],
  ['warm', 'Golden', { temp: 38, exposure: 6, vibrance: 15, shadows: 10, highlights: -10 }],
  ['cool', 'Arctic', { temp: -38, contrast: 8, highlights: 10 }],
  ['film', 'Film', { fade: 40, contrast: 10, saturation: -15, grain: 25, temp: 10 }],
  ['matte', 'Matte', { fade: 60, contrast: -8, saturation: -10 }],
  ['cinema', 'Cinema', { temp: -12, tint: -8, contrast: 22, saturation: -12, shadows: -10, vignette: 30, clarity: 15 }],
  ['moody', 'Moody', { exposure: -14, contrast: 18, saturation: -28, shadows: -8, vignette: 35, temp: -8 }],
  ['sunset', 'Sunset', { temp: 45, tint: 22, saturation: 15, contrast: 8, vignette: 15 }],
  ['forest', 'Forest', { tint: -25, temp: -5, saturation: 5, contrast: 10, fade: 15 }],
  ['rose', 'Rose', { tint: 28, exposure: 8, fade: 20, saturation: -5 }],
  ['vintage', 'Vintage', { sepia: 45, fade: 35, contrast: 6, grain: 20, vignette: 25 }],
  ['sepia', 'Sepia', { sepia: 100, contrast: 5 }],
  ['mono', 'Mono', { saturation: -100, contrast: 10 }],
  ['noir', 'Noir', { saturation: -100, contrast: 45, blacks: -30, vignette: 35, grain: 15 }],
  ['silver', 'Silver', { saturation: -100, exposure: 10, fade: 35, highlights: -15 }],
  ['dream', 'Dream', { clarity: -55, exposure: 10, saturation: 10, temp: 8, fade: 10 }],
  ['punch', 'Punch', { clarity: 45, contrast: 20, vibrance: 35, sharpen: 25 }],
]
const FILTER = Object.fromEntries(FILTERS.map(([id, , v]) => [id, v]))
export const MIX = [['Red', '#e03131'], ['Yellow', '#e8b90c'], ['Green', '#2f9e44'], ['Aqua', '#15aabf'], ['Blue', '#2b4bff'], ['Magenta', '#c2255c']]

// look: { adj, filter, strength, mixer, curves, key } as saved on a layer or clip
export function resolve(look = {}) {
  const out = {}, f = FILTER[look.filter] || {}, k = (look.strength ?? 100) / 100
  for (const key of ADJUST_KEYS) out[key] = Math.max(RANGE[key], Math.min(100, (look.adj?.[key] || 0) + (f[key] || 0) * k))
  return out
}
const straight = (p) => !p || (p.length === 2 && p.every(([x, y]) => x === y))
export function isPlain(look) {
  if (!look) return true
  if (look.key?.on || look.mixer?.some((m) => m.some(Boolean)) || (look.curves && !Object.values(look.curves).every(straight))) return false
  const v = resolve(look)
  return ADJUST_KEYS.every((k) => k === 'focus' || !v[k])
}

// Smooth curve through the points that never overshoots (Fritsch-Carlson)
export function curveTable(points) {
  const p = points?.length > 1 ? points : [[0, 0], [1, 1]], n = p.length, out = new Uint8Array(256)
  const d = [], m = []
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / Math.max(1e-4, p[i + 1][0] - p[i][0]))
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2)
  for (let i = 0; i < n - 1; i++) {
    if (!d[i]) { m[i] = m[i + 1] = 0; continue }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i] }
  }
  for (let i = 0, j = 0; i < 256; i++) {
    const x = i / 255
    let y
    if (x <= p[0][0]) y = p[0][1]
    else if (x >= p[n - 1][0]) y = p[n - 1][1]
    else {
      while (x > p[j + 1][0]) j++
      const h = p[j + 1][0] - p[j][0], t = (x - p[j][0]) / h, t2 = t * t, t3 = t2 * t
      y = (2 * t3 - 3 * t2 + 1) * p[j][1] + (t3 - 2 * t2 + t) * h * m[j] + (3 * t2 - 2 * t3) * p[j + 1][1] + (t3 - t2) * h * m[j + 1]
    }
    out[i] = Math.round(Math.max(0, Math.min(1, y)) * 255)
  }
  return out
}

const VERT = 'attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }'
const COPY = 'precision highp float; varying vec2 v; uniform sampler2D tex; void main(){ gl_FragColor = texture2D(tex, v); }'
const BLUR = `precision highp float; varying vec2 v; uniform sampler2D tex; uniform vec2 dir;
void main(){ vec4 s = vec4(0.); float n = 0.;
  for (int i = -12; i <= 12; i++) { float f = float(i), w = exp(-f * f / 50.); s += texture2D(tex, v + dir * f) * w; n += w; }
  gl_FragColor = s / n; }`
const MAIN = `precision highp float; varying vec2 v;
uniform sampler2D tex, soft, wide, lut; uniform vec2 px, size; uniform float a[19]; uniform float seed, useLut, useMix, useSoft, useWide;
uniform vec3 mixer[6]; uniform vec4 key; uniform vec2 keyRange;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 at(vec2 p){ vec4 s = texture2D(tex, p); return s.a > .001 ? s.rgb / s.a : vec3(0.); }
vec3 toHsl(vec3 c){ float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), l = (mx + mn) * .5, d = mx - mn, h = 0., s = 0.;
  if (d > .0001) { s = l > .5 ? d / (2. - mx - mn) : d / (mx + mn);
    if (mx == c.r) h = (c.g - c.b) / d + (c.g < c.b ? 6. : 0.); else if (mx == c.g) h = (c.b - c.r) / d + 2.; else h = (c.r - c.g) / d + 4.; }
  return vec3(h / 6., s, l); }
float hue(float p, float q, float t){ t = fract(t); if (t < 1./6.) return p + (q - p) * 6. * t; if (t < .5) return q; if (t < 2./3.) return p + (q - p) * (2./3. - t) * 6.; return p; }
vec3 toRgb(vec3 c){ if (c.y <= 0.) return vec3(c.z); float q = c.z < .5 ? c.z * (1. + c.y) : c.z + c.y - c.z * c.y, p = 2. * c.z - q; return vec3(hue(p, q, c.x + 1./3.), hue(p, q, c.x), hue(p, q, c.x - 1./3.)); }
float rand(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec4 s = texture2D(tex, v);
  vec2 c0 = (v - .5) * size / max(size.x, size.y) * 2.; float far = length(c0);
  if (useSoft > .5) { vec4 b = texture2D(soft, v); s = mix(s, b, a[15] > 0. ? smoothstep(a[15] * .55, a[15] * .55 + .35, far) : 1.); }
  float al = s.a; vec3 c = al > .001 ? s.rgb / al : vec3(0.);
  if (key.a > .5) {
    vec2 kc = vec2(key.b - lum(key.rgb), key.r - lum(key.rgb)), cc = vec2(c.b - lum(c), c.r - lum(c));
    float k = smoothstep(keyRange.x, keyRange.x + keyRange.y, distance(kc, cc)); al *= k;
    if (key.g > key.r && key.g > key.b) c.g = min(c.g, max(c.r, c.b) + .04); else if (key.b > key.r && key.b > key.g) c.b = min(c.b, max(c.r, c.g) + .04);
  }
  if (a[13] > 0.) c += (c - (at(v + vec2(px.x, 0.)) + at(v - vec2(px.x, 0.)) + at(v + vec2(0., px.y)) + at(v - vec2(0., px.y))) * .25) * a[13] * 2.5;
  if (useWide > .5) { vec4 w = texture2D(wide, v); float lw = lum(w.a > .001 ? w.rgb / w.a : c), l = lum(c); c += (l - lw) * a[12] * (a[12] > 0. ? 1.1 : .8) * (1. - pow(abs(2. * l - 1.), 3.)); }
  c = max(c, 0.) * pow(2., a[0] * 1.6);
  c *= vec3(1. + a[7] * .22 + a[8] * .08, 1. - a[8] * .14, 1. - a[7] * .22 + a[8] * .08);
  c += a[1] * .28 * (1. - abs(2. * clamp(lum(c), 0., 1.) - 1.) * .4);
  float l = lum(c), sh = 1. - smoothstep(0., .6, l), hi = smoothstep(.4, 1., l);
  c += c * (1. - clamp(c, 0., 1.)) * a[4] * sh * 1.7;
  c += (a[3] > 0. ? (1. - clamp(c, 0., 1.)) : c * .32) * a[3] * hi;
  c = (c + a[6] * .16) / (1. - a[5] * .22 + a[6] * .16);
  c = (c - .5) * (a[2] > 0. ? 1. + a[2] * 1.1 : 1. + a[2] * .75) + .5;
  c = clamp(c, 0., 1.); l = lum(c);
  float sp = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = clamp(mix(vec3(l), c, (1. + a[9]) * (1. + a[10] * (1. - sp) * .9)), 0., 1.);
  if (a[11] != 0. || useMix > .5) { vec3 h = toHsl(c); h.x = fract(h.x + a[11] * .5);
    if (useMix > .5) { vec3 m = vec3(0.); float p = h.x * 6.;
      for (int i = 0; i < 6; i++) { float d = abs(p - float(i)); d = min(d, 6. - d); m += mixer[i] * max(0., 1. - d); }
      m *= smoothstep(0., .12, h.y); h.x = fract(h.x + m.x * .0833); h.y = clamp(h.y * (1. + m.y), 0., 1.); h.z = clamp(h.z + m.z * .3 * h.y, 0., 1.); }
    c = toRgb(h); }
  if (a[18] > 0.) c = mix(c, clamp(vec3(dot(c, vec3(.393, .769, .189)), dot(c, vec3(.349, .686, .168)), dot(c, vec3(.272, .534, .131))), 0., 1.), a[18]);
  if (useLut > .5) { vec3 k = clamp(c, 0., 1.) * (255. / 256.) + .5 / 256.; c = vec3(texture2D(lut, vec2(k.r, .5)).r, texture2D(lut, vec2(k.g, .5)).g, texture2D(lut, vec2(k.b, .5)).b); }
  if (a[17] > 0.) c = mix(c, c * .78 + .13, a[17]);
  if (a[14] != 0.) { float d = smoothstep(.35, 1.45, far); c = a[14] > 0. ? c * (1. - d * a[14] * .95) : c + (1. - c) * d * -a[14] * .9; }
  if (a[16] > 0.) c += (rand(floor(v * size / max(size.x, size.y) * 1100.) + seed) - .5) * a[16] * .28;
  gl_FragColor = vec4(clamp(c, 0., 1.) * al, al);
}`
const ORDER = ['exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'saturation', 'vibrance', 'hue', 'clarity', 'sharpen', 'vignette', 'focus', 'grain', 'fade', 'sepia']

export function createFx() {
  const canvas = document.createElement('canvas')
  const opts = { premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true }
  const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts)
  if (!gl) return { ok: false, max: 4096, render: (src) => src, close() {} }
  const build = (frag) => {
    const p = gl.createProgram()
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
    const u = {}
    return { p, u: (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(p, n))) }
  }
  let progs, src, lut, pool
  const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t }
  const setup = () => {
    progs = { copy: build(COPY), blur: build(BLUR), main: build(MAIN) }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    src = texture(); lut = texture(); pool = new Map()
  }
  setup()
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault())
  canvas.addEventListener('webglcontextrestored', setup)
  const target = (name, w, h) => {
    let t = pool.get(name)
    if (!t) { t = { tex: texture(), fb: gl.createFramebuffer() }; pool.set(name, t) }
    if (t.w !== w || t.h !== h) { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0); t.w = w; t.h = h }
    return t
  }
  const draw = (prog, tex, to, set) => {
    gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null)
    gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u('tex'), 0)
    set?.(prog); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  // Shrinks by halves, then blurs the small copy: any radius costs about the same.
  const blurred = (name, w, h, radius) => {
    const k = Math.min(1, 5 / Math.max(0.01, radius))
    let cw = w, ch = h, tex = src, i = 0
    const tw = Math.max(2, Math.round(w * k)), th = Math.max(2, Math.round(h * k))
    while (cw > tw || ch > th || !i) { cw = Math.max(tw, cw >> 1); ch = Math.max(th, ch >> 1); const t = target(`${name}${i++}`, cw, ch); draw(progs.copy, tex, t); tex = t.tex }
    const spread = Math.min(1, radius / 5)
    const a = target(`${name}a`, tw, th), b = target(`${name}b`, tw, th)
    draw(progs.blur, tex, a, (p) => gl.uniform2f(p.u('dir'), spread / tw, 0))
    draw(progs.blur, a.tex, b, (p) => gl.uniform2f(p.u('dir'), 0, spread / th))
    return b.tex
  }
  return {
    ok: true, max: gl.getParameter(gl.MAX_TEXTURE_SIZE), canvas,
    // Draws `source` at w × h with the look applied. The returned canvas is reused, so copy it out straight away.
    render(source, w, h, look, seed = 0) {
      if (gl.isContextLost()) return source
      w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h))
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      const v = resolve(look), long = Math.max(w, h), curves = look.curves && !Object.values(look.curves).every(straight)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      const soft = v.blur > 0 && blurred('s', w, h, (v.blur / 100) ** 1.5 * long * 0.05 + 0.4), wide = v.clarity !== 0 && blurred('w', w, h, long * 0.02)
      if (curves) {
        const all = curveTable(look.curves.rgb), ch = ['r', 'g', 'b'].map((c) => curveTable(look.curves[c])), px = new Uint8Array(1024)
        for (let i = 0; i < 256; i++) { for (let c = 0; c < 3; c++) px[i * 4 + c] = ch[c][all[i]]; px[i * 4 + 3] = 255 }
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.bindTexture(gl.TEXTURE_2D, lut)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
      }
      draw(progs.main, src, null, (p) => {
        ;[['soft', soft || src], ['wide', wide || src], ['lut', curves ? lut : src]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u(n), i + 1) })
        gl.uniform1fv(p.u('a[0]'), ORDER.map((k) => v[k] / 100))
        gl.uniform2f(p.u('px'), long / 1600 / w, long / 1600 / h); gl.uniform2f(p.u('size'), w, h); gl.uniform1f(p.u('seed'), seed % 97)
        gl.uniform1f(p.u('useSoft'), soft ? 1 : 0); gl.uniform1f(p.u('useWide'), wide ? 1 : 0); gl.uniform1f(p.u('useLut'), curves ? 1 : 0)
        const mix = look.mixer?.some((m) => m.some(Boolean)); gl.uniform1f(p.u('useMix'), mix ? 1 : 0)
        if (mix) gl.uniform3fv(p.u('mixer[0]'), look.mixer.flat().map((x) => x / 100))
        const k = look.key; gl.uniform4f(p.u('key'), ...(k?.on ? [...rgb(k.color), 1] : [0, 0, 0, 0])); gl.uniform2f(p.u('keyRange'), ((k?.tol ?? 40) / 100) * 0.6, 0.02 + ((k?.soft ?? 15) / 100) * 0.4)
      })
      return canvas
    },
    close() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
