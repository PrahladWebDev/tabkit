// Batch 5: marketing and SaaS calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const pct = (a, b, F, d = 2) => (b > 0 ? `${F((a / b) * 100, d)}%` : '–')

export const batch5Calcs = {
  'roas-calculator': {
    fields: [N('rev', 'Revenue from ads', 150000), N('spend', 'Ad spend', 40000), N('m', 'Gross margin % (optional)', 35, { hint: 'Leave blank to skip' })],
    compute: (v, F) => {
      need(v, 'rev', 'spend')
      if (!(+v.spend > 0)) throw new Error('Ad spend must be more than zero.')
      const roas = +v.rev / +v.spend, rows = [['ROAS', `${F(roas, 2)}×`, `${F(roas, 2)} earned for every 1 spent`], ['Revenue minus ad spend', F(+v.rev - +v.spend, 0)]]
      if (v.m !== '' && +v.m > 0 && +v.m <= 100) {
        const m = +v.m / 100, profit = +v.rev * m - +v.spend
        rows.push(['Break-even ROAS', `${F(1 / m, 2)}×`, 'Below this, the ads lose money'], ['Profit after ad spend', F(profit, 0)], ['Profit on ad spend (ROI)', `${F((profit / +v.spend) * 100, 1)}%`], ['Verdict', roas >= 1 / m ? 'Profitable' : 'Losing money'])
      }
      rows.push(['Note', 'ROAS uses revenue, not profit. Pair it with your margin to know if ads really pay.'])
      return rows
    },
  },

  'ad-cost-metrics-calculator': {
    fields: [N('spend', 'Ad spend', 25000), N('imp', 'Impressions', 500000), N('clk', 'Clicks', 8000), N('conv', 'Conversions', 320)],
    compute: (v, F) => {
      need(v, 'spend', 'imp', 'clk', 'conv')
      if (!(+v.spend > 0)) throw new Error('Enter your ad spend.')
      if (+v.clk > +v.imp && +v.imp > 0) throw new Error('Clicks cannot be more than impressions.')
      if (+v.conv > +v.clk && +v.clk > 0) throw new Error('Conversions cannot be more than clicks.')
      const d = (a, b, n = 2) => (b > 0 ? F(a / b, n) : '–')
      return [['CPM (per 1,000 impressions)', d(+v.spend * 1000, +v.imp)], ['CPC (per click)', d(+v.spend, +v.clk)], ['CPA (per conversion)', d(+v.spend, +v.conv)], ['CTR (click-through rate)', pct(+v.clk, +v.imp, F)], ['Conversion rate', pct(+v.conv, +v.clk, F)], ['Note', 'Conversion rate here is conversions divided by clicks.']]
    },
  },

  'customer-lifetime-value-calculator': {
    fields: [N('aov', 'Average order value', 1200), N('freq', 'Orders per customer per year', 4), N('yrs', 'Customer lifetime (years)', 3), N('m', 'Gross margin %', 40), N('cac', 'Cost to acquire a customer (optional)', 1500)],
    compute: (v, F) => {
      need(v, 'aov', 'freq', 'yrs', 'm')
      if (+v.m <= 0 || +v.m > 100) throw new Error('Gross margin must be between 0 and 100.')
      const rev = +v.aov * +v.freq * +v.yrs, ltv = rev * (+v.m / 100), rows = [['Lifetime revenue', F(rev, 0)], ['Lifetime value (gross profit)', F(ltv, 0), 'Revenue × margin']]
      if (v.cac !== '' && +v.cac > 0) {
        const mo = (+v.aov * +v.freq * (+v.m / 100)) / 12
        rows.push(['LTV : CAC', `${F(ltv / +v.cac, 2)} : 1`, ltv / +v.cac >= 3 ? 'At or above the common 3:1 target' : 'Below the common 3:1 target'], ['Months to earn back CAC', mo > 0 ? F(+v.cac / mo, 1) : '–'], ['Profit per customer after CAC', F(ltv - +v.cac, 0)])
      }
      return rows
    },
  },

  'churn-rate-calculator': {
    fields: [N('start', 'Customers at start of period', 1000), N('lost', 'Customers lost in the period', 45), N('added', 'New customers added (optional)', 80), S('per', 'Period length', [['m', 'Month'], ['q', 'Quarter'], ['y', 'Year']])],
    compute: (v, F) => {
      need(v, 'start', 'lost')
      if (!(+v.start > 0)) throw new Error('Enter your starting customer count.')
      if (+v.lost < 0 || +v.lost > +v.start) throw new Error('Lost customers cannot be more than the starting count.')
      const c = +v.lost / +v.start, name = { m: 'month', q: 'quarter', y: 'year' }[v.per], k = { m: 12, q: 4, y: 1 }[v.per]
      const rows = [[`Churn rate per ${name}`, `${F(c * 100, 2)}%`], ['Retention rate', `${F((1 - c) * 100, 2)}%`], ['Average customer lifetime', c > 0 ? `${F(1 / c, 1)} ${name}s` : 'No churn yet']]
      if (k > 1) rows.push(['Yearly churn if this continues', `${F((1 - (1 - c) ** k) * 100, 1)}%`, 'Compounded, not just × ' + k])
      if (v.added !== '' && +v.added >= 0) rows.push(['Net customer change', F(+v.added - +v.lost, 0), `End of period: ${F(+v.start - +v.lost + +v.added, 0)} customers`])
      return rows
    },
  },
}
