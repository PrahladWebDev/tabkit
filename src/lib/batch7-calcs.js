// Batch 7: planning, business and statistics calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const has = (x) => x !== '' && x !== undefined && !Number.isNaN(+x)

// Standard normal CDF (Abramowitz and Stegun 7.1.26, error under 1.5e-7)
const erf = (x) => {
  const s = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a)
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)
  return s * y
}
const phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2))
const Z = { 90: 1.6449, 95: 1.96, 99: 2.5758 }

export const batch7Calcs = {
  'fire-number-calculator': {
    fields: [
      N('exp', 'Monthly expenses today', 60000),
      N('inf', 'Inflation per year (%)', 6),
      N('yrs', 'Years until you retire', 20),
      N('swr', 'Safe withdrawal rate per year (%)', 3.5),
      N('sav', 'Savings you already have', 1000000),
      N('ret', 'Expected return per year before retiring (%)', 10),
    ],
    compute: (v, F) => {
      need(v, 'exp', 'inf', 'yrs', 'swr', 'sav', 'ret')
      const exp = +v.exp, inf = +v.inf / 100, y = +v.yrs, swr = +v.swr / 100, sav = +v.sav, r = +v.ret / 100
      if (!(exp > 0)) throw new Error('Enter your monthly expenses.')
      if (!(y >= 0 && y <= 60)) throw new Error('Years until retirement must be between 0 and 60.')
      if (!(swr > 0 && swr <= 0.2)) throw new Error('Withdrawal rate must be above 0 and at most 20%.')
      if (sav < 0 || inf < -0.5 || r < -0.5) throw new Error('Check the savings, inflation and return values.')
      const annual = exp * 12, futAnnual = annual * (1 + inf) ** y, corpus = futAnnual / swr
      const grown = sav * (1 + r) ** y, gap = Math.max(0, corpus - grown)
      const rm = r / 12, n = Math.round(y * 12)
      const sip = n === 0 ? gap : rm === 0 ? gap / n : (gap * rm) / ((1 + rm) ** n - 1)
      return [
        ['Corpus you need when you retire', F(corpus, 0), `${F(1 / swr, 1)} times your yearly spending then`],
        ['Monthly investment needed from now', gap > 0 ? F(sip, 0) : '0', gap > 0 ? `for ${y} years at ${v.ret}% a year` : 'Your savings alone are enough'],
        ['Your monthly expenses then', F(futAnnual / 12, 0), `After ${y} years of ${v.inf}% inflation`],
        ['Your current savings grow to', F(grown, 0)],
        ['Gap still to fill', F(gap, 0)],
        ['Corpus in today’s money', F(annual / swr, 0)],
        ['Note', 'A rough plan, not advice. Returns are never steady, and a lower withdrawal rate is safer for a long retirement.'],
      ]
    },
  },

  'loan-eligibility-calculator': {
    fields: [
      N('inc', 'Monthly take-home income', 100000),
      N('emi', 'EMIs you already pay each month', 10000),
      N('foir', 'Share of income that can go to EMIs (%)', 50, { hint: 'Banks often allow 40 to 60' }),
      N('rate', 'Interest rate per year (%)', 8.75),
      N('yrs', 'Loan tenure (years)', 20),
    ],
    compute: (v, F) => {
      need(v, 'inc', 'emi', 'foir', 'rate', 'yrs')
      const inc = +v.inc, foir = +v.foir, r = +v.rate / 1200, n = Math.round(+v.yrs * 12)
      if (!(inc > 0)) throw new Error('Enter your monthly income.')
      if (!(foir > 0 && foir <= 100)) throw new Error('The EMI share must be between 0 and 100.')
      if (+v.emi < 0 || +v.rate < 0 || +v.rate > 100) throw new Error('Check the EMI and interest rate values.')
      if (n < 1 || n > 600) throw new Error('Tenure must be between 1 month and 50 years.')
      const cap = Math.max(0, (inc * foir) / 100 - +v.emi)
      const loan = r === 0 ? cap * n : (cap * (1 - (1 + r) ** -n)) / r
      return [
        ['Loan you may be eligible for', F(loan, 0), cap > 0 ? `at an EMI of ${F(cap, 0)}` : 'Your current EMIs already use the allowed share'],
        ['EMI you can afford', F(cap, 0)],
        ['Total interest over the loan', F(cap * n - loan, 0)],
        ['Total you would repay', F(cap * n, 0)],
        ['Note', 'A rough guide. Lenders also look at your credit score, age, job and the property or vehicle, so the real offer can differ.'],
      ]
    },
  },

  'gold-jewellery-price-calculator': {
    fields: [
      N('wt', 'Weight (grams)', 10),
      N('rate', 'Today’s price of 24K gold per gram', 12000, { hint: 'Check a jeweller or a rate site' }),
      S('k', 'Purity', [['24', '24K (pure)'], ['22', '22K'], ['18', '18K'], ['14', '14K']], '22'),
      N('mk', 'Making charges (% of gold value)', 10),
      N('gst', 'GST (%)', 3),
    ],
    compute: (v, F) => {
      need(v, 'wt', 'rate', 'mk', 'gst')
      const wt = +v.wt, rate = +v.rate
      if (!(wt > 0) || !(rate > 0)) throw new Error('Enter the weight and the gold rate.')
      if (+v.mk < 0 || +v.gst < 0) throw new Error('Making charges and GST cannot be negative.')
      const pr = (rate * +v.k) / 24, gold = pr * wt, mk = (gold * +v.mk) / 100, sub = gold + mk, gst = (sub * +v.gst) / 100, tot = sub + gst
      return [
        ['Total price', F(tot, 0), `About ${F(tot / wt, 0)} per gram all in`],
        [`Gold value (${v.k}K)`, F(gold, 0), `${F(pr, 0)} per gram`],
        ['Making charges', F(mk, 0)],
        ['Price before GST', F(sub, 0)],
        ['GST', F(gst, 0)],
        ['Note', 'Purity is worked out as karat divided by 24, which is how most jewellers quote it. Stones, hallmarking fees and discounts are not included, so your bill can differ.'],
      ]
    },
  },

  'eoq-calculator': {
    fields: [
      N('d', 'Units you sell per year', 12000),
      N('s', 'Cost to place one order', 500),
      N('h', 'Cost to hold one unit for a year', 24),
      N('lt', 'Supplier lead time (days, optional)', 7),
      N('ss', 'Safety stock (units, optional)', 100),
    ],
    compute: (v, F) => {
      need(v, 'd', 's', 'h')
      const d = +v.d, s = +v.s, h = +v.h
      if (!(d > 0) || !(s > 0) || !(h > 0)) throw new Error('Demand, order cost and holding cost must all be above zero.')
      const q = Math.sqrt((2 * d * s) / h), orders = d / q
      const rows = [
        ['Best order size', `${F(Math.ceil(q), 0)} units`, `Exact value ${F(q, 1)}`],
        ['Orders per year', F(orders, 1)],
        ['Days between orders', F(365 / orders, 1)],
        ['Yearly ordering cost', F(orders * s, 0)],
        ['Yearly holding cost', F((q / 2) * h, 0)],
        ['Total yearly cost', F(orders * s + (q / 2) * h, 0), 'Ordering plus holding, not counting the price of the goods'],
      ]
      if (has(v.lt)) rows.push(['Reorder when stock falls to', `${F(Math.ceil((d / 365) * +v.lt + (has(v.ss) ? +v.ss : 0)), 0)} units`, 'Demand during lead time plus safety stock'])
      rows.push(['Note', 'Assumes steady demand and a fixed price per unit. Round to what your supplier actually sells, such as full cartons.'])
      return rows
    },
  },

  'sample-size-calculator': {
    fields: [
      S('conf', 'Confidence level', [['90', '90%'], ['95', '95%'], ['99', '99%']], '95'),
      N('moe', 'Margin of error (%)', 5),
      N('p', 'Expected share who answer yes (%)', 50, { hint: 'Use 50 if you do not know' }),
      N('pop', 'Total population (optional)', '', { hint: 'Leave blank if large or unknown' }),
    ],
    compute: (v, F) => {
      need(v, 'moe', 'p')
      const e = +v.moe / 100, p = +v.p / 100, z = Z[v.conf]
      if (!(e > 0 && e < 1)) throw new Error('Margin of error must be between 0 and 100.')
      if (!(p > 0 && p < 1)) throw new Error('The expected share must be between 0 and 100.')
      const n0 = (z * z * p * (1 - p)) / (e * e)
      const rows = []
      if (has(v.pop)) {
        const N0 = Math.floor(+v.pop)
        if (N0 < 2) throw new Error('Population must be at least 2.')
        const n = n0 / (1 + (n0 - 1) / N0)
        rows.push(['People you need to survey', F(Math.min(N0, Math.ceil(n)), 0), `Out of ${F(N0, 0)}`])
        rows.push(['Without adjusting for population size', F(Math.ceil(n0), 0)])
      } else rows.push(['People you need to survey', F(Math.ceil(n0), 0)])
      rows.push(['Note', `This gives results within ±${v.moe}% at ${v.conf}% confidence. It assumes a random sample, so plan for people who do not reply by asking more of them.`])
      return rows
    },
  },

  'ab-test-significance-calculator': {
    fields: [
      N('na', 'Visitors who saw A', 5000), N('ca', 'Conversions on A', 200),
      N('nb', 'Visitors who saw B', 5000), N('cb', 'Conversions on B', 245),
      S('conf', 'Confidence level you need', [['90', '90%'], ['95', '95%'], ['99', '99%']], '95'),
    ],
    compute: (v, F) => {
      need(v, 'na', 'ca', 'nb', 'cb')
      const na = Math.floor(+v.na), nb = Math.floor(+v.nb), ca = Math.floor(+v.ca), cb = Math.floor(+v.cb)
      if (na < 1 || nb < 1) throw new Error('Each version needs at least one visitor.')
      if (ca < 0 || cb < 0 || ca > na || cb > nb) throw new Error('Conversions cannot be negative or more than the visitors.')
      const pa = ca / na, pb = cb / nb, pool = (ca + cb) / (na + nb), se = Math.sqrt(pool * (1 - pool) * (1 / na + 1 / nb))
      if (se === 0) throw new Error('Both versions have the same result at 0% or 100%, so there is nothing to compare.')
      const z = (pb - pa) / se, p = 2 * (1 - phi(Math.abs(z)))
      const alpha = 1 - +v.conf / 100, sig = p < alpha
      const seD = Math.sqrt((pa * (1 - pa)) / na + (pb * (1 - pb)) / nb), zc = Z[v.conf]
      const lo = (pb - pa - zc * seD) * 100, hi = (pb - pa + zc * seD) * 100
      const verdict = sig ? (pb > pa ? 'B wins' : 'A wins') : 'No clear winner yet'
      return [
        ['Result', verdict, sig ? `The gap is unlikely to be luck at ${v.conf}% confidence` : `The gap could easily be luck at ${v.conf}% confidence`],
        ['Conversion rate A', `${F(pa * 100, 2)}%`],
        ['Conversion rate B', `${F(pb * 100, 2)}%`],
        ['Change from A to B', pa > 0 ? `${pb >= pa ? '+' : ''}${F(((pb - pa) / pa) * 100, 2)}%` : '–', `${F((pb - pa) * 100, 2)} percentage points`],
        [`${v.conf}% range for that gap`, `${F(lo, 2)} to ${F(hi, 2)} points`],
        ['p-value', p < 0.0001 ? 'under 0.0001' : F(p, 4), 'The chance of a gap this big if A and B were really the same'],
        ['z-score', F(z, 3)],
        ['Note', 'Decide your sample size before the test and do not stop the moment it turns significant, because that inflates false wins. This is a two-sided test.'],
      ]
    },
  },

  'late-fee-calculator': {
    fields: [
      N('amt', 'Invoice amount', 50000),
      N('days', 'Days overdue', 30),
      N('rate', 'Late interest per month (%)', 1.5),
      N('flat', 'Flat late fee (optional)', 0),
    ],
    compute: (v, F) => {
      need(v, 'amt', 'days', 'rate')
      const amt = +v.amt, days = +v.days, rate = +v.rate, flat = has(v.flat) ? +v.flat : 0
      if (!(amt > 0)) throw new Error('Enter the invoice amount.')
      if (days < 0 || rate < 0 || flat < 0) throw new Error('Days, rate and fee cannot be negative.')
      const interest = (amt * rate * days) / 3000
      return [
        ['Total now due', F(amt + interest + flat, 0), `Invoice plus ${F(interest + flat, 0)} in late charges`],
        ['Late interest', F(interest, 0), `${v.rate}% a month for ${F(days, 0)} days, as simple interest`],
        ['Flat late fee', F(flat, 0)],
        ['Same rate per year', `${F(rate * 12, 2)}%`],
        ['Interest per extra day', F((amt * rate) / 3000, 2)],
        ['Note', 'Charge late fees only if your contract or invoice terms say so. A month is treated as 30 days.'],
      ]
    },
  },
}
