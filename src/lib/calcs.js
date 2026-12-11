// Declarative calculators. CalcTool renders `fields` and shows whatever `compute` returns.
//   compute(values, F) -> [[label, value, hint?], ...]   (first row is shown large)
//   F(x, digits) formats a number using the person's chosen digit grouping.
//   throw new Error('message') to show a friendly validation message.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const D = (key, label, def = 'today') => ({ key, label, type: 'date', def })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })

const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const pos = (x, msg) => { if (!(x > 0)) throw new Error(msg) }
const pct = (x) => `${(+x.toFixed(2)).toLocaleString('en-US')}%`
const pad = (n) => String(n).padStart(2, '0')
const toDate = (s) => { if (!s) throw new Error('Choose a date.'); const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const longDate = (d) => d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
const DAY = 86400000
const daysBetween = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY)
function ymd(a, b) { // a <= b
  let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate()
  if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate() }
  if (m < 0) { y--; m += 12 }
  return [y, m, d]
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const addMonths = (d, n) => { const r = new Date(d.getFullYear(), d.getMonth() + n, 1); r.setDate(Math.min(d.getDate(), new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return r }
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a }
const isPrime = (n) => { if (n < 2) return false; if (n % 2 === 0) return n === 2; for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false; return true }
const blank = (x) => x === '' || x == null

export const calcs = {
  'bmi-calculator': {
    fields: [S('sys', 'Units', [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, in)']]), N('w', 'Weight (kg or lb)', 70), N('h', 'Height (cm or in)', 170)],
    compute: (v, F) => {
      need(v, 'w', 'h'); const kg = v.sys === 'metric' ? +v.w : +v.w * 0.45359237, m = v.sys === 'metric' ? +v.h / 100 : +v.h * 0.0254
      pos(kg, 'Weight must be above zero.'); pos(m, 'Height must be above zero.')
      const b = kg / m ** 2, cat = b < 18.5 ? 'Underweight' : b < 25 ? 'Normal range' : b < 30 ? 'Overweight' : 'Obesity range'
      const lo = 18.5 * m ** 2, hi = 24.9 * m ** 2, u = v.sys === 'metric' ? 1 : 2.20462
      return [['BMI', F(b, 1), cat], ['Healthy weight range', `${F(lo * u, 1)} – ${F(hi * u, 1)} ${v.sys === 'metric' ? 'kg' : 'lb'}`, 'BMI 18.5 to 24.9 at this height'], ['Note', 'BMI is a rough screening number. It ignores muscle, age and body type.']]
    },
  },
  'age-calculator': {
    fields: [D('dob', 'Date of birth', '1995-06-15'), D('on', 'Age on')],
    compute: (v, F) => {
      const a = toDate(v.dob), b = toDate(v.on); if (b < a) throw new Error('The date of birth is after the “Age on” date.')
      const [y, m, d] = ymd(a, b); const days = daysBetween(a, b)
      let nb = new Date(b.getFullYear(), a.getMonth(), a.getDate()); if (nb < b) nb = new Date(b.getFullYear() + 1, a.getMonth(), a.getDate())
      return [['Age', `${plural(y, 'year')}, ${plural(m, 'month')}, ${plural(d, 'day')}`], ['Total months', F(y * 12 + m, 0)], ['Total weeks', F(Math.floor(days / 7), 0)], ['Total days', F(days, 0)], ['Next birthday', `${longDate(nb)} (in ${plural(daysBetween(b, nb), 'day')})`]]
    },
  },
  'date-difference': {
    fields: [D('a', 'From', '2026-01-01'), D('b', 'To')],
    compute: (v, F) => {
      let a = toDate(v.a), b = toDate(v.b); if (b < a) [a, b] = [b, a]
      const [y, m, d] = ymd(a, b), days = daysBetween(a, b)
      let wk = 0; for (let t = new Date(a); t <= b; t.setDate(t.getDate() + 1)) { const g = t.getDay(); if (g && g < 6) wk++ }
      return [['Difference', `${plural(y, 'year')}, ${plural(m, 'month')}, ${plural(d, 'day')}`], ['Total days', F(days, 0)], ['Weeks', `${F(Math.floor(days / 7), 0)} weeks, ${days % 7} days`], ['Weekdays (Mon–Fri, both dates included)', F(wk, 0)], ['Hours', F(days * 24, 0)]]
    },
  },
  'add-to-date': {
    fields: [D('d', 'Start date'), S('op', 'Operation', [['add', 'Add'], ['sub', 'Subtract']]), N('n', 'Amount', 30), S('u', 'Unit', [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months'], ['year', 'Years']])],
    compute: (v) => {
      need(v, 'n'); const d = toDate(v.d), n = (v.op === 'sub' ? -1 : 1) * Math.round(+v.n)
      const r = v.u === 'day' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + n) : v.u === 'week' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + n * 7) : addMonths(d, v.u === 'year' ? n * 12 : n)
      return [['Result', longDate(r)], ['ISO date', iso(r)], ['Days from the start date', `${daysBetween(d, r)}`]]
    },
  },
  'day-of-week': {
    fields: [D('d', 'Date')],
    compute: (v, F) => {
      const d = toDate(v.d), y = d.getFullYear(), leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
      const doy = daysBetween(new Date(y, 0, 1), d) + 1
      const t = new Date(Date.UTC(y, d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn)
      const wk = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7)
      return [['Day', d.toLocaleDateString(undefined, { weekday: 'long' }), longDate(d)], ['Day of the year', `${doy} of ${leap ? 366 : 365}`], ['ISO week number', String(wk)], ['Quarter', `Q${Math.floor(d.getMonth() / 3) + 1}`], ['Leap year', leap ? 'Yes' : 'No'], ['Days in this month', String(new Date(y, d.getMonth() + 1, 0).getDate())]]
    },
  },
  'tip-calculator': {
    fields: [N('bill', 'Bill amount', 1200), N('tip', 'Tip %', 10), N('n', 'People', 2), S('round', 'Round the total', [['no', 'No rounding'], ['up', 'Round each share up']])],
    compute: (v, F) => {
      need(v, 'bill', 'tip', 'n'); const n = Math.max(1, Math.round(+v.n)); const tip = (+v.bill * +v.tip) / 100; let per = (+v.bill + tip) / n; if (v.round === 'up') per = Math.ceil(per)
      return [['Each person pays', F(per), `${n} ${n === 1 ? 'person' : 'people'}`], ['Tip', F(tip)], ['Total', F(+v.bill + tip)], ['Tip per person', F(tip / n)]]
    },
  },
  'discount-calculator': {
    fields: [N('p', 'Original price', 2499), N('d', 'Discount %', 20), N('e', 'Extra discount % (optional)', 0), N('t', 'Tax % added after (optional)', 0)],
    compute: (v, F) => {
      need(v, 'p', 'd'); const a = +v.p * (1 - +v.d / 100), b = a * (1 - (+v.e || 0) / 100), c = b * (1 + (+v.t || 0) / 100)
      return [['You pay', F(c), (+v.t ? 'including tax' : '')], ['You save', F(+v.p - b), `${pct(((+v.p - b) / +v.p) * 100)} off the original price`], ['Price after discount', F(b)], ['Effective discount', pct((1 - b / +v.p) * 100)]]
    },
  },
  'gst-calculator': {
    fields: [N('a', 'Amount', 10000), N('r', 'GST rate %', 18, { presets: [0.25, 3, 5, 12, 18, 28] }), S('m', 'The amount is', [['excl', 'Excluding GST (add GST)'], ['incl', 'Including GST (remove GST)']])],
    compute: (v, F) => {
      need(v, 'a', 'r'); const r = +v.r / 100, base = v.m === 'excl' ? +v.a : +v.a / (1 + r), tax = base * r
      return [['Total (with GST)', F(base + tax)], ['Amount before GST', F(base)], ['GST', F(tax)], ['CGST + SGST (intra-state)', `${F(tax / 2)} + ${F(tax / 2)}`], ['IGST (inter-state)', F(tax)]]
    },
  },
  'vat-calculator': {
    fields: [N('a', 'Amount', 100), N('r', 'VAT rate %', 20), S('m', 'The amount is', [['excl', 'Excluding VAT (add VAT)'], ['incl', 'Including VAT (remove VAT)']])],
    compute: (v, F) => { need(v, 'a', 'r'); const r = +v.r / 100, net = v.m === 'excl' ? +v.a : +v.a / (1 + r); return [['Gross (with VAT)', F(net * (1 + r))], ['Net (before VAT)', F(net)], ['VAT', F(net * r)]] },
  },
  'simple-interest': {
    fields: [N('p', 'Principal', 100000), N('r', 'Rate % per year', 7.5), N('t', 'Years', 3)],
    compute: (v, F) => { need(v, 'p', 'r', 't'); const i = (+v.p * +v.r * +v.t) / 100; return [['Interest', F(i)], ['Total amount', F(+v.p + i)], ['Interest per year', F(i / +v.t)]] },
  },
  'sip-calculator': {
    fields: [N('p', 'Monthly investment', 10000), N('r', 'Expected return % per year', 12), N('y', 'Years', 10)],
    compute: (v, F) => {
      need(v, 'p', 'r', 'y'); const i = +v.r / 1200, n = Math.round(+v.y * 12), fv = i ? +v.p * ((((1 + i) ** n) - 1) / i) * (1 + i) : +v.p * n, inv = +v.p * n
      return [['Estimated value', F(fv, 0)], ['Amount invested', F(inv, 0)], ['Estimated gain', F(fv - inv, 0)], ['Note', 'Returns are not guaranteed. This assumes a constant rate, which markets never deliver.']]
    },
  },
  'lumpsum-calculator': {
    fields: [N('p', 'Amount invested', 100000), N('r', 'Expected return % per year', 12), N('y', 'Years', 10)],
    compute: (v, F) => { need(v, 'p', 'r', 'y'); const fv = +v.p * (1 + +v.r / 100) ** +v.y; return [['Estimated value', F(fv, 0)], ['Estimated gain', F(fv - +v.p, 0)], ['Growth multiple', `${F(fv / +v.p, 2)}×`]] },
  },
  'fd-calculator': {
    fields: [N('p', 'Deposit', 100000), N('r', 'Interest rate % per year', 7), N('y', 'Years', 5), S('c', 'Compounding', [['4', 'Quarterly'], ['12', 'Monthly'], ['2', 'Half-yearly'], ['1', 'Yearly']])],
    compute: (v, F) => { need(v, 'p', 'r', 'y'); const n = +v.c, m = +v.p * (1 + +v.r / 100 / n) ** (n * +v.y); return [['Maturity amount', F(m, 0)], ['Interest earned', F(m - +v.p, 0)], ['Effective annual yield', pct(((1 + +v.r / 100 / n) ** n - 1) * 100)]] },
  },
  'cagr-calculator': {
    fields: [N('a', 'Beginning value', 100000), N('b', 'Ending value', 250000), N('y', 'Years', 5)],
    compute: (v, F) => { need(v, 'a', 'b', 'y'); pos(+v.a, 'Beginning value must be above zero.'); pos(+v.y, 'Years must be above zero.'); const c = (+v.b / +v.a) ** (1 / +v.y) - 1; return [['CAGR', pct(c * 100)], ['Total return', pct((+v.b / +v.a - 1) * 100)], ['Absolute gain', F(+v.b - +v.a, 0)]] },
  },
  'inflation-calculator': {
    fields: [N('a', 'Amount today', 100000), N('r', 'Inflation % per year', 6), N('y', 'Years', 10)],
    compute: (v, F) => { need(v, 'a', 'r', 'y'); const g = (1 + +v.r / 100) ** +v.y; return [['Cost of the same things later', F(+v.a * g, 0), `what ${F(+v.a, 0)} buys today will cost this in ${v.y} years`], ['Buying power of this amount later', F(+v.a / g, 0), 'in today’s money'], ['Total price rise', pct((g - 1) * 100)]] },
  },
  'roi-calculator': {
    fields: [N('c', 'Amount invested', 50000), N('f', 'Final value', 72000), N('y', 'Years held (optional)', 2)],
    compute: (v, F) => { need(v, 'c', 'f'); pos(+v.c, 'Amount invested must be above zero.'); const roi = (+v.f - +v.c) / +v.c; const rows = [['ROI', pct(roi * 100)], ['Net profit', F(+v.f - +v.c)]]; if (+v.y > 0) rows.push(['Annualised return', pct(((+v.f / +v.c) ** (1 / +v.y) - 1) * 100)]); return rows },
  },
  'savings-goal': {
    fields: [N('g', 'Goal amount', 1000000), N('s', 'Already saved', 100000), N('y', 'Years to goal', 5), N('r', 'Expected return % per year', 8)],
    compute: (v, F) => {
      need(v, 'g', 's', 'y', 'r'); pos(+v.y, 'Years must be above zero.'); const i = +v.r / 1200, n = Math.round(+v.y * 12), rem = +v.g - +v.s * (1 + i) ** n
      const pmt = rem <= 0 ? 0 : i ? (rem * i) / (((1 + i) ** n - 1) * (1 + i)) : rem / n
      return [['Save each month', F(pmt, 0), rem <= 0 ? 'Your current savings already reach the goal' : ''], ['Total you contribute', F(pmt * n, 0)], ['Growth from returns', F(+v.g - +v.s - pmt * n, 0)]]
    },
  },
  'salary-hourly': {
    fields: [N('a', 'Pay amount', 1500), S('per', 'Per', [['hour', 'Hour'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']], 'hour'), N('h', 'Hours per week', 40), N('w', 'Paid weeks per year', 52)],
    compute: (v, F) => { need(v, 'a', 'h', 'w'); const hrs = +v.h * +v.w; const yr = { hour: +v.a * hrs, day: +v.a * (+v.h / 5) * +v.w, week: +v.a * +v.w, month: +v.a * 12, year: +v.a }[v.per]; return [['Per year', F(yr, 0)], ['Per month', F(yr / 12, 0)], ['Per week', F(yr / +v.w, 0)], ['Per day (5-day week)', F(yr / (+v.w * 5), 2)], ['Per hour', F(yr / hrs, 2)]] },
  },
  'profit-margin': {
    fields: [N('c', 'Cost', 600), N('r', 'Selling price / revenue', 1000)],
    compute: (v, F) => { need(v, 'c', 'r'); pos(+v.r, 'Revenue must be above zero.'); const p = +v.r - +v.c; return [['Profit margin', pct((p / +v.r) * 100)], ['Profit', F(p)], ['Markup on cost', +v.c ? pct((p / +v.c) * 100) : '–']] },
  },
  'markup-calculator': {
    fields: [N('c', 'Cost', 600), N('m', 'Markup %', 50)],
    compute: (v, F) => { need(v, 'c', 'm'); const price = +v.c * (1 + +v.m / 100); return [['Selling price', F(price)], ['Profit', F(price - +v.c)], ['Profit margin', pct(((price - +v.c) / price) * 100)]] },
  },
  'break-even-calculator': {
    fields: [N('f', 'Fixed costs', 200000), N('p', 'Price per unit', 500), N('v', 'Variable cost per unit', 300)],
    compute: (v, F) => { need(v, 'f', 'p', 'v'); const cm = +v.p - +v.v; if (cm <= 0) throw new Error('The price must be higher than the variable cost per unit.'); const u = Math.ceil(+v.f / cm); return [['Break-even units', F(u, 0)], ['Break-even revenue', F(u * +v.p, 0)], ['Contribution per unit', F(cm)], ['Contribution margin', pct((cm / +v.p) * 100)]] },
  },
  'commission-calculator': {
    fields: [N('s', 'Sales amount', 500000), N('r', 'Commission %', 5), N('b', 'Base pay (optional)', 0)],
    compute: (v, F) => { need(v, 's', 'r'); const c = (+v.s * +v.r) / 100; return [['Commission', F(c)], ['Total earnings', F(c + (+v.b || 0))]] },
  },
  'depreciation-calculator': {
    fields: [N('c', 'Asset cost', 500000), N('s', 'Salvage value', 50000), N('y', 'Useful life (years)', 5)],
    compute: (v, F) => { need(v, 'c', 's', 'y'); pos(+v.y, 'Life must be above zero.'); const a = (+v.c - +v.s) / +v.y; return [['Depreciation per year', F(a)], ['Per month', F(a / 12)], ['Rate per year', pct((a / +v.c) * 100)], ['Value after 1 year', F(+v.c - a)]] },
  },
  'payback-period': {
    fields: [N('i', 'Initial investment', 500000), N('c', 'Cash inflow per year', 150000)],
    compute: (v) => { need(v, 'i', 'c'); pos(+v.c, 'Annual inflow must be above zero.'); const y = +v.i / +v.c; return [['Payback period', `${y.toFixed(2)} years`, `about ${Math.floor(y)} years and ${Math.round((y % 1) * 12)} months`]] },
  },
  'freelance-rate': {
    fields: [N('i', 'Income you want per year', 1200000), N('e', 'Business costs per year', 150000), N('h', 'Billable hours per week', 25), N('o', 'Weeks off per year', 6)],
    compute: (v, F) => { need(v, 'i', 'e', 'h', 'o'); const hrs = +v.h * (52 - +v.o); pos(hrs, 'That leaves no billable hours.'); const r = (+v.i + +v.e) / hrs; return [['Hourly rate to charge', F(r, 0)], ['Day rate (6 billable hours)', F(r * 6, 0)], ['Billable hours per year', F(hrs, 0)]] },
  },
  'unit-price-compare': {
    fields: [N('p1', 'Item A price', 120), N('q1', 'Item A quantity', 500), N('p2', 'Item B price', 210), N('q2', 'Item B quantity', 1000)],
    compute: (v, F) => { need(v, 'p1', 'q1', 'p2', 'q2'); pos(+v.q1, 'Quantities must be above zero.'); pos(+v.q2, 'Quantities must be above zero.'); const a = +v.p1 / +v.q1, b = +v.p2 / +v.q2; const better = a < b ? 'A' : b < a ? 'B' : 'Same'; return [['Better value', better === 'Same' ? 'Equal' : `Item ${better}`, better === 'Same' ? '' : `${pct((Math.abs(a - b) / Math.max(a, b)) * 100)} cheaper per unit`], ['Item A per unit', F(a, 4)], ['Item B per unit', F(b, 4)]] },
  },
  'marketing-metrics': {
    fields: [N('imp', 'Impressions', 100000), N('clk', 'Clicks', 2300), N('spend', 'Spend', 15000), N('conv', 'Conversions', 90)],
    compute: (v, F) => { need(v, 'imp', 'clk', 'spend', 'conv'); return [['CTR', +v.imp ? pct((+v.clk / +v.imp) * 100) : '–'], ['CPC', +v.clk ? F(+v.spend / +v.clk) : '–'], ['CPM', +v.imp ? F((+v.spend / +v.imp) * 1000) : '–'], ['Conversion rate', +v.clk ? pct((+v.conv / +v.clk) * 100) : '–'], ['Cost per conversion', +v.conv ? F(+v.spend / +v.conv) : '–']] },
  },
  'speed-distance-time': {
    fields: [T('d', 'Distance (km)', '120', { hint: 'leave one box empty' }), T('t', 'Time (hours)', '2'), T('s', 'Speed (km/h)', '')],
    compute: (v, F) => {
      const filled = ['d', 't', 's'].filter((k) => !blank(v[k])); if (filled.length !== 2) throw new Error('Fill in exactly two boxes and leave the third empty.')
      const d = +v.d, t = +v.t, s = +v.s; if ([d, t, s].some((x) => Number.isNaN(x))) throw new Error('Use numbers only.')
      if (blank(v.s)) { pos(t, 'Time must be above zero.'); return [['Speed', `${F(d / t)} km/h`], ['In m/s', F((d / t) / 3.6)], ['In mph', F((d / t) / 1.609344)]] }
      if (blank(v.d)) return [['Distance', `${F(s * t)} km`]]
      pos(s, 'Speed must be above zero.'); const h = d / s; return [['Time', `${F(h, 3)} hours`, `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`]]
    },
  },
  'fuel-cost': {
    fields: [N('d', 'Distance (km)', 350), N('m', 'Mileage (km per litre)', 16), N('p', 'Fuel price per litre', 100), S('trip', 'Trip', [['one', 'One way'], ['round', 'Round trip']])],
    compute: (v, F) => { need(v, 'd', 'm', 'p'); pos(+v.m, 'Mileage must be above zero.'); const d = +v.d * (v.trip === 'round' ? 2 : 1), l = d / +v.m; return [['Fuel cost', F(l * +v.p)], ['Fuel needed', `${F(l, 1)} L`], ['Cost per km', F((l * +v.p) / d, 2)], ['Distance', `${F(d)} km`]] },
  },
  'gcd-lcm': {
    fields: [T('n', 'Numbers (separated by commas or spaces)', '12, 18, 30')],
    compute: (v, F) => { const n = (v.n.match(/\d+/g) || []).map(Number); if (n.length < 2) throw new Error('Enter at least two whole numbers.'); if (n.some((x) => x === 0)) throw new Error('Use numbers above zero.'); const g = n.reduce(gcd); const l = n.reduce((a, b) => (a / gcd(a, b)) * b); return [['GCD (HCF)', F(g, 0)], ['LCM', l > Number.MAX_SAFE_INTEGER ? 'Too large' : F(l, 0)]] },
  },
  'prime-checker': {
    fields: [N('n', 'Whole number', 97)],
    compute: (v, F) => {
      need(v, 'n'); const n = Math.floor(+v.n); if (n < 0 || n > 1e12) throw new Error('Use a whole number from 0 to 1,000,000,000,000.')
      const fac = []; let m = n; for (let p = 2; p * p <= m; p += p === 2 ? 1 : 2) while (m % p === 0) { fac.push(p); m /= p } if (m > 1 && n > 1) fac.push(m)
      let nx = n + 1; while (!isPrime(nx)) nx++; let pv = n - 1; while (pv >= 2 && !isPrime(pv)) pv--
      const exp = {}; fac.forEach((p) => (exp[p] = (exp[p] || 0) + 1))
      return [[n < 2 ? 'Neither prime nor composite' : isPrime(n) ? 'Prime' : 'Composite', F(n, 0)], ['Prime factors', n < 2 ? '–' : Object.entries(exp).map(([p, e]) => (e > 1 ? `${p}^${e}` : p)).join(' × ')], ['Next prime', F(nx, 0)], ['Previous prime', pv >= 2 ? F(pv, 0) : '–']]
    },
  },
  'permutation-combination': {
    fields: [N('n', 'n (total items)', 10), N('r', 'r (chosen)', 3)],
    compute: (v) => {
      need(v, 'n', 'r'); const n = BigInt(Math.floor(+v.n)), r = BigInt(Math.floor(+v.r)); if (n < 0n || r < 0n || r > n || n > 500n) throw new Error('Use whole numbers with 0 ≤ r ≤ n ≤ 500.')
      const fact = (x) => { let a = 1n; for (let i = 2n; i <= x; i++) a *= i; return a }
      const pr = fact(n) / fact(n - r), cm = pr / fact(r), s = (b) => { const t = b.toString(); return t.length > 40 ? `${t[0]}.${t.slice(1, 8)} × 10^${t.length - 1}` : t.replace(/\B(?=(\d{3})+(?!\d))/g, ',') }
      return [['Combinations nCr', s(cm), 'order does not matter'], ['Permutations nPr', s(pr), 'order matters'], ['n!', s(fact(n))]]
    },
  },
  'quadratic-solver': {
    fields: [N('a', 'a', 1), N('b', 'b', -3), N('c', 'c', 2)],
    compute: (v, F) => {
      need(v, 'a', 'b', 'c'); const a = +v.a, b = +v.b, c = +v.c; if (a === 0) throw new Error('“a” cannot be zero. That would be a straight line, not a quadratic.')
      const D = b * b - 4 * a * c, vx = -b / (2 * a), vy = a * vx * vx + b * vx + c
      const roots = D > 0 ? [F((-b + Math.sqrt(D)) / (2 * a), 6), F((-b - Math.sqrt(D)) / (2 * a), 6)] : D === 0 ? [F(vx, 6)] : [`${F(vx, 6)} + ${F(Math.sqrt(-D) / (2 * a), 6)}i`, `${F(vx, 6)} − ${F(Math.sqrt(-D) / (2 * a), 6)}i`]
      return [['Roots', roots.join('   and   '), D > 0 ? 'two real roots' : D === 0 ? 'one repeated real root' : 'two complex roots'], ['Discriminant', F(D, 6)], ['Vertex', `(${F(vx, 6)}, ${F(vy, 6)})`]]
    },
  },
  'pythagorean-theorem': {
    fields: [T('a', 'Side a', '3', { hint: 'leave one box empty' }), T('b', 'Side b', '4'), T('c', 'Hypotenuse c', '')],
    compute: (v, F) => {
      const f = ['a', 'b', 'c'].filter((k) => !blank(v[k])); if (f.length !== 2) throw new Error('Fill in two sides and leave the third empty.')
      const a = +v.a, b = +v.b, c = +v.c; if ([a, b, c].some((x) => Number.isNaN(x) || x < 0)) throw new Error('Use positive numbers.')
      let A, B, C
      if (blank(v.c)) { A = a; B = b; C = Math.hypot(a, b) }
      else { const known = blank(v.a) ? b : a; if (c <= known) throw new Error('The hypotenuse must be the longest side.'); const m = Math.sqrt(c * c - known * known); A = blank(v.a) ? m : a; B = blank(v.b) ? m : b; C = c }
      const miss = blank(v.c) ? ['Hypotenuse c', C] : blank(v.a) ? ['Side a', A] : ['Side b', B]
      return [[miss[0], F(miss[1], 6)], ['Area of the triangle', F((A * B) / 2, 6)], ['Perimeter', F(A + B + C, 6)]]
    },
  },
  'geometry-calculator': {
    fields: [S('shape', 'Shape', [['rect', 'Rectangle'], ['tri', 'Triangle'], ['circle', 'Circle'], ['trap', 'Trapezoid'], ['para', 'Parallelogram'], ['ell', 'Ellipse'], ['cube', 'Cube'], ['sphere', 'Sphere'], ['cyl', 'Cylinder'], ['cone', 'Cone']]), N('x', 'Value 1 (length, base, radius, side…)', 5), N('y', 'Value 2 (width, height…)', 3), N('z', 'Value 3 (only for trapezoid)', 4)],
    compute: (v, F) => {
      need(v, 'x', 'y', 'z'); const x = +v.x, y = +v.y, z = +v.z, P = Math.PI; if (x < 0 || y < 0 || z < 0) throw new Error('Use positive numbers.')
      const r = (a, b, c) => [['Area', F(a, 4)], ...(b != null ? [['Perimeter', F(b, 4)]] : []), ...(c != null ? [['Volume', F(c, 4)]] : [])]
      switch (v.shape) {
        case 'rect': return r(x * y, 2 * (x + y))
        case 'tri': return [['Area', F((x * y) / 2, 4), 'base = value 1, height = value 2']]
        case 'circle': return [['Area', F(P * x * x, 4)], ['Circumference', F(2 * P * x, 4)], ['Diameter', F(2 * x, 4)]]
        case 'trap': return [['Area', F(((x + y) / 2) * z, 4), 'parallel sides = values 1 and 2, height = value 3']]
        case 'para': return [['Area', F(x * y, 4), 'base = value 1, height = value 2']]
        case 'ell': return [['Area', F(P * x * y, 4), 'semi-axes = values 1 and 2'], ['Perimeter (approx.)', F(P * (3 * (x + y) - Math.sqrt((3 * x + y) * (x + 3 * y))), 4)]]
        case 'cube': return [['Surface area', F(6 * x * x, 4)], ['Volume', F(x ** 3, 4)]]
        case 'sphere': return [['Surface area', F(4 * P * x * x, 4)], ['Volume', F((4 / 3) * P * x ** 3, 4)]]
        case 'cyl': return [['Surface area', F(2 * P * x * (x + y), 4)], ['Volume', F(P * x * x * y, 4), 'radius = value 1, height = value 2']]
        default: { const sl = Math.hypot(x, y); return [['Surface area', F(P * x * (x + sl), 4)], ['Volume', F((P * x * x * y) / 3, 4), 'radius = value 1, height = value 2'], ['Slant height', F(sl, 4)]] }
      }
    },
  },
  'fraction-calculator': {
    fields: [N('n1', 'Numerator 1', 3), N('d1', 'Denominator 1', 4), S('op', 'Operation', [['+', '+  add'], ['-', '−  subtract'], ['*', '×  multiply'], ['/', '÷  divide']]), N('n2', 'Numerator 2', 5), N('d2', 'Denominator 2', 6)],
    compute: (v, F) => {
      need(v, 'n1', 'd1', 'n2', 'd2'); const [a, b, c, d] = [+v.n1, +v.d1, +v.n2, +v.d2]; if (![a, b, c, d].every(Number.isInteger)) throw new Error('Use whole numbers.'); if (b === 0 || d === 0) throw new Error('A denominator cannot be zero.')
      let n, m; if (v.op === '+') { n = a * d + c * b; m = b * d } else if (v.op === '-') { n = a * d - c * b; m = b * d } else if (v.op === '*') { n = a * c; m = b * d } else { if (c === 0) throw new Error('You cannot divide by zero.'); n = a * d; m = b * c }
      const g = gcd(n, m) || 1; n /= g; m /= g; if (m < 0) { n = -n; m = -m }
      const whole = Math.trunc(n / m), rem = Math.abs(n % m)
      return [['Result', m === 1 ? String(n) : `${n}/${m}`], ['Mixed number', rem && Math.abs(whole) ? `${whole} ${rem}/${m}` : m === 1 ? String(n) : `${n}/${m}`], ['Decimal', F(n / m, 8)]]
    },
  },
  'ratio-calculator': {
    fields: [N('a', 'A', 16), N('b', 'B', 9), T('x', 'Scale: if A becomes… (optional)', '1920')],
    compute: (v, F) => { need(v, 'a', 'b'); const a = +v.a, b = +v.b; if (!Number.isInteger(a) || !Number.isInteger(b) || a <= 0 || b <= 0) throw new Error('Use whole numbers above zero.'); const g = gcd(a, b); const rows = [['Simplest ratio', `${a / g} : ${b / g}`], ['A as a decimal of B', F(a / b, 6)]]; if (!blank(v.x) && +v.x > 0) rows.push([`Then B becomes`, F((+v.x * b) / a, 4)]); return rows },
  },
  'scientific-notation': {
    fields: [T('n', 'Number (e.g. 123000 or 1.5e-4)', '123456000')],
    compute: (v) => { const x = Number(v.n.replace(/[,\s]/g, '')); if (!Number.isFinite(x)) throw new Error('Enter a number.'); if (x === 0) return [['Scientific', '0 × 10^0']]; const e = Math.floor(Math.log10(Math.abs(x))), m = x / 10 ** e, ee = Math.floor(e / 3) * 3; return [['Scientific', `${+m.toPrecision(12)} × 10^${e}`], ['E-notation', x.toExponential()], ['Engineering', `${+(x / 10 ** ee).toPrecision(12)} × 10^${ee}`], ['Standard', x.toLocaleString('en-US', { maximumFractionDigits: 20 })]] },
  },
  'px-rem-converter': {
    fields: [N('v', 'Value', 24), S('m', 'Convert', [['px2rem', 'px → rem'], ['rem2px', 'rem → px']]), N('base', 'Root font size (px)', 16)],
    compute: (v, F) => { need(v, 'v', 'base'); pos(+v.base, 'Root size must be above zero.'); return v.m === 'px2rem' ? [['rem / em', `${F(+v.v / +v.base, 5)}rem`], ['vw at 1440px wide', `${F((+v.v / 1440) * 100, 4)}vw`], ['pt', `${F(+v.v * 0.75, 4)}pt`]] : [['Pixels', `${F(+v.v * +v.base, 4)}px`], ['pt', `${F(+v.v * +v.base * 0.75, 4)}pt`]] },
  },
  'ppi-calculator': {
    fields: [N('w', 'Width (px)', 2560), N('h', 'Height (px)', 1440), N('d', 'Diagonal (inches)', 27)],
    compute: (v, F) => { need(v, 'w', 'h', 'd'); pos(+v.d, 'Diagonal must be above zero.'); const dp = Math.hypot(+v.w, +v.h), ppi = dp / +v.d, wi = (+v.w / dp) * +v.d, hi = (+v.h / dp) * +v.d; return [['Pixel density', `${F(ppi, 1)} PPI`], ['Dot pitch', `${F(25.4 / ppi, 4)} mm`], ['Screen size', `${F(wi, 2)} × ${F(hi, 2)} in (${F(wi * 2.54, 1)} × ${F(hi * 2.54, 1)} cm)`], ['Total pixels', `${F((+v.w * +v.h) / 1e6, 2)} megapixels`]] },
  },
  'aspect-ratio': {
    fields: [N('w', 'Width', 1920), N('h', 'Height', 1080), T('nw', 'New width (optional)', '1280')],
    compute: (v, F) => { need(v, 'w', 'h'); const w = +v.w, h = +v.h; pos(w, 'Use sizes above zero.'); pos(h, 'Use sizes above zero.'); const g = Number.isInteger(w) && Number.isInteger(h) ? gcd(w, h) : 1; const rows = [['Aspect ratio', Number.isInteger(w) && Number.isInteger(h) ? `${w / g}:${h / g}` : `${F(w / h, 4)}:1`], ['Decimal', F(w / h, 4)]]; if (!blank(v.nw) && +v.nw > 0) { rows.push(['New height', F((+v.nw * h) / w, 2)]); } return rows },
  },
  'download-time': {
    fields: [N('size', 'File size', 700), S('su', 'Size unit', [['MB', 'MB'], ['GB', 'GB'], ['KB', 'KB'], ['TB', 'TB']], 'MB'), N('speed', 'Connection speed', 100), S('spu', 'Speed unit', [['Mbps', 'Mbps (megabits/s)'], ['MBps', 'MB/s (megabytes/s)'], ['Kbps', 'Kbps'], ['Gbps', 'Gbps']])],
    compute: (v) => { need(v, 'size', 'speed'); pos(+v.speed, 'Speed must be above zero.'); const bytes = +v.size * { KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12 }[v.su], bps = +v.speed * { Kbps: 1e3, Mbps: 1e6, Gbps: 1e9, MBps: 8e6 }[v.spu]; const s = (bytes * 8) / bps; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.round(s % 60); return [['Download time', s < 1 ? '< 1 second' : [h && `${h} h`, m && `${m} min`, sec && `${sec} s`].filter(Boolean).join(' ')], ['Seconds', (+s.toFixed(1)).toLocaleString('en-US')], ['Note', 'Real-world speeds are usually 10–30% lower than the plan speed.']] },
  },
  'pace-calculator': {
    fields: [N('d', 'Distance', 10), S('u', 'Unit', [['km', 'Kilometres'], ['mi', 'Miles']]), N('h', 'Hours', 0), N('m', 'Minutes', 55), N('s', 'Seconds', 0)],
    compute: (v) => {
      need(v, 'd', 'h', 'm', 's'); pos(+v.d, 'Distance must be above zero.'); const t = +v.h * 3600 + +v.m * 60 + +v.s; pos(t, 'Enter a time.')
      const km = v.u === 'km' ? +v.d : +v.d * 1.609344, mm = (sec) => { const r = Math.round(sec); return `${Math.floor(r / 60)}:${pad(r % 60)}` }
      return [['Pace per km', `${mm(t / km)} /km`], ['Pace per mile', `${mm(t / (km / 1.609344))} /mi`], ['Speed', `${+(km / (t / 3600)).toFixed(2)} km/h  (${+(km / 1.609344 / (t / 3600)).toFixed(2)} mph)`]]
    },
  },
  'bmr-calculator': {
    fields: [S('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]), N('age', 'Age (years)', 30), N('w', 'Weight (kg)', 70), N('h', 'Height (cm)', 170), S('act', 'Activity', [['1.2', 'Sedentary'], ['1.375', 'Light (1–3 days/week)'], ['1.55', 'Moderate (3–5 days/week)'], ['1.725', 'Very active (6–7 days/week)']], '1.375')],
    compute: (v, F) => { need(v, 'age', 'w', 'h'); const bmr = 10 * +v.w + 6.25 * +v.h - 5 * +v.age + (v.sex === 'm' ? 5 : -161); return [['BMR', `${F(bmr, 0)} kcal/day`, 'Mifflin–St Jeor equation'], ['Maintenance calories (TDEE)', `${F(bmr * +v.act, 0)} kcal/day`], ['Note', 'These are population-average estimates, not medical advice.']] },
  },
  'cgpa-percentage': {
    fields: [S('m', 'Convert', [['c2p', 'CGPA → percentage'], ['p2c', 'Percentage → CGPA']]), N('v', 'Value', 8.4), N('k', 'Multiplier', 9.5)],
    compute: (v, F) => { need(v, 'v', 'k'); pos(+v.k, 'Multiplier must be above zero.'); return v.m === 'c2p' ? [['Percentage', pct(+v.v * +v.k)], ['Note', 'CBSE uses 9.5. Many universities use their own formula, so check yours.']] : [['CGPA', F(+v.v / +v.k, 2)], ['Note', 'CBSE uses 9.5. Many universities use their own formula, so check yours.']] },
  },
  'ohms-law-calculator': {
    fields: [T('v', 'Voltage V (volts)', '12', { hint: 'fill any two' }), T('i', 'Current I (amps)', '2'), T('r', 'Resistance R (ohms)', ''), T('p', 'Power P (watts)', '')],
    compute: (v, F) => {
      const f = ['v', 'i', 'r', 'p'].filter((k) => !blank(v[k])); if (f.length !== 2) throw new Error('Fill in exactly two values and leave the others empty.')
      let V = +v.v, I = +v.i, R = +v.r, P = +v.p; const has = (k) => !blank(v[k])
      if (has('v') && has('i')) { R = V / I; P = V * I } else if (has('v') && has('r')) { I = V / R; P = V ** 2 / R } else if (has('v') && has('p')) { I = P / V; R = V ** 2 / P } else if (has('i') && has('r')) { V = I * R; P = I * I * R } else if (has('i') && has('p')) { V = P / I; R = P / (I * I) } else { V = Math.sqrt(P * R); I = Math.sqrt(P / R) }
      if (![V, I, R, P].every(Number.isFinite)) throw new Error('Those values cannot be combined. Check for zeros.')
      return [['Voltage', `${F(V, 6)} V`], ['Current', `${F(I, 6)} A`], ['Resistance', `${F(R, 6)} Ω`], ['Power', `${F(P, 6)} W`]]
    },
  },
}

import { batch1Calcs } from './batch1-calcs.js'
Object.assign(calcs, batch1Calcs)

import { batch2Calcs } from './batch2-calcs.js'
Object.assign(calcs, batch2Calcs)

import { batch3Calcs } from './batch3-calcs.js'
Object.assign(calcs, batch3Calcs)

import { batch4Calcs } from './batch4-calcs.js'
Object.assign(calcs, batch4Calcs)

import { batch5Calcs } from './batch5-calcs.js'
Object.assign(calcs, batch5Calcs)

import { batch6Calcs } from './batch6-calcs.js'
Object.assign(calcs, batch6Calcs)

import { batch7Calcs } from './batch7-calcs.js'
Object.assign(calcs, batch7Calcs)

import { batch8Calcs } from './batch8-calcs.js'
Object.assign(calcs, batch8Calcs)

import { batch9Calcs } from './batch9-calcs.js'
Object.assign(calcs, batch9Calcs)
