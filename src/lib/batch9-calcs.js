// Batch 9: investing, EV, shipping, student and social calculators. Merged into `calcs` by calcs.js.
const N = (key, label, def, extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const S = (key, label, choices, def) => ({ key, label, type: 'select', choices, def: def ?? choices[0][0] })
const need = (v, ...keys) => keys.forEach((k) => { if (v[k] === '' || Number.isNaN(+v[k])) throw new Error('Fill in every field with a number.') })
const has = (x) => x !== '' && x !== undefined && !Number.isNaN(+x)

// Future value of a monthly SIP at an annual return, invested at the start of each month
const sipFv = (mon, annual, months) => {
  const r = annual / 1200
  return r === 0 ? mon * months : mon * (((1 + r) ** months - 1) / r) * (1 + r)
}

export const batch9Calcs = {
  'cost-of-delay-calculator': {
    fields: [
      N('mon', 'Monthly investment', 10000),
      N('r', 'Expected return per year (%)', 12),
      N('yrs', 'Years until you need the money', 25),
      N('delay', 'Years you wait before starting', 5),
    ],
    compute: (v, F) => {
      need(v, 'mon', 'r', 'yrs', 'delay')
      const mon = +v.mon, r = +v.r, y = +v.yrs, d = +v.delay
      if (!(mon > 0)) throw new Error('Enter a monthly investment.')
      if (r < 0 || r > 50) throw new Error('Return must be between 0 and 50%.')
      if (!(y > 0 && y <= 60)) throw new Error('Years must be between 1 and 60.')
      if (d < 0 || d >= y) throw new Error('The wait must be at least 0 and shorter than the total years.')
      const now = sipFv(mon, r, Math.round(y * 12)), late = sipFv(mon, r, Math.round((y - d) * 12))
      const r12 = r / 1200
      const extra = r12 === 0 ? (now - late) / Math.round((y - d) * 12) : ((now - late) * r12) / (((1 + r12) ** Math.round((y - d) * 12) - 1) * (1 + r12))
      return [
        ['What waiting costs you', F(now - late, 0), `${F(((now - late) / now) * 100, 0)}% of what you would have had`],
        ['Corpus if you start today', F(now, 0), `${F(mon * y * 12, 0)} invested`],
        [`Corpus if you start after ${F(d, 1)} years`, F(late, 0), `${F(mon * (y - d) * 12, 0)} invested`],
        ['Monthly amount to catch up', F(mon + extra, 0), `That is ${F(extra, 0)} more each month to end at the same corpus`],
        ['Note', 'Assumes a steady return, which markets do not give. It shows why starting early matters, not what you will earn.'],
      ]
    },
  },

  'ev-vs-petrol-cost-calculator': {
    fields: [
      N('km', 'Distance you drive per month (km)', 1200),
      N('mil', 'Petrol or diesel car mileage (km per litre)', 15),
      N('fuel', 'Price of fuel per litre', 100),
      N('eff', 'EV efficiency (km per kWh)', 7, { hint: 'Often 6 to 8 for small cars' }),
      N('tariff', 'Electricity price per kWh', 8),
      N('loss', 'Charging losses (%)', 10),
      N('price', 'Extra price of the EV over the petrol car (optional)', 400000),
    ],
    compute: (v, F) => {
      need(v, 'km', 'mil', 'fuel', 'eff', 'tariff', 'loss')
      const km = +v.km, mil = +v.mil, fuel = +v.fuel, eff = +v.eff, tar = +v.tariff, loss = +v.loss / 100
      if (!(km > 0) || !(mil > 0) || !(eff > 0)) throw new Error('Distance, mileage and efficiency must be above zero.')
      if (fuel < 0 || tar < 0 || loss < 0 || loss >= 1) throw new Error('Check the fuel price, tariff and losses.')
      const petrol = (km / mil) * fuel, ev = (km / (eff * (1 - loss))) * tar
      const perKmP = petrol / km, perKmE = ev / km, save = petrol - ev
      const rows = [
        [save >= 0 ? 'You save each month' : 'The EV costs more each month', F(Math.abs(save), 0), `${F(Math.abs(save) * 12, 0)} a year`],
        ['Petrol or diesel per month', F(petrol, 0), `${F(perKmP, 2)} per km`],
        ['EV charging per month', F(ev, 0), `${F(perKmE, 2)} per km`],
        ['Energy used per month', `${F(km / (eff * (1 - loss)), 0)} kWh`],
      ]
      if (has(v.price) && +v.price > 0) rows.push(['Time to recover the extra price', save > 0 ? `${F(+v.price / (save * 12), 1)} years` : 'Never, at these prices', 'From fuel savings alone'])
      rows.push(['Note', 'Public fast chargers cost far more than home charging, so use a blended tariff if you charge away from home. Servicing, insurance and battery life are not included.'])
      return rows
    },
  },

  'water-tank-capacity-calculator': {
    fields: [
      S('shape', 'Tank shape', [['cyl', 'Round (cylinder)'], ['rect', 'Rectangular box']]),
      S('unit', 'Measured in', [['ft', 'Feet'], ['m', 'Metres'], ['cm', 'Centimetres'], ['in', 'Inches']]),
      N('a', 'Diameter (round) or length (box)', 4),
      N('b', 'Width (box only)', 3),
      N('h', 'Height', 5),
      N('fill', 'How full is it (%)', 100),
    ],
    compute: (v, F) => {
      need(v, 'a', 'h', 'fill')
      const k = { ft: 0.3048, m: 1, cm: 0.01, in: 0.0254 }[v.unit]
      const a = +v.a * k, h = +v.h * k, fill = +v.fill
      if (!(a > 0) || !(h > 0)) throw new Error('Enter the size and the height.')
      if (!(fill >= 0 && fill <= 100)) throw new Error('How full must be between 0 and 100.')
      let vol
      if (v.shape === 'cyl') vol = Math.PI * (a / 2) ** 2 * h
      else { need(v, 'b'); if (!(+v.b > 0)) throw new Error('Enter the width.'); vol = a * +v.b * k * h }
      const L = vol * 1000, cur = (L * fill) / 100
      return [
        ['Capacity', `${F(L, 0)} litres`, `${F(vol, 2)} cubic metres`],
        [`Water in it at ${F(fill, 0)}%`, `${F(cur, 0)} litres`],
        ['In gallons', `${F(L * 0.264172, 0)} US, ${F(L * 0.219969, 0)} imperial`],
        ['Days it lasts for a family of 4', `${F(cur / 600, 1)} days`, 'At about 150 litres per person per day'],
        ['Note', 'Measure inside the tank. A tank is never filled to the very top, so the usable volume is a little lower.'],
      ]
    },
  },

  'attendance-calculator': {
    fields: [
      N('att', 'Classes you attended', 42),
      N('tot', 'Total classes held so far', 60),
      N('req', 'Attendance you need (%)', 75),
    ],
    compute: (v, F) => {
      need(v, 'att', 'tot', 'req')
      const a = Math.floor(+v.att), t = Math.floor(+v.tot), r = +v.req
      if (t < 1) throw new Error('Enter the total classes held so far.')
      if (a < 0 || a > t) throw new Error('Classes attended must be between 0 and the total.')
      if (!(r > 0 && r < 100)) throw new Error('The attendance you need must be between 0 and 100.')
      const pct = (a / t) * 100
      const streak = Math.max(0, Math.ceil((r * t - 100 * a) / (100 - r)))
      const skip = Math.max(0, Math.floor((100 * a - r * t) / r))
      return [
        ['Your attendance', `${F(pct, 2)}%`, pct >= r ? 'You are above the limit' : 'You are below the limit'],
        pct >= r ? ['Classes you can still miss', F(skip, 0), `And stay at ${F(r, 0)}% or more, if no more are cancelled`] : ["Classes you must attend in a row", F(streak, 0), `With no absence, to reach ${F(r, 0)}%`],
        ['Attended', `${F(a, 0)} of ${F(t, 0)}`],
        ['Absent so far', F(t - a, 0)],
        ['Note', 'These numbers assume every future class is held and counted. Check how your college counts medical leave and holidays.'],
      ]
    },
  },

  'engagement-rate-calculator': {
    fields: [
      N('fol', 'Followers', 25000),
      N('likes', 'Likes (total on your posts)', 3200),
      N('com', 'Comments', 240),
      N('sh', 'Shares or saves (optional)', 180),
      N('posts', 'Number of posts', 10),
    ],
    compute: (v, F) => {
      need(v, 'fol', 'likes', 'com', 'posts')
      const f = +v.fol, p = Math.floor(+v.posts), l = +v.likes, c = +v.com, s = has(v.sh) ? +v.sh : 0
      if (!(f > 0)) throw new Error('Enter your follower count.')
      if (!(p >= 1)) throw new Error('Enter how many posts the totals cover.')
      if (l < 0 || c < 0 || s < 0) throw new Error('Counts cannot be negative.')
      const per = (l + c + s) / p, rate = (per / f) * 100
      const label = rate >= 6 ? 'Very high' : rate >= 3 ? 'High' : rate >= 1 ? 'Average' : 'Low'
      return [
        ['Engagement rate per post', `${F(rate, 2)}%`, `${label} for most accounts, though norms differ by platform and size`],
        ['Interactions per post', F(per, 1)],
        ['Total interactions', F(l + c + s, 0)],
        ['Likes per post', F(l / p, 1)],
        ['Comments per post', F(c / p, 1)],
        ['Note', 'Smaller accounts usually have higher rates. Some people divide by reach or views instead of followers, so compare only with numbers worked out the same way.'],
      ]
    },
  },

  'volumetric-weight-calculator': {
    fields: [
      N('l', 'Length (cm)', 40), N('w', 'Width (cm)', 30), N('h', 'Height (cm)', 25),
      N('actual', 'Actual weight (kg)', 2.5),
      S('div', 'Courier divisor', [['5000', '5000 (most couriers)'], ['4000', '4000'], ['6000', '6000 (some air freight)']]),
      N('qty', 'Number of parcels', 1),
      N('rate', 'Price per kg (optional)', ''),
    ],
    compute: (v, F) => {
      need(v, 'l', 'w', 'h', 'actual', 'qty')
      const l = +v.l, w = +v.w, h = +v.h, a = +v.actual, q = Math.floor(+v.qty), d = +v.div
      if (!(l > 0) || !(w > 0) || !(h > 0) || !(a > 0)) throw new Error('Enter the size and weight of the parcel.')
      if (!(q >= 1)) throw new Error('Enter at least one parcel.')
      const vol = (l * w * h) / d, chargeable = Math.max(vol, a)
      const rows = [
        ['Chargeable weight', `${F(chargeable, 2)} kg`, vol > a ? 'The size is higher than the weight, so you pay for the volume' : 'The actual weight is higher, so you pay for that'],
        ['Volumetric weight', `${F(vol, 2)} kg`, `${F(l, 1)} × ${F(w, 1)} × ${F(h, 1)} ÷ ${d}`],
        ['Actual weight', `${F(a, 2)} kg`],
      ]
      if (q > 1) rows.push(['Total chargeable weight', `${F(chargeable * q, 2)} kg`, `${q} parcels`])
      if (has(v.rate) && +v.rate > 0) rows.push(['Shipping cost', F(chargeable * q * +v.rate, 2)])
      if (vol > a * 1.5) rows.push(['Tip', 'A smaller box would cut the cost. Most of what you pay for is empty space.'])
      rows.push(['Note', 'Couriers often round up to the next 0.5 kg or 1 kg and set their own divisor. Check yours.'])
      return rows
    },
  },

  'selling-price-calculator': {
    fields: [
      N('cost', 'What the product costs you', 500),
      N('ship', 'Packing and shipping you pay (optional)', 60),
      N('margin', 'Profit you want (% of the selling price)', 20),
      N('fee', 'Marketplace and payment fees (% of the selling price)', 12),
      N('gst', 'GST on the sale (%)', 18),
    ],
    compute: (v, F) => {
      need(v, 'cost', 'margin', 'fee', 'gst')
      const cost = +v.cost, ship = has(v.ship) ? +v.ship : 0, m = +v.margin / 100, fee = +v.fee / 100, gst = +v.gst / 100
      if (!(cost > 0)) throw new Error('Enter what the product costs you.')
      if (ship < 0 || m < 0 || fee < 0 || gst < 0) throw new Error('Values cannot be negative.')
      if (m + fee >= 1) throw new Error('Profit and fees together must be less than 100%.')
      const base = (cost + ship) / (1 - m - fee), price = base * (1 + gst)
      return [
        ['Selling price to show customers', F(price, 2), `Includes ${F(gst * 100, 0)}% GST`],
        ['Price before GST', F(base, 2)],
        ['Your profit per sale', F(base * m, 2)],
        ['Fees paid per sale', F(base * fee, 2)],
        ['GST collected', F(price - base, 2), 'Goes to the tax office, not to you'],
        ['Markup on your cost', `${F((base / (cost + ship) - 1) * 100, 1)}%`],
        ['Note', 'This assumes the fee is charged on the price before GST. Some platforms charge it on the full price, so check your fee statement.'],
      ]
    },
  },

  'dividend-yield-calculator': {
    fields: [
      N('price', 'Current share price', 1500),
      N('div', 'Dividend per share each year', 45),
      N('buy', 'Price you paid per share (optional)', 1000),
      N('qty', 'Number of shares', 100),
      N('tax', 'Tax on dividends (%, optional)', 10),
    ],
    compute: (v, F) => {
      need(v, 'price', 'div', 'qty')
      const price = +v.price, div = +v.div, qty = Math.floor(+v.qty)
      if (!(price > 0)) throw new Error('Enter the current share price.')
      if (div < 0) throw new Error('Dividend cannot be negative.')
      if (!(qty >= 1)) throw new Error('Enter how many shares you hold.')
      const income = div * qty
      const rows = [
        ['Dividend yield', `${F((div / price) * 100, 2)}%`, 'Yearly dividend divided by the current price'],
        ['Dividend income per year', F(income, 2), `${F(income / 12, 2)} a month`],
      ]
      if (has(v.tax) && +v.tax > 0) rows.push(['After tax', F(income * (1 - +v.tax / 100), 2), `At ${F(+v.tax, 1)}% tax`])
      if (has(v.buy) && +v.buy > 0) rows.push(['Yield on your cost', `${F((div / +v.buy) * 100, 2)}%`, 'Dividend divided by what you paid'])
      rows.push(['Value of your shares', F(price * qty, 2)])
      rows.push(['Note', 'Dividends can be cut or skipped, so past payments do not promise future ones. A very high yield can mean the price has fallen because the market expects trouble.'])
      return rows
    },
  },
}
