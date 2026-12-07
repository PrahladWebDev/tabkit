// Batch 1: extra calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const D = (key, label, def = 'today') => ({ key, label, type: 'date', def })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const pos = (x, msg) => { if (!(x > 0)) throw new Error(msg) }
const nums = (s) => String(s).split(/[\s,;]+/).filter(Boolean).map(Number)
const toDate = (s) => { if (!s) throw new Error('Choose a date.'); const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const longDate = (d) => d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
const GRADES = { 'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, 'D-': 0.7, F: 0 }

export const batch1Calcs = {
  'percentage-change': {
    fields: [N('a', 'Old value', 80), N('b', 'New value', 100)],
    compute: (v, F) => {
      need(v, 'a', 'b'); const a = +v.a, b = +v.b
      if (a === 0) throw new Error('The old value cannot be zero.')
      const p = ((b - a) / Math.abs(a)) * 100
      return [['Change', `${p >= 0 ? '+' : ''}${F(p, 2)}%`, p >= 0 ? 'Increase' : 'Decrease'], ['Difference', F(b - a, 4)], ['New is', `${F((b / a) * 100, 2)}% of old`]]
    },
  },
  'gpa-calculator': {
    fields: [T('c', 'Courses: grade and credits', 'A 4, B+ 3, A- 3, C 2', { hint: 'e.g. A 4, B+ 3' }), S('sc', 'Scale', [['4', '4.0 scale']])],
    compute: (v, F) => {
      const parts = v.c.split(',').map((x) => x.trim()).filter(Boolean)
      if (!parts.length) throw new Error('Enter at least one course, like A 4.')
      let pts = 0, cr = 0
      for (const p of parts) {
        const [g, c] = p.split(/\s+/), gp = GRADES[(g || '').toUpperCase()]
        if (gp === undefined || !(+c > 0)) throw new Error(`“${p}” is not valid. Use a letter grade then credits, like B+ 3.`)
        pts += gp * +c; cr += +c
      }
      return [['GPA', F(pts / cr, 2), `${parts.length} courses`], ['Total credits', F(cr, 2)], ['Grade points', F(pts, 2)]]
    },
  },
  'mortgage-calculator': {
    fields: [N('p', 'Home price', 400000), N('d', 'Down payment (%)', 20), N('r', 'Interest rate (% per year)', 6.5), N('y', 'Term (years)', 30), N('t', 'Property tax per year', 0), N('i', 'Insurance per year', 0)],
    compute: (v, F) => {
      need(v, 'p', 'd', 'r', 'y', 't', 'i'); pos(+v.p, 'Enter the home price.'); pos(+v.y, 'Term must be above zero.')
      const loan = +v.p * (1 - +v.d / 100), n = +v.y * 12, i = +v.r / 1200
      const emi = i === 0 ? loan / n : (loan * i * (1 + i) ** n) / ((1 + i) ** n - 1)
      const extra = (+v.t + +v.i) / 12
      return [['Monthly payment', F(emi + extra, 2), extra ? `Loan ${F(emi, 2)} + tax and insurance ${F(extra, 2)}` : 'Principal and interest'], ['Loan amount', F(loan, 0)], ['Total interest', F(emi * n - loan, 0)], ['Total of all payments', F(emi * n, 0)]]
    },
  },
  'rule-of-72': {
    fields: [S('m', 'Find', [['years', 'Years to double'], ['rate', 'Rate needed']]), N('x', 'Rate (% per year) or years', 8)],
    compute: (v, F) => {
      need(v, 'x'); pos(+v.x, 'Enter a number above zero.')
      return v.m === 'years' ? [['Years to double', F(72 / +v.x, 1), 'Rule of 72 estimate'], ['Exact', F(Math.log(2) / Math.log(1 + +v.x / 100), 2) + ' years']] : [['Rate needed', `${F(72 / +v.x, 2)}%`, 'To double in that many years'], ['Exact', `${F((2 ** (1 / +v.x) - 1) * 100, 2)}%`]]
    },
  },
  'ideal-weight-calculator': {
    fields: [S('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]), N('h', 'Height (cm)', 170)],
    compute: (v, F) => {
      need(v, 'h'); const cm = +v.h, inch = cm / 2.54 - 60, m = v.sex === 'm'
      if (cm < 120 || cm > 230) throw new Error('These formulas work for heights of 120 to 230 cm.')
      const dev = (m ? 50 : 45.5) + 2.3 * inch, rob = (m ? 52 : 49) + (m ? 1.9 : 1.7) * inch, mil = (m ? 56.2 : 53.1) + (m ? 1.41 : 1.36) * inch, ham = (m ? 48 : 45.4) + (m ? 2.7 : 2.2) * inch
      const avg = (dev + rob + mil + ham) / 4
      return [['Average estimate', `${F(avg, 1)} kg`, `${F(avg * 2.20462, 1)} lb`], ['Devine', `${F(dev, 1)} kg`], ['Robinson', `${F(rob, 1)} kg`], ['Miller', `${F(mil, 1)} kg`], ['Hamwi', `${F(ham, 1)} kg`], ['Note', 'These are rough formulas, not medical advice.']]
    },
  },
  'body-fat-calculator': {
    fields: [S('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]), N('h', 'Height (cm)', 175), N('n', 'Neck (cm)', 38), N('w', 'Waist (cm)', 85), N('hip', 'Hip (cm, women only)', 95), N('kg', 'Weight (kg)', 72)],
    compute: (v, F) => {
      need(v, 'h', 'n', 'w', 'kg'); const h = +v.h, n = +v.n, w = +v.w, hip = +v.hip
      let bf
      if (v.sex === 'm') { if (w <= n) throw new Error('Waist must be larger than neck.'); bf = 495 / (1.0324 - 0.19077 * Math.log10(w - n) + 0.15456 * Math.log10(h)) - 450 }
      else { if (w + hip <= n) throw new Error('Waist plus hip must be larger than neck.'); bf = 495 / (1.29579 - 0.35004 * Math.log10(w + hip - n) + 0.221 * Math.log10(h)) - 450 }
      if (!Number.isFinite(bf)) throw new Error('Check your measurements.')
      const fat = (bf / 100) * +v.kg
      return [['Body fat', `${F(bf, 1)}%`, 'US Navy method'], ['Fat mass', `${F(fat, 1)} kg`], ['Lean mass', `${F(+v.kg - fat, 1)} kg`], ['Note', 'An estimate only. Tape-measure results vary by a few percent.']]
    },
  },
  'water-intake-calculator': {
    fields: [N('kg', 'Weight (kg)', 70), N('min', 'Exercise per day (minutes)', 30)],
    compute: (v, F) => {
      need(v, 'kg', 'min'); pos(+v.kg, 'Enter your weight.')
      const l = +v.kg * 0.033 + (+v.min / 30) * 0.35
      return [['Daily water', `${F(l, 1)} litres`, `${F(l * 33.814, 0)} fl oz`], ['Glasses (250 ml)', F((l * 1000) / 250, 0)], ['Note', 'A general guideline. Needs rise with heat, illness and pregnancy.']]
    },
  },
  'due-date-calculator': {
    fields: [D('lmp', 'First day of last period', 'today')],
    compute: (v, F) => {
      const l = toDate(v.lmp), due = new Date(l.getTime() + 280 * 86400000), now = new Date(), d = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - l) / 86400000)
      const wk = Math.floor(d / 7), tri = d < 91 ? 'First trimester' : d < 189 ? 'Second trimester' : 'Third trimester'
      return [['Estimated due date', longDate(due), 'Naegele’s rule: 280 days after the last period'], ...(d >= 0 && d <= 300 ? [['Today', `${wk} weeks ${d % 7} days`, tri]] : []), ['Note', 'Only your doctor can confirm a due date. Most babies arrive within two weeks of it.']]
    },
  },
  'heart-rate-zones': {
    fields: [N('age', 'Age', 30), N('rest', 'Resting heart rate (bpm)', 60)],
    compute: (v, F) => {
      need(v, 'age', 'rest'); const max = 220 - +v.age, rest = +v.rest; pos(max - rest, 'Check age and resting rate.')
      const z = (a, b) => `${F(rest + (max - rest) * a, 0)} – ${F(rest + (max - rest) * b, 0)} bpm`
      return [['Max heart rate', `${F(max, 0)} bpm`, '220 minus age'], ['Zone 1 · Very light (50–60%)', z(0.5, 0.6)], ['Zone 2 · Fat burn (60–70%)', z(0.6, 0.7)], ['Zone 3 · Aerobic (70–80%)', z(0.7, 0.8)], ['Zone 4 · Threshold (80–90%)', z(0.8, 0.9)], ['Zone 5 · Maximum (90–100%)', z(0.9, 1)], ['Note', 'Karvonen method (heart-rate reserve). A guide, not medical advice.']]
    },
  },
  'standard-deviation-calculator': {
    fields: [T('x', 'Numbers (comma or space separated)', '4, 8, 15, 16, 23, 42')],
    compute: (v, F) => {
      const a = nums(v.x); if (a.length < 2 || a.some((x) => !Number.isFinite(x))) throw new Error('Enter at least two valid numbers.')
      const n = a.length, mean = a.reduce((s, x) => s + x, 0) / n, ss = a.reduce((s, x) => s + (x - mean) ** 2, 0), sorted = [...a].sort((p, q) => p - q)
      const med = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2
      return [['Sample std deviation', F(Math.sqrt(ss / (n - 1)), 6)], ['Population std deviation', F(Math.sqrt(ss / n), 6)], ['Mean', F(mean, 6)], ['Median', F(med, 6)], ['Variance (sample)', F(ss / (n - 1), 6)], ['Count', String(n)], ['Min / Max', `${F(sorted[0], 6)} / ${F(sorted[n - 1], 6)}`]]
    },
  },
  'credit-card-payoff': {
    fields: [N('b', 'Balance', 5000), N('apr', 'APR (%)', 22), N('pay', 'Monthly payment', 200)],
    compute: (v, F) => {
      need(v, 'b', 'apr', 'pay'); pos(+v.b, 'Enter your balance.'); const i = +v.apr / 1200, b = +v.b, p = +v.pay
      if (p <= b * i) throw new Error(`Your payment must be above the monthly interest (${F(b * i, 2)}) or the balance never falls.`)
      const n = i === 0 ? b / p : -Math.log(1 - (b * i) / p) / Math.log(1 + i), total = p * n
      const mo = Math.ceil(n)
      return [['Time to pay off', `${Math.floor(mo / 12)} yr ${mo % 12} mo`, `${mo} payments`], ['Total interest', F(total - b, 2)], ['Total paid', F(total, 2)]]
    },
  },
  'gratuity-calculator': {
    fields: [N('s', 'Last drawn salary (basic + DA) per month', 50000), N('y', 'Years of service', 8)],
    compute: (v, F) => {
      need(v, 's', 'y'); pos(+v.s, 'Enter the monthly salary.'); const yrs = Math.round(+v.y)
      if (yrs < 5) return [['Gratuity', '₹0', 'Normally payable after 5 years of service'], ['Note', 'Exceptions apply on death or disability.']]
      const g = (+v.s * 15 * yrs) / 26
      return [['Gratuity', `₹${F(Math.min(g, 2500000), 0)}`, g > 2500000 ? 'Capped at ₹25 lakh' : 'Formula: salary × 15 ÷ 26 × years'], ['Years counted', String(yrs), 'Rounded: 6 months or more counts as a full year'], ['Note', 'Check your company policy and current law for exact rules.']]
    },
  },
}
