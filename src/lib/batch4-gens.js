// Batch 4: link generators (all static). Merged into `gens` by gens.js.
const N = (key, label, def = '', extra = {}) => ({ key, label, def: String(def), type: 'number', ...extra })
const T = (key, label, def = '', extra = {}) => ({ key, label, type: 'text', def, ...extra })
const enc = (s) => encodeURIComponent(s)

export const gens4 = {
  'whatsapp-link-generator': {
    static: true,
    fields: [T('cc', 'Country code (India is 91, the US is 1)', '91'), T('phone', 'Phone number (without the country code)', '9876543210'), T('msg', 'Pre-filled message (optional)', 'Hi! I found you on your website.')],
    generate: (v) => {
      const cc = v.cc.replace(/\D/g, '').replace(/^0+/, ''), local = v.phone.replace(/\D/g, '').replace(/^0+/, '')
      if (!cc) throw new Error('Enter the country code, like 91.')
      if (!local) throw new Error('Enter the phone number.')
      const num = cc + local
      if (num.length < 8 || num.length > 15) throw new Error('A full number has 8 to 15 digits including the country code. Check both boxes.')
      const link = `https://wa.me/${num}` + (v.msg.trim() ? `?text=${enc(v.msg.trim())}` : '')
      return { text: [link, '', `<a href="${link}" target="_blank" rel="noopener">Chat on WhatsApp</a>`].join('\n'), hint: 'The first line is the link. The second is ready-made HTML for a website button. Leading zeros and plus signs are removed for you.' }
    },
  },

  'utm-link-builder': {
    static: true,
    fields: [T('url', 'Website URL', 'https://example.com/pricing'), T('source', 'Campaign source (google, newsletter, instagram)', 'newsletter'), T('medium', 'Campaign medium (cpc, email, social, banner)', 'email'), T('campaign', 'Campaign name', 'spring_sale'), T('term', 'Campaign term (optional, paid search keywords)', ''), T('content', 'Campaign content (optional, tells two links apart)', '')],
    generate: (v) => {
      let u
      try { u = new URL(/^https?:\/\//i.test(v.url.trim()) ? v.url.trim() : 'https://' + v.url.trim()) } catch { throw new Error('Enter a full website address, like https://example.com.') }
      if (!u.hostname.includes('.')) throw new Error('Enter a full website address, like https://example.com.')
      if (!v.source.trim()) throw new Error('A source is required, like newsletter or google.')
      const add = { utm_source: v.source, utm_medium: v.medium, utm_campaign: v.campaign, utm_term: v.term, utm_content: v.content }
      for (const [k, val] of Object.entries(add)) if (val.trim()) u.searchParams.set(k, val.trim())
      return { text: u.toString().replace(/\+/g, '%20'), hint: 'Use lowercase and underscores for values. Analytics tools treat Email and email as two different sources.' }
    },
  },

  'upi-link-generator': {
    static: true,
    fields: [T('vpa', 'UPI ID', 'name@okbank'), T('name', 'Payee name', 'Your Name'), N('amt', 'Amount in ₹ (optional, empty lets the payer type it)', ''), T('note', 'Payment note (optional)', '')],
    generate: (v) => {
      const vpa = v.vpa.trim()
      if (!/^[\w.-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/.test(vpa)) throw new Error('Enter a UPI ID like name@bank.')
      if (!v.name.trim()) throw new Error('Enter the payee name.')
      const q = [`pa=${vpa}`, `pn=${enc(v.name.trim())}`]
      if (String(v.amt).trim() !== '') {
        const a = Number(v.amt)
        if (!(a > 0) || a > 1e7 || Math.abs(a * 100 - Math.round(a * 100)) > 1e-6) throw new Error('Enter an amount above zero with at most 2 decimals.')
        q.push(`am=${a.toFixed(2)}`)
      }
      q.push('cu=INR'); if (v.note.trim()) q.push(`tn=${enc(v.note.trim())}`)
      return { text: 'upi://pay?' + q.join('&'), hint: 'Paste this link into the QR Code Generator to make a payment QR. It opens in any UPI app on a phone. Check it with a small test payment first.' }
    },
  },
}
