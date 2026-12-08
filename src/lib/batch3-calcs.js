// Batch 3: extra calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const D = (key, label, def = 'today') => ({ key, label, type: 'date', def })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const pos = (x, msg) => { if (!(x > 0)) throw new Error(msg) }
const toDate = (s) => { if (!s) throw new Error('Choose a date.'); const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const ym = (m) => `${Math.floor(m / 12)} years ${m % 12} months`

export const batch3Calcs = {
  'step-up-sip-calculator': {
    fields: [N('p', 'Starting monthly investment', 10000), N('s', 'Yearly step-up (%)', 10), N('r', 'Expected return % per year', 12), N('y', 'Years', 10)],
    compute: (v, F) => {
      need(v, 'p', 's', 'r', 'y'); pos(+v.p, 'Enter a monthly investment above zero.'); pos(+v.y, 'Enter the number of years.')
      const n = Math.round(+v.y * 12); if (n < 1 || n > 600) throw new Error('Use a period from 1 month to 50 years.')
      const i = +v.r / 1200, g = 1 + +v.s / 100
      let fv = 0, inv = 0, flat = 0
      for (let m = 1; m <= n; m++) { const c = +v.p * g ** Math.floor((m - 1) / 12); fv = (fv + c) * (1 + i); inv += c; flat = (flat + +v.p) * (1 + i) }
      return [['Estimated value', F(fv, 0)], ['Amount invested', F(inv, 0)], ['Estimated gain', F(fv - inv, 0)], ['Without step-up', F(flat, 0), 'Same start, no yearly increase'], ['Monthly SIP in the last year', F(+v.p * g ** Math.floor((n - 1) / 12), 0)], ['Note', 'Returns are not guaranteed. This assumes a constant rate, which markets never deliver.']]
    },
  },

  'swp-calculator': {
    fields: [N('c', 'Starting corpus', 5000000), N('w', 'Monthly withdrawal', 30000), N('r', 'Expected return % per year', 8), N('y', 'Years', 20), N('inc', 'Yearly increase in withdrawal (%)', 0)],
    compute: (v, F) => {
      need(v, 'c', 'w', 'r', 'y', 'inc'); pos(+v.c, 'Enter the starting corpus.'); pos(+v.w, 'Enter a monthly withdrawal above zero.'); pos(+v.y, 'Enter the number of years.')
      const n = Math.round(+v.y * 12); if (n < 1 || n > 720) throw new Error('Use a period from 1 month to 60 years.')
      const i = +v.r / 1200, g = 1 + +v.inc / 100
      let bal = +v.c, taken = 0
      for (let m = 1; m <= n; m++) {
        const w = +v.w * g ** Math.floor((m - 1) / 12)
        if (bal < w) { taken += bal; return [['Money runs out after', ym(m - 1), `Before month ${m} of ${n}`], ['Total withdrawn', F(taken, 0)], ['Starting corpus', F(+v.c, 0)], ['Note', 'Withdrawals are taken at the start of each month, then the rest earns the monthly return.']] }
        bal = (bal - w) * (1 + i); taken += w
      }
      return [['Balance left', F(bal, 0), `After ${ym(n)}`], ['Total withdrawn', F(taken, 0)], ['Starting corpus', F(+v.c, 0)], ['Note', 'Withdrawals are taken at the start of each month, then the rest earns the monthly return. Returns are not guaranteed.']]
    },
  },

  'week-number-calculator': {
    fields: [D('d', 'Date')],
    compute: (v, F) => {
      const d = toDate(v.d), t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), dn = t.getUTCDay() || 7
      const day = Math.round((t - Date.UTC(d.getFullYear(), 0, 1)) / 86400000) + 1, total = isLeap(d.getFullYear()) ? 366 : 365
      t.setUTCDate(t.getUTCDate() + 4 - dn)
      const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7)
      return [['ISO week number', `Week ${w}`, `of ${y}`], ['Weekday', DAYS[d.getDay()]], ['Day of the year', `${F(day, 0)} of ${total}`], ['Days left in the year', F(total - day, 0)], ['Quarter', `Q${Math.floor(d.getMonth() / 3) + 1}`], ['Note', 'ISO weeks start on Monday, and week 1 is the week with the year’s first Thursday.']]
    },
  },

  'leap-year-checker': {
    fields: [N('y', 'Year', new Date().getFullYear())],
    compute: (v, F) => {
      need(v, 'y'); const y = +v.y
      if (!Number.isInteger(y) || y < 1 || y > 9999) throw new Error('Enter a whole year from 1 to 9999.')
      let nx = y + 1; while (!isLeap(nx)) nx++
      let pv = y - 1; while (pv > 0 && !isLeap(pv)) pv--
      return [[`${y}`, isLeap(y) ? 'Is a leap year' : 'Is not a leap year', isLeap(y) ? '366 days, with a 29 February' : '365 days'], ['Next leap year', String(nx)], ['Previous leap year', pv > 0 ? String(pv) : '–'], ['Note', 'A year is a leap year if it divides by 4, except century years, which must divide by 400.']]
    },
  },

  'bitrate-size-calculator': {
    fields: [N('br', 'Video bitrate (kbit/s)', 5000, { presets: [1500, 5000, 8000, 16000] }), N('ab', 'Audio bitrate (kbit/s)', 128, { hint: '0 if there is no audio' }), N('d', 'Duration (minutes)', 60)],
    compute: (v, F) => {
      need(v, 'br', 'ab', 'd'); if (+v.br < 0 || +v.ab < 0) throw new Error('Bitrates cannot be negative.'); pos(+v.br + +v.ab, 'Enter a bitrate above zero.'); pos(+v.d, 'Enter the duration.')
      const bytes = ((+v.br + +v.ab) * 1000 * +v.d * 60) / 8, mb = bytes / 1e6
      return [['File size', mb >= 1000 ? `${F(mb / 1000, 2)} GB` : `${F(mb, 1)} MB`, 'Using 1 MB = 1,000,000 bytes'], ['In megabytes', `${F(mb, 1)} MB`], ['In gigabytes', `${F(mb / 1000, 3)} GB`], ['Per minute', `${F(mb / +v.d, 2)} MB`], ['Per hour', `${F((mb / +v.d) * 60 / 1000, 2)} GB`]]
    },
  },

  'battery-life-calculator': {
    fields: [N('c', 'Battery capacity (mAh)', 5000), N('l', 'Average power draw (mA)', 250), N('e', 'Usable capacity (%)', 85, { hint: 'Real batteries give less than the label', presets: [70, 85, 100] })],
    compute: (v, F) => {
      need(v, 'c', 'l', 'e'); pos(+v.c, 'Enter the battery capacity.'); pos(+v.l, 'Enter the average draw.'); if (!(+v.e > 0 && +v.e <= 100)) throw new Error('Usable capacity must be between 1 and 100.')
      const h = (+v.c * (+v.e / 100)) / +v.l, hh = Math.floor(h), mm = Math.round((h - hh) * 60)
      return [['Battery life', h >= 48 ? `${F(h / 24, 1)} days` : `${hh} h ${mm} min`, `About ${F(h, 1)} hours`], ['Usable capacity', `${F(+v.c * (+v.e / 100), 0)} mAh`], ['In days', F(h / 24, 2)], ['Note', 'An estimate. Real draw changes with load, temperature and battery age.']]
    },
  },

  'one-rep-max-calculator': {
    fields: [N('w', 'Weight lifted', 80), N('r', 'Repetitions', 5)],
    compute: (v, F) => {
      need(v, 'w', 'r'); pos(+v.w, 'Enter the weight lifted.')
      const r = Math.round(+v.r); if (r < 1 || r > 30) throw new Error('Use 1 to 30 repetitions.')
      const w = +v.w, ep = w * (1 + r / 30), br = r < 37 ? (w * 36) / (37 - r) : NaN, lo = w * r ** 0.1, avg = (ep + br + lo) / 3
      return [['Estimated 1 rep max', F(avg, 1), 'Average of three formulas'], ['Epley', F(ep, 1)], ['Brzycki', F(br, 1)], ['Lombardi', F(lo, 1)], ['90% of max', F(avg * 0.9, 1)], ['80% of max', F(avg * 0.8, 1)], ['70% of max', F(avg * 0.7, 1)], ['60% of max', F(avg * 0.6, 1)], ['Note', 'Most accurate for 2 to 10 reps. Test heavy singles with a spotter.']]
    },
  },

  'factorial-calculator': {
    fields: [N('n', 'Number', 20)],
    compute: (v, F) => {
      need(v, 'n'); const n = +v.n
      if (!Number.isInteger(n) || n < 0 || n > 1000) throw new Error('Use a whole number from 0 to 1000.')
      let f = 1n; for (let i = 2n; i <= BigInt(n); i++) f *= i
      const s = f.toString(), zeros = s.length - s.replace(/0+$/, '').length
      const rows = s.length <= 6
        ? [[`${n}!`, s], ['Digits', F(s.length, 0)], ['Trailing zeros', F(zeros, 0)]]
        : [[`${n}!`, `${s[0]}.${s.slice(1, 7)} × 10^${s.length - 1}`, 'Scientific notation'], ['Digits', F(s.length, 0)], ['Trailing zeros', F(zeros, 0)]]
      if (s.length > 6 && s.length <= 60) rows.splice(1, 0, ['Exact value', s])
      return rows
    },
  },
}
