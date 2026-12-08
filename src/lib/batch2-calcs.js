// Batch 2: extra calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const D = (key, label, def = 'today') => ({ key, label, type: 'date', def })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const pos = (x, msg) => { if (!(x > 0)) throw new Error(msg) }
const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const toDate = (s) => { if (!s) throw new Error('Choose a date.'); const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d) }
const clock = (min) => { min = ((Math.round(min) % 1440) + 1440) % 1440; const h = Math.floor(min / 60), m = min % 60; return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}` }
const parseClock = (s) => {
  const m = String(s).trim().match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)?$/i)
  if (!m) throw new Error('Type the time like 07:30 or 10:45 PM.')
  let h = +m[1]; const min = +m[2], ap = (m[3] || '').toLowerCase()
  if (min > 59 || h > 23 || (ap && (h < 1 || h > 12))) throw new Error('That is not a valid time.')
  if (ap === 'pm' && h < 12) h += 12
  if (ap === 'am' && h === 12) h = 0
  return h * 60 + min
}
const hrs = (c) => `${(c * 1.5).toString().replace('.5', '½')} hours`

const WEEKOFF = { sun: [0], satsun: [0, 6], none: [], fri: [5], frisat: [5, 6] }

export const batch2Calcs = {
  'ppf-calculator': {
    fields: [N('d', 'Yearly deposit', 150000, { hint: 'Up to 1,50,000 a year' }), N('r', 'Interest rate (% per year)', 7.1), N('y', 'Years', 15, { presets: [15, 20, 25, 30] })],
    compute: (v, F) => {
      need(v, 'd', 'r', 'y'); pos(+v.d, 'Enter a yearly deposit above zero.'); pos(+v.y, 'Enter the number of years.')
      if (+v.y > 50) throw new Error('Use 50 years or fewer.')
      let bal = 0; const r = +v.r / 100
      for (let i = 0; i < Math.round(+v.y); i++) bal = (bal + +v.d) * (1 + r)
      const inv = +v.d * Math.round(+v.y)
      return [['Maturity value', F(bal, 0), `After ${Math.round(+v.y)} years`], ['Total invested', F(inv, 0)], ['Interest earned', F(bal - inv, 0)], ['Note', 'Assumes one deposit at the start of every year and a fixed rate. Real PPF rates are reset every quarter, and the yearly limit is 1,50,000.']]
    },
  },

  'rd-calculator': {
    fields: [N('p', 'Monthly deposit', 5000), N('r', 'Interest rate (% per year)', 6.5), N('y', 'Period (years)', 5, { presets: [1, 2, 3, 5, 10] })],
    compute: (v, F) => {
      need(v, 'p', 'r', 'y'); pos(+v.p, 'Enter a monthly deposit above zero.'); pos(+v.y, 'Enter the period in years.')
      const n = Math.round(+v.y * 12); if (n < 1 || n > 600) throw new Error('Use a period between 1 month and 50 years.')
      const q = 1 + +v.r / 400; let m = 0
      for (let i = 1; i <= n; i++) m += +v.p * q ** ((n - i + 1) / 3)
      const inv = +v.p * n
      return [['Maturity amount', F(m, 0), `${n} monthly deposits`], ['Total deposited', F(inv, 0)], ['Interest earned', F(m - inv, 0)], ['Note', 'Interest is compounded every quarter, as most Indian banks do. Your bank’s figure may differ by a few rupees.']]
    },
  },

  'tdee-calculator': {
    fields: [S('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]), N('a', 'Age (years)', 30), N('w', 'Weight (kg)', 70), N('h', 'Height (cm)', 170), S('act', 'Activity level', [['1.2', 'Sedentary (desk job, little exercise)'], ['1.375', 'Light (exercise 1–3 days a week)'], ['1.55', 'Moderate (3–5 days a week)'], ['1.725', 'Very active (6–7 days a week)'], ['1.9', 'Extra active (physical job and training)']], '1.375')],
    compute: (v, F) => {
      need(v, 'a', 'w', 'h')
      if (+v.a < 18 || +v.a > 100) throw new Error('This estimate is for adults aged 18 to 100.')
      pos(+v.w, 'Enter your weight.'); pos(+v.h, 'Enter your height.')
      const bmr = 10 * +v.w + 6.25 * +v.h - 5 * +v.a + (v.sex === 'm' ? 5 : -161), tdee = bmr * +v.act
      return [['Maintenance calories', `${F(tdee, 0)} kcal/day`, 'Mifflin–St Jeor × activity'], ['Basal metabolic rate', `${F(bmr, 0)} kcal/day`, 'At complete rest'], ['Gentle deficit (−250)', `${F(tdee - 250, 0)} kcal/day`], ['Gentle surplus (+250)', `${F(tdee + 250, 0)} kcal/day`], ['Note', 'A rough estimate for healthy adults. For weight goals, or if you have a medical condition, check with a doctor or dietitian.']]
    },
  },

  'sleep-calculator': {
    fields: [S('mode', 'Plan by', [['wake', 'I need to wake up at'], ['bed', 'I am going to bed at']]), T('t', 'Time', '07:00', { hint: '07:00 or 10:30 PM' })],
    compute: (v) => {
      const t = parseClock(v.t), FALL = 15, CYC = 90
      const at = (c) => (v.mode === 'wake' ? t - c * CYC - FALL : t + FALL + c * CYC)
      const head = v.mode === 'wake' ? 'Go to bed at' : 'Wake up at'
      return [[`${head} (5 cycles)`, clock(at(5)), `${hrs(5)} of sleep`], [`${head} (6 cycles)`, clock(at(6)), `${hrs(6)} of sleep`], [`${head} (4 cycles)`, clock(at(4)), `${hrs(4)} of sleep`], ['Note', 'Sleep runs in cycles of about 90 minutes, and most people take around 15 minutes to fall asleep. Waking at the end of a cycle usually feels easier. Everyone differs.']]
    },
  },

  'working-days-calculator': {
    fields: [D('a', 'From', inDays(0)), D('b', 'To (included)', inDays(30)), S('off', 'Weekly off', [['sun', 'Sunday only'], ['satsun', 'Saturday and Sunday'], ['none', 'None (count every day)'], ['fri', 'Friday only'], ['frisat', 'Friday and Saturday']]), T('h', 'Holidays to skip', '', { hint: '2026-12-25, 2027-01-26' })],
    compute: (v, F) => {
      const a = toDate(v.a), b = toDate(v.b)
      if (b < a) throw new Error('The end date must be on or after the start date.')
      const total = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000) + 1
      if (total > 36600) throw new Error('Use a range of 100 years or less.')
      const hol = new Set((v.h || '').split(/[\s,;]+/).filter(Boolean).map((x) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) throw new Error(`“${x}” is not a date. Use YYYY-MM-DD, like 2026-12-25.`); return x }))
      const off = WEEKOFF[v.off]; let work = 0, offs = 0, skipped = 0
      for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
        if (off.includes(d.getDay())) offs++
        else if (hol.has(iso(d))) skipped++
        else work++
      }
      return [['Working days', F(work, 0), `${F(total, 0)} calendar days, both dates included`], ['Weekly offs', F(offs, 0)], ['Holidays skipped', F(skipped, 0), 'Only those on working days in the range'], ['Weeks', F(total / 7, 1)]]
    },
  },

  'electricity-cost-calculator': {
    fields: [N('w', 'Power of one appliance (watts)', 1500, { hint: 'Printed on the label' }), N('q', 'Number of appliances', 1), N('h', 'Hours used per day', 4), N('d', 'Days used per month', 30), N('rate', 'Price per unit (kWh)', 8, { hint: 'On your electricity bill' })],
    compute: (v, F) => {
      need(v, 'w', 'q', 'h', 'd', 'rate'); pos(+v.w, 'Enter the power in watts.')
      if (+v.h < 0 || +v.h > 24) throw new Error('Hours per day must be between 0 and 24.')
      const day = (+v.w * +v.q * +v.h) / 1000, month = day * +v.d
      return [['Cost per month', F(month * +v.rate, 2), `${F(month, 2)} units (kWh)`], ['Cost per day', F(day * +v.rate, 2), `${F(day, 3)} units`], ['Cost per year', F(month * 12 * +v.rate, 2)], ['Energy per year', `${F(month * 12, 1)} kWh`]]
    },
  },

  'paint-calculator': {
    fields: [N('l', 'Room length (m)', 4), N('w', 'Room width (m)', 3.5), N('h', 'Wall height (m)', 2.8), N('dr', 'Doors', 1), N('wn', 'Windows', 2), N('c', 'Coats', 2), N('cov', 'Coverage (m² per litre)', 10, { hint: 'On the paint tin' }), S('ceil', 'Paint', [['no', 'Walls only'], ['yes', 'Walls and ceiling']])],
    compute: (v, F) => {
      need(v, 'l', 'w', 'h', 'dr', 'wn', 'c', 'cov'); pos(+v.l, 'Enter the room length.'); pos(+v.w, 'Enter the room width.'); pos(+v.h, 'Enter the wall height.'); pos(+v.cov, 'Enter the coverage per litre.'); pos(+v.c, 'Use at least one coat.')
      const walls = 2 * (+v.l + +v.w) * +v.h - +v.dr * 1.8 - +v.wn * 1.5
      if (walls <= 0) throw new Error('The doors and windows are larger than the walls. Check the numbers.')
      const ceil = v.ceil === 'yes' ? +v.l * +v.w : 0, area = walls + ceil, litres = (area * +v.c) / +v.cov
      const rows = [['Paint needed', `${F(litres, 1)} litres`, `${F(+v.c, 0)} coats`], ['With 10% spare', `${F(litres * 1.1, 1)} litres`, 'Buy this much'], ['Wall area to paint', `${F(walls, 1)} m²`]]
      if (ceil) rows.push(['Ceiling area', `${F(ceil, 1)} m²`])
      rows.push(['Note', 'A door counts as 1.8 m² and a window as 1.5 m². Rough walls and dark colors need more paint.'])
      return rows
    },
  },

  'tile-calculator': {
    fields: [N('l', 'Floor length (m)', 4), N('w', 'Floor width (m)', 3), N('tl', 'Tile length (cm)', 60), N('tw', 'Tile width (cm)', 60), N('ws', 'Wastage (%)', 10, { presets: [5, 10, 15] }), N('pk', 'Tiles per box (optional)', 4)],
    compute: (v, F) => {
      need(v, 'l', 'w', 'tl', 'tw', 'ws'); pos(+v.l, 'Enter the floor length.'); pos(+v.w, 'Enter the floor width.'); pos(+v.tl, 'Enter the tile length.'); pos(+v.tw, 'Enter the tile width.')
      const area = +v.l * +v.w, exact = Math.ceil(area / ((+v.tl * +v.tw) / 10000)), buy = Math.ceil(exact * (1 + +v.ws / 100))
      const rows = [['Tiles to buy', F(buy, 0), `Includes ${F(+v.ws, 1)}% extra for cuts and breakage`], ['Tiles for the exact area', F(exact, 0)], ['Floor area', `${F(area, 2)} m²`]]
      if (+v.pk > 0) rows.push(['Boxes', F(Math.ceil(buy / +v.pk), 0), `${F(+v.pk, 0)} tiles per box`])
      return rows
    },
  },

  'weighted-grade-calculator': {
    fields: [T('c', 'Scores and weights', '90 30, 85 20, 78 25', { hint: 'score weight, score weight' }), N('t', 'Target for the whole course (%)', 85)],
    compute: (v, F) => {
      const parts = v.c.split(',').map((x) => x.trim()).filter(Boolean)
      if (!parts.length) throw new Error('Enter at least one score and weight, like 90 30.')
      let W = 0, P = 0
      for (const p of parts) {
        const [s, w] = p.split(/\s+/).map(Number)
        if (!Number.isFinite(s) || !(w > 0)) throw new Error(`“${p}” is not valid. Write the score, a space, then the weight, like 90 30.`)
        W += w; P += s * w
      }
      if (W > 100.001) throw new Error('The weights add up to more than 100%.')
      const rows = [['Grade so far', `${F(P / W, 2)}%`, `Based on ${F(W, 1)}% of the course`], ['Points earned', `${F(P / 100, 2)} of ${F(W, 1)}`]]
      if (W < 99.999 && v.t !== '' && !Number.isNaN(+v.t)) {
        const rem = 100 - W, need = (+v.t * 100 - P) / rem
        rows.push([`Needed on the remaining ${F(rem, 1)}%`, need <= 0 ? 'Already secured' : `${F(need, 2)}%`, need > 100 ? 'Above 100%, so the target may be out of reach' : `To finish on ${F(+v.t, 1)}%`])
      }
      return rows
    },
  },

  'concrete-calculator': {
    fields: [N('l', 'Length (m)', 5), N('w', 'Width (m)', 4), N('d', 'Thickness (cm)', 10), N('ws', 'Wastage (%)', 5), S('mix', 'Mix', [['1,2,4', 'M15 (1 : 2 : 4)'], ['1,1.5,3', 'M20 (1 : 1.5 : 3)'], ['1,1,2', 'M25 (1 : 1 : 2)']], '1,1.5,3')],
    compute: (v, F) => {
      need(v, 'l', 'w', 'd', 'ws'); pos(+v.l, 'Enter the length.'); pos(+v.w, 'Enter the width.'); pos(+v.d, 'Enter the thickness.')
      const vol = +v.l * +v.w * (+v.d / 100) * (1 + +v.ws / 100), dry = vol * 1.54
      const [c, s, a] = v.mix.split(',').map(Number), tot = c + s + a
      const cement = (dry * c) / tot
      return [['Concrete needed', `${F(vol, 3)} m³`, `Includes ${F(+v.ws, 1)}% wastage`], ['Cement', `${F(Math.ceil(cement / 0.0347), 0)} bags`, '50 kg bags'], ['Sand', `${F((dry * s) / tot, 2)} m³`], ['Aggregate', `${F((dry * a) / tot, 2)} m³`], ['Note', 'A rough estimate using a dry volume factor of 1.54. Ask your engineer or contractor before ordering.']]
    },
  },
}
