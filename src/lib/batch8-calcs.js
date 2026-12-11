// Batch 8: money, construction, energy and maths calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const has = (x) => x !== '' && x !== undefined && !Number.isNaN(+x)

const erf = (x) => {
  const s = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a)
  return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a))
}
const phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2))

// ---- number to words ----
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
const below100 = (n) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''))
const below1000 = (n) => (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + below100(n % 100) : '') : below100(n))
function indianWords(n) {
  if (n === 0) return 'Zero'
  const parts = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']]
  let out = []
  for (const [v, name] of parts) { const q = Math.floor(n / v); if (q) { out.push((q >= 100 ? indianWords(q) : below100(q)) + ' ' + name); n %= v } }
  if (n) out.push(below1000(n))
  return out.join(' ')
}
function intlWords(n) {
  if (n === 0) return 'Zero'
  const names = ['', 'Thousand', 'Million', 'Billion', 'Trillion']
  const out = []
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) { const g = n % 1000; if (g) out.unshift(below1000(g) + (names[i] ? ' ' + names[i] : '')) }
  return out.join(' ')
}
const groupIndian = (s) => (s.length <= 3 ? s : s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3))

export const batch8Calcs = {
  'amount-in-words-calculator': {
    fields: [
      N('amt', 'Amount', 123456.5),
      S('sys', 'Number system', [['in', 'Indian (lakh, crore)'], ['intl', 'International (million, billion)']]),
      S('cur', 'Currency', [['inr', 'Indian rupees (Rupees, Paise)'], ['usd', 'US dollars (Dollars, Cents)'], ['eur', 'Euros (Euros, Cents)'], ['gbp', 'Pounds (Pounds, Pence)'], ['none', 'No currency, just the number']]),
    ],
    compute: (v) => {
      need(v, 'amt')
      const raw = +v.amt
      if (raw < 0) throw new Error('Enter an amount that is zero or more.')
      if (raw >= 1e15) throw new Error('That number is too large. Keep it under one quadrillion.')
      const cents = Math.round(raw * 100), whole = Math.floor(cents / 100), sub = cents % 100
      const W = v.sys === 'in' ? indianWords : intlWords
      const [main, minor] = { inr: ['Rupees', 'Paise'], usd: ['Dollars', 'Cents'], eur: ['Euros', 'Cents'], gbp: ['Pounds', 'Pence'], none: ['', ''] }[v.cur]
      let words
      if (v.cur === 'none') words = W(whole) + (sub ? ` Point ${String(sub).padStart(2, '0').split('').map((d) => (d === '0' ? 'Zero' : ONES[+d])).join(' ')}` : '')
      else words = `${W(whole)} ${main}${sub ? ` and ${W(sub)} ${minor}` : ''} Only`
      const digits = v.sys === 'in' ? groupIndian(String(whole)) : String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return [
        ['In words', words, 'Copy this onto a cheque or an invoice'],
        ['In figures', `${digits}${sub ? '.' + String(sub).padStart(2, '0') : ''}`],
        ['Note', 'Amounts are rounded to two decimal places. Check the spelling on legal documents before you sign.'],
      ]
    },
  },

  'nps-calculator': {
    fields: [
      N('mon', 'Monthly contribution', 5000),
      N('age', 'Your age now', 30),
      N('ret', 'Retirement age', 60),
      N('r', 'Expected return per year (%)', 10),
      N('ann', 'Share of corpus used to buy an annuity (%)', 40, { hint: 'At least 40' }),
      N('ar', 'Annuity rate per year (%)', 6),
    ],
    compute: (v, F) => {
      need(v, 'mon', 'age', 'ret', 'r', 'ann', 'ar')
      const mon = +v.mon, yrs = +v.ret - +v.age, r = +v.r / 1200, ann = +v.ann, ar = +v.ar
      if (!(mon > 0)) throw new Error('Enter your monthly contribution.')
      if (!(yrs > 0 && yrs <= 60)) throw new Error('Retirement age must be above your current age, with at most 60 years to go.')
      if (+v.r < 0 || +v.r > 50) throw new Error('Return must be between 0 and 50%.')
      if (!(ann >= 0 && ann <= 100) || ar < 0) throw new Error('Check the annuity share and rate.')
      const n = Math.round(yrs * 12)
      const corpus = r === 0 ? mon * n : mon * (((1 + r) ** n - 1) / r) * (1 + r)
      const invested = mon * n, annuity = (corpus * ann) / 100, lump = corpus - annuity, pension = (annuity * ar) / 1200
      return [
        ['Monthly pension', F(pension, 0), `From an annuity of ${F(annuity, 0)} at ${v.ar}% a year`],
        ['Total corpus at retirement', F(corpus, 0)],
        ['Lump sum you can withdraw', F(lump, 0), `${F(100 - ann, 0)}% of the corpus`],
        ['Annuity purchase amount', F(annuity, 0)],
        ['You put in', F(invested, 0), `Over ${F(yrs, 0)} years`],
        ['Growth earned', F(corpus - invested, 0)],
        ['Note', 'An estimate that assumes a steady return and contributions at the start of each month. NPS rules on the annuity share and tax treatment change, so check the current ones with your provider.'],
      ]
    },
  },

  'flat-to-reducing-rate-calculator': {
    fields: [
      N('p', 'Loan amount', 500000),
      N('flat', 'Flat interest rate per year (%)', 9),
      N('yrs', 'Tenure (years)', 3),
    ],
    compute: (v, F) => {
      need(v, 'p', 'flat', 'yrs')
      const P = +v.p, f = +v.flat / 100, y = +v.yrs, n = Math.round(y * 12)
      if (!(P > 0) || !(y > 0)) throw new Error('Enter the loan amount and tenure.')
      if (f < 0 || f > 1) throw new Error('Flat rate must be between 0 and 100%.')
      if (n < 1 || n > 600) throw new Error('Tenure must be between 1 month and 50 years.')
      const total = P + P * f * y, emi = total / n
      if (f === 0) return [['Effective yearly rate', '0%'], ['Monthly EMI', F(emi, 0)]]
      // Solve for the monthly rate where the EMI repays P over n months (bisection)
      const pv = (r) => (r === 0 ? emi * n : (emi * (1 - (1 + r) ** -n)) / r)
      let lo = 0, hi = 1
      for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (pv(mid) > P) lo = mid; else hi = mid }
      const m = (lo + hi) / 2, apr = m * 12 * 100, ear = ((1 + m) ** 12 - 1) * 100
      return [
        ['Real yearly rate (reducing balance)', `${F(apr, 2)}%`, `A flat ${v.flat}% is about ${F(apr / +v.flat, 2)} times this`],
        ['Monthly EMI', F(emi, 0)],
        ['Total interest', F(total - P, 0)],
        ['Total you repay', F(total, 0)],
        ['Same rate with monthly compounding', `${F(ear, 2)}% a year`],
        ['Note', 'A flat rate charges interest on the full loan for the whole tenure, even as you repay it. Compare loans using the reducing-balance rate.'],
      ]
    },
  },

  'stock-average-calculator': {
    fields: [
      N('q1', 'Buy 1: quantity', 100), N('p1', 'Buy 1: price', 250),
      N('q2', 'Buy 2: quantity', 50), N('p2', 'Buy 2: price', 200),
      N('q3', 'Buy 3: quantity (optional)', ''), N('p3', 'Buy 3: price (optional)', ''),
      N('q4', 'Buy 4: quantity (optional)', ''), N('p4', 'Buy 4: price (optional)', ''),
      N('cur', 'Current price (optional)', 230),
    ],
    compute: (v, F) => {
      let qty = 0, cost = 0
      for (const i of [1, 2, 3, 4]) {
        const q = v['q' + i], p = v['p' + i]
        if (!has(q) && !has(p)) continue
        if (!has(q) || !has(p)) throw new Error(`Buy ${i} needs both a quantity and a price.`)
        if (+q <= 0 || +p <= 0) throw new Error(`Buy ${i} must be above zero.`)
        qty += +q; cost += +q * +p
      }
      if (!qty) throw new Error('Enter at least one purchase.')
      const rows = [['Average buy price', F(cost / qty, 2), `${F(qty, 0)} shares for ${F(cost, 2)}`], ['Total shares', F(qty, 0)], ['Total invested', F(cost, 2)]]
      if (has(v.cur) && +v.cur > 0) {
        const val = qty * +v.cur, pl = val - cost
        rows.push(['Value at the current price', F(val, 2)], [pl >= 0 ? 'Profit so far' : 'Loss so far', F(Math.abs(pl), 2), `${pl >= 0 ? '+' : '-'}${F(Math.abs(pl / cost) * 100, 2)}%`], ['Price needed to break even', F(cost / qty, 2), 'Before brokerage and taxes'])
      }
      rows.push(['Note', 'This does not include brokerage, fees or taxes. Buying more at a lower price only lowers your average. It does not change what you have already lost.'])
      return rows
    },
  },

  'brick-calculator': {
    fields: [
      N('len', 'Wall length (feet)', 20),
      N('ht', 'Wall height (feet)', 10),
      S('th', 'Wall thickness', [['half', 'Half-brick wall (as thick as the brick is wide)'], ['full', 'One-brick wall (as thick as the brick is long)']]),
      N('open', 'Doors and windows area (sq ft)', 40),
      N('bl', 'Brick length (cm)', 19), N('bw', 'Brick width (cm)', 9), N('bh', 'Brick height (cm)', 9),
      N('joint', 'Mortar joint (mm)', 10),
      N('waste', 'Wastage allowance (%)', 5),
    ],
    compute: (v, F) => {
      need(v, 'len', 'ht', 'open', 'bl', 'bw', 'bh', 'joint', 'waste')
      const len = +v.len, ht = +v.ht, open = +v.open, waste = +v.waste, bl = +v.bl, bw = +v.bw, bh = +v.bh, j = +v.joint / 10
      if (!(len > 0) || !(ht > 0)) throw new Error('Enter the wall length and height.')
      if (!(bl > 0) || !(bw > 0) || !(bh > 0)) throw new Error('Enter the brick size.')
      if (open < 0 || waste < 0 || j < 0) throw new Error('Openings, joint and wastage cannot be negative.')
      const area = len * ht - open
      if (area <= 0) throw new Error('The doors and windows are bigger than the wall.')
      const FT = 30.48, thick = v.th === 'half' ? bw : bl
      const volume = area * FT * FT * thick // cm3
      const raw = volume / ((bl + j) * (bw + j) * (bh + j)), bricks = Math.ceil(raw * (1 + waste / 100))
      const mortar = Math.max(0, (volume - raw * bl * bw * bh) / 1e6) * 1.33
      return [
        ['Bricks needed', F(bricks, 0), `Includes ${F(waste, 0)}% for breakage`],
        ['Bricks without wastage', F(Math.ceil(raw), 0)],
        ['Net wall area', `${F(area, 1)} sq ft`, `${F(area * 0.092903, 2)} sq m`],
        ['Wall thickness', `${F(thick, 1)} cm`],
        ['Mortar needed (approx.)', `${F(mortar, 2)} cubic m`, 'Dry volume. Split into cement and sand at your mix ratio'],
        ['Note', 'An estimate for plain walls. Add more for corners and any waste on site. Brick sizes vary by region, so use yours.'],
      ]
    },
  },

  'solar-system-size-calculator': {
    fields: [
      N('units', 'Electricity you use per month (units / kWh)', 450),
      N('sun', 'Full-sun hours per day in your area', 5, { hint: 'Often 4 to 6' }),
      N('eff', 'System efficiency after losses (%)', 75),
      N('panel', 'Wattage of one panel', 540),
      N('cost', 'Installed cost per kW (optional)', 55000),
      N('rate', 'What you pay per unit (optional)', 8),
    ],
    compute: (v, F) => {
      need(v, 'units', 'sun', 'eff', 'panel')
      const u = +v.units, sun = +v.sun, eff = +v.eff / 100, w = +v.panel
      if (!(u > 0)) throw new Error('Enter your monthly units.')
      if (!(sun > 0 && sun <= 12)) throw new Error('Sun hours should be between 0 and 12.')
      if (!(eff > 0 && eff <= 1)) throw new Error('Efficiency must be between 0 and 100%.')
      if (!(w > 0)) throw new Error('Enter the panel wattage.')
      const kw = u / 30 / (sun * eff), panels = Math.ceil((kw * 1000) / w), area = panels * 2.2
      const rows = [
        ['System size you need', `${F(kw, 2)} kW`, `About ${F(panels, 0)} panels of ${F(w, 0)} W`],
        ['Units made per month', F(kw * sun * eff * 30, 0)],
        ['Roof space (approx.)', `${F(area, 0)} sq m`, `${F(area * 10.764, 0)} sq ft`],
      ]
      if (has(v.cost) && +v.cost > 0) {
        const cost = kw * +v.cost
        rows.push(['Estimated cost', F(cost, 0)])
        if (has(v.rate) && +v.rate > 0) { const save = u * +v.rate * 12; rows.push(['Bill you could save per year', F(save, 0)], ['Payback time', `${F(cost / save, 1)} years`, 'Before any subsidy or yearly drop in panel output']) }
      }
      rows.push(['Note', 'A planning estimate. A real design depends on shade, roof angle and direction, and whether you have a battery. Get a site visit before you buy.'])
      return rows
    },
  },

  'z-score-calculator': {
    fields: [
      N('x', 'Your value', 85), N('mean', 'Mean of the group', 70), N('sd', 'Standard deviation', 10),
    ],
    compute: (v, F) => {
      need(v, 'x', 'mean', 'sd')
      const x = +v.x, m = +v.mean, sd = +v.sd
      if (!(sd > 0)) throw new Error('Standard deviation must be above zero.')
      const z = (x - m) / sd, pct = phi(z) * 100
      const label = Math.abs(z) < 1 ? 'Within one standard deviation of the average' : Math.abs(z) < 2 ? 'Between one and two standard deviations from the average' : 'More than two standard deviations from the average, which is unusual'
      return [
        ['Z-score', F(z, 3), label],
        ['Percentile', `${F(pct, 2)}%`, `${F(pct, 1)}% of values are at or below yours`],
        ['Share above your value', `${F(100 - pct, 2)}%`],
        ['Share within the same distance of the mean', `${F((2 * phi(Math.abs(z)) - 1) * 100, 2)}%`],
        ['Note', 'This assumes the data follows a normal (bell curve) distribution.'],
      ]
    },
  },

  'bitwise-calculator': {
    fields: [
      N('a', 'First number', 12), N('b', 'Second number', 10),
      S('op', 'Operation', [['and', 'AND (a & b)'], ['or', 'OR (a | b)'], ['xor', 'XOR (a ^ b)'], ['shl', 'Shift a left by b (a << b)'], ['shr', 'Shift a right by b (a >> b)'], ['not', 'NOT a (~a)']]),
    ],
    compute: (v) => {
      need(v, 'a', 'b')
      if (!Number.isInteger(+v.a) || !Number.isInteger(+v.b)) throw new Error('Use whole numbers.')
      const a = BigInt(+v.a), b = BigInt(+v.b), lim = 2n ** 63n
      if (a >= lim || a < -lim || b >= lim || b < -lim) throw new Error('Keep the numbers within 64 bits.')
      if ((v.op === 'shl' || v.op === 'shr') && (b < 0n || b > 62n)) throw new Error('Shift by a number from 0 to 62.')
      const r = { and: a & b, or: a | b, xor: a ^ b, shl: a << b, shr: a >> b, not: ~a }[v.op]
      const bin = (x) => (x < 0n ? '-' + (-x).toString(2) : x.toString(2))
      const w = Math.max(bin(a).length, bin(b).length, bin(r).length)
      const p = (x) => bin(x).padStart(w, '0')
      const rows = [
        ['Result', r.toString(), `Hex ${r < 0n ? '-0x' + (-r).toString(16).toUpperCase() : '0x' + r.toString(16).toUpperCase()}`],
        ['Result in binary', bin(r)],
        ['a in binary', p(a)],
      ]
      if (v.op !== 'not') rows.push(['b in binary', p(b)])
      rows.push(['Note', 'Negative numbers are shown as a minus sign plus their binary digits, not as two’s complement. Shifts keep the sign.'])
      return rows
    },
  },
}

export { indianWords }
