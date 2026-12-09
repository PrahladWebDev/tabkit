// Batch 6: tax, loan, server and design calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const has = (x) => x !== '' && x !== undefined && !Number.isNaN(+x)

const span = (months, F) => {
  const y = Math.floor(months / 12), m = months % 12
  return [y ? `${F(y, 0)} yr` : '', m || !y ? `${m} mo` : ''].filter(Boolean).join(' ')
}
const hms = (sec) => {
  if (sec >= 86400) return `${Math.floor(sec / 86400)}d ${Math.floor((sec % 86400) / 3600)}h ${Math.floor((sec % 3600) / 60)}m`
  if (sec >= 3600) return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m ${Math.round(sec % 60)}s`
  if (sec >= 60) return `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}s`
  return `${+sec.toFixed(2)}s`
}

export const batch6Calcs = {
  'hra-exemption-calculator': {
    fields: [
      N('basic', 'Basic salary + DA per month', 50000),
      N('hra', 'HRA you receive per month', 20000),
      N('rent', 'Rent you pay per month', 18000),
      S('city', 'City type', [['50', 'Metro (50% of basic)'], ['40', 'Non-metro (40% of basic)']]),
    ],
    compute: (v, F) => {
      need(v, 'basic', 'hra', 'rent')
      if (+v.basic <= 0) throw new Error('Enter your basic salary plus dearness allowance.')
      if (+v.hra < 0 || +v.rent < 0) throw new Error('Amounts cannot be negative.')
      const a = +v.hra, b = Math.max(0, +v.rent - 0.1 * +v.basic), c = (+v.city / 100) * +v.basic
      const ex = Math.min(a, b, c), least = ex === a ? 'HRA received' : ex === b ? 'Rent paid minus 10% of basic' : `${v.city}% of basic`
      return [
        ['HRA exempt from tax per month', F(ex, 0), `The lowest of the three, which is: ${least}`],
        ['HRA exempt per year', F(ex * 12, 0)],
        ['HRA that stays taxable per year', F((+v.hra - ex) * 12, 0)],
        ['1. HRA received', F(a, 0)],
        ['2. Rent paid minus 10% of basic', F(b, 0)],
        [`3. ${v.city}% of basic`, F(c, 0)],
        ['Note', 'HRA exemption applies only under the old tax regime. Rent above ₹1,00,000 a year needs the landlord’s PAN. Which cities count as metro is set by the income tax rules, so confirm yours before filing.'],
      ]
    },
  },

  'loan-prepayment-calculator': {
    fields: [
      N('p', 'Loan amount', 2500000),
      N('rate', 'Interest rate per year (%)', 8.75),
      N('yrs', 'Loan tenure (years)', 20),
      N('extra', 'Extra payment every month (optional)', 5000),
      N('lump', 'One-time prepayment (optional)', 200000),
      N('at', 'One-time prepayment is made after month', 12),
    ],
    compute: (v, F) => {
      need(v, 'p', 'rate', 'yrs')
      const P = +v.p, r = +v.rate / 1200, n = Math.round(+v.yrs * 12)
      const extra = has(v.extra) ? +v.extra : 0, lump = has(v.lump) ? +v.lump : 0, at = has(v.at) ? Math.round(+v.at) : 0
      if (P <= 0) throw new Error('Enter the loan amount.')
      if (+v.rate < 0 || +v.rate > 100) throw new Error('Interest rate must be between 0 and 100.')
      if (n < 1 || n > 600) throw new Error('Tenure must be between 1 month and 50 years.')
      if (extra < 0 || lump < 0) throw new Error('Prepayments cannot be negative.')
      const emi = r === 0 ? P / n : (P * r * (1 + r) ** n) / ((1 + r) ** n - 1)
      const sim = (ex, lp, when) => {
        let bal = P, m = 0, interest = 0
        while (bal > 0.005 && m < 1200) {
          m++
          const i = bal * r
          interest += i
          bal -= Math.min(bal, emi + ex - i)
          if (lp > 0 && m === when && bal > 0) bal = Math.max(0, bal - lp)
        }
        return { m, interest }
      }
      const base = sim(0, 0, 0), fast = sim(extra, lump, at)
      const saved = base.interest - fast.interest, sooner = base.m - fast.m
      return [
        ['Interest you save', F(Math.max(0, saved), 0), sooner > 0 ? `and you finish ${span(sooner, F)} early` : 'Add an extra payment to see the savings'],
        ['Time saved', sooner > 0 ? span(sooner, F) : '–'],
        ['Loan ends after', span(fast.m, F), `Instead of ${span(base.m, F)}`],
        ['Monthly EMI', F(emi, 0)],
        ['Total interest without prepaying', F(base.interest, 0)],
        ['Total interest with prepaying', F(fast.interest, 0)],
        ['Total you pay with prepaying', F(P + fast.interest, 0)],
        ['Note', 'Assumes a fixed rate and that your lender applies every extra payment to the principal. Check for prepayment charges, which some loans have.'],
      ]
    },
  },

  'uptime-sla-calculator': {
    fields: [
      N('pct', 'Uptime target (%)', 99.9, { presets: [99, 99.5, 99.9, 99.95, 99.99, 99.999] }),
      N('down', 'Downtime you had in a 30-day month, in minutes (optional)', '', { hint: 'Leave blank to skip' }),
    ],
    compute: (v, F) => {
      need(v, 'pct')
      const u = +v.pct
      if (u < 0 || u > 100) throw new Error('Uptime must be between 0 and 100.')
      const down = (days) => (1 - u / 100) * days * 86400
      const rows = [
        ['Downtime allowed per year', hms(down(365)), `${F(100 - u, 4)}% of the year`],
        ['Per month (30 days)', hms(down(30))],
        ['Per week', hms(down(7))],
        ['Per day', hms(down(1))],
      ]
      if (has(v.down)) {
        if (+v.down < 0 || +v.down > 43200) throw new Error('Downtime in a 30-day month must be between 0 and 43,200 minutes.')
        const act = (1 - +v.down / 43200) * 100
        rows.push(['Your uptime that month', `${F(act, 4)}%`, act >= u ? 'You met the target' : 'Below the target'])
      }
      rows.push(['Note', 'These figures use a 365-day year. Many SLAs measure per calendar month and exclude planned maintenance, so read your provider’s terms.'])
      return rows
    },
  },

  'raid-capacity-calculator': {
    fields: [
      S('lvl', 'RAID level', [['0', 'RAID 0 (stripe)'], ['1', 'RAID 1 (mirror)'], ['5', 'RAID 5'], ['6', 'RAID 6'], ['10', 'RAID 10'], ['j', 'JBOD (just joined)']], '5'),
      N('n', 'Number of disks', 4),
      N('size', 'Size of each disk (TB)', 4),
    ],
    compute: (v, F) => {
      need(v, 'n', 'size')
      const n = Math.floor(+v.n), s = +v.size, l = v.lvl
      if (n < 1 || n > 128) throw new Error('Use between 1 and 128 disks.')
      if (!(s > 0)) throw new Error('Enter the size of each disk.')
      const min = { 0: 2, 1: 2, 5: 3, 6: 4, 10: 4, j: 1 }[l]
      if (n < min) throw new Error(`This RAID level needs at least ${min} disks.`)
      if (l === '10' && n % 2) throw new Error('RAID 10 needs an even number of disks.')
      const usable = { 0: n * s, 1: s, 5: (n - 1) * s, 6: (n - 2) * s, 10: (n / 2) * s, j: n * s }[l]
      const tol = { 0: 'None. One failed disk loses everything', 1: `Up to ${n - 1} disks`, 5: '1 disk', 6: '2 disks', 10: '1 disk guaranteed, more if they are in different pairs', j: 'None. One failed disk loses its own data' }[l]
      const tib = (usable * 1e12) / 2 ** 40
      return [
        ['Usable capacity', `${F(usable, 2)} TB`, `${F((usable / (n * s)) * 100, 1)}% of the raw ${F(n * s, 2)} TB`],
        ['Capacity your computer will show', `${F(tib, 2)} TiB`, 'Operating systems count in 1,024s, so it looks smaller'],
        ['Disks you can lose', tol],
        ['Raw capacity', `${F(n * s, 2)} TB`],
        ['Note', 'RAID protects against a disk failing. It is not a backup, because deleted or corrupted files are copied across the disks too.'],
      ]
    },
  },

  'golden-ratio-calculator': {
    fields: [
      S('kind', 'The number you know is the', [['long', 'Longer part'], ['short', 'Shorter part'], ['whole', 'Whole (both parts together)']]),
      N('x', 'Value', 960),
    ],
    compute: (v, F) => {
      need(v, 'x')
      const x = +v.x
      if (!(x > 0)) throw new Error('Enter a number above zero.')
      const phi = (1 + Math.sqrt(5)) / 2
      const long = v.kind === 'long' ? x : v.kind === 'short' ? x * phi : x / phi
      const short = long / phi, whole = long + short
      const L = ['Longer part', F(long, 3)], Sh = ['Shorter part', F(short, 3)], W = ['Whole', F(whole, 3)]
      const [hero, other] = v.kind === 'long' ? [Sh, W] : v.kind === 'short' ? [L, W] : [L, Sh]
      return [
        hero,
        other,
        ['Ratio', `${F(phi, 6)} : 1`, 'The golden ratio, φ'],
        ['Note', 'Use it for a layout split, like a content column and a sidebar, or to size type: multiply a size by 1.618 for the next step up.'],
      ]
    },
  },

  'salary-hike-calculator': {
    fields: [
      N('cur', 'Current salary', 800000),
      N('pct', 'Hike (%)', 12, { hint: 'Fill this, or the new salary below' }),
      N('nw', 'New salary (optional)', '', { hint: 'Leave blank if you filled the hike' }),
      S('per', 'Salary is quoted', [['y', 'Per year'], ['m', 'Per month']]),
    ],
    compute: (v, F) => {
      need(v, 'cur')
      const cur = +v.cur
      if (!(cur > 0)) throw new Error('Enter your current salary.')
      let nw, pct
      if (has(v.nw)) { nw = +v.nw; if (nw < 0) throw new Error('New salary cannot be negative.'); pct = ((nw - cur) / cur) * 100 }
      else if (has(v.pct)) { pct = +v.pct; nw = cur * (1 + pct / 100) }
      else throw new Error('Fill in the hike percentage or the new salary.')
      const k = v.per === 'y' ? 12 : 1, yr = v.per === 'y' ? 'year' : 'month'
      return [
        [`New salary per ${yr}`, F(nw, 0), `${pct >= 0 ? '+' : ''}${F(pct, 2)}% from ${F(cur, 0)}`],
        ['Change per month', F((nw - cur) / (v.per === 'y' ? 12 : 1), 0)],
        ['Change per year', F((nw - cur) * (k === 12 ? 1 : 12), 0)],
        ['Note', 'These figures are before tax and deductions. Your take-home changes by less than the hike.'],
      ]
    },
  },
}
