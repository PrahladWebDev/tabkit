// Batch 4: extra calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })

const COLORS = [['black', 'Black', 0, 1], ['brown', 'Brown', 1, 10], ['red', 'Red', 2, 100], ['orange', 'Orange', 3, 1e3], ['yellow', 'Yellow', 4, 1e4], ['green', 'Green', 5, 1e5], ['blue', 'Blue', 6, 1e6], ['violet', 'Violet', 7, 1e7], ['grey', 'Grey', 8, 1e8], ['white', 'White', 9, 1e9]]
const TOL = { brown: 1, red: 2, green: 0.5, blue: 0.25, violet: 0.1, grey: 0.05, gold: 5, silver: 10 }
const ohm = (x) => { const f = (n) => String(Number(n.toPrecision(10))); return x >= 1e9 ? `${f(x / 1e9)} GΩ` : x >= 1e6 ? `${f(x / 1e6)} MΩ` : x >= 1e3 ? `${f(x / 1e3)} kΩ` : `${f(x)} Ω` }

export const batch4Calcs = {
  'successive-discount-calculator': {
    fields: [T('d', 'Discounts in %, separated by commas', '20, 10', { hint: 'For example 20, 10, 5' }), N('p', 'Original price (optional)', 1000)],
    compute: (v, F) => {
      const ds = v.d.split(',').map((x) => x.trim()).filter(Boolean).map(Number)
      if (!ds.length || ds.some((x) => !Number.isFinite(x) || x < 0 || x > 100)) throw new Error('Enter discounts from 0 to 100, separated by commas, like 20, 10.')
      const keep = ds.reduce((a, d) => a * (1 - d / 100), 1), eff = (1 - keep) * 100, rows = [['Total discount', `${F(eff, 2)}%`, `Not ${F(ds.reduce((a, b) => a + b, 0), 2)}%, because each discount applies to a smaller price`]]
      if (v.p !== '' && +v.p > 0) rows.push(['Final price', F(+v.p * keep, 2)], ['You save', F(+v.p * (1 - keep), 2)])
      if (ds.length > 1 && v.p !== '' && +v.p > 0) { let cur = +v.p; ds.forEach((d, i) => { cur *= 1 - d / 100; rows.push([`After discount ${i + 1} (${F(d, 2)}%)`, F(cur, 2)]) }) }
      return rows
    },
  },

  'wpm-calculator': {
    fields: [N('w', 'Words typed', 250), N('m', 'Minutes', 5), N('s', 'Seconds', 0), N('e', 'Mistakes', 5)],
    compute: (v, F) => {
      need(v, 'w', 'm', 's', 'e')
      const t = +v.m + +v.s / 60
      if (!(+v.w > 0)) throw new Error('Enter the number of words typed.')
      if (!(t > 0)) throw new Error('Enter the time taken.')
      if (+v.e < 0 || +v.e > +v.w) throw new Error('Mistakes cannot be more than the words typed.')
      const gross = +v.w / t, net = (+v.w - +v.e) / t
      return [['Net speed', `${F(net, 1)} WPM`, 'Mistakes subtracted'], ['Gross speed', `${F(gross, 1)} WPM`], ['Accuracy', `${F(((+v.w - +v.e) / +v.w) * 100, 1)}%`], ['Characters per minute', F(net * 5, 0), 'Counting 5 characters per word']]
    },
  },

  'resistor-color-code-calculator': {
    fields: [
      S('a', 'First band (digit)', COLORS.map(([k, n]) => [k, n]), 'brown'), S('b', 'Second band (digit)', COLORS.map(([k, n]) => [k, n]), 'black'),
      S('m', 'Third band (multiplier)', [...COLORS.map(([k, n]) => [k, n]), ['gold', 'Gold (×0.1)'], ['silver', 'Silver (×0.01)']], 'red'),
      S('t', 'Fourth band (tolerance)', [['gold', 'Gold ±5%'], ['silver', 'Silver ±10%'], ['brown', 'Brown ±1%'], ['red', 'Red ±2%'], ['green', 'Green ±0.5%'], ['blue', 'Blue ±0.25%'], ['violet', 'Violet ±0.1%'], ['grey', 'Grey ±0.05%']], 'gold'),
    ],
    compute: (v) => {
      const d = (k) => COLORS.find((c) => c[0] === k)[2], mult = v.m === 'gold' ? 0.1 : v.m === 'silver' ? 0.01 : COLORS.find((c) => c[0] === v.m)[3]
      const val = (d(v.a) * 10 + d(v.b)) * mult, tol = TOL[v.t]
      return [['Resistance', ohm(val), `±${tol}%`], ['Range', `${ohm(val * (1 - tol / 100))} to ${ohm(val * (1 + tol / 100))}`], ['Digits', `${d(v.a)}${d(v.b)}`, `× ${mult}`], ['Note', 'This is for 4-band resistors. A 5-band resistor has a third digit band before the multiplier.']]
    },
  },
}
