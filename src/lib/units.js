// Unit tables. Linear units list their size in the base unit; special categories carry their own functions.
export const UNITS = {
  length: { name: 'Length', base: 'm', u: { m: 1, km: 1000, cm: 0.01, mm: 0.001, µm: 1e-6, nm: 1e-9, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254, nmi: 1852, 'light-year': 9.4607304725808e15 }, from: 'm', to: 'ft' },
  weight: { name: 'Weight', base: 'kg', u: { kg: 1, g: 0.001, mg: 1e-6, µg: 1e-9, t: 1000, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318, 'short ton': 907.18474, 'long ton': 1016.0469088, quintal: 100, tola: 0.011663804 }, from: 'kg', to: 'lb' },
  area: { name: 'Area', base: 'm²', u: { 'm²': 1, 'km²': 1e6, 'cm²': 1e-4, 'mm²': 1e-6, ha: 1e4, acre: 4046.8564224, 'ft²': 0.09290304, 'yd²': 0.83612736, 'in²': 0.00064516, 'mi²': 2589988.110336, bigha: 2529.29, 'sq gaj': 0.83612736 }, from: 'm²', to: 'ft²' },
  volume: { name: 'Volume', base: 'L', u: { L: 1, mL: 0.001, 'm³': 1000, 'cm³': 0.001, 'gal (US)': 3.785411784, 'gal (UK)': 4.54609, qt: 0.946352946, pt: 0.473176473, cup: 0.2365882365, 'fl oz': 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375, 'ft³': 28.316846592 }, from: 'L', to: 'gal (US)' },
  cooking: { name: 'Cooking', base: 'mL', u: { mL: 1, L: 1000, tsp: 4.92892159375, tbsp: 14.78676478125, 'fl oz': 29.5735295625, cup: 236.5882365, pint: 473.176473, quart: 946.352946, 'gal (US)': 3785.411784, 'cup (metric)': 250 }, from: 'cup', to: 'mL' },
  speed: { name: 'Speed', base: 'm/s', u: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, kn: 0.514444, 'ft/s': 0.3048, mach: 340.29 }, from: 'km/h', to: 'mph' },
  time: { name: 'Time', base: 's', u: { ns: 1e-9, µs: 1e-6, ms: 0.001, s: 1, min: 60, h: 3600, day: 86400, week: 604800, month: 2629800, year: 31557600 }, from: 'h', to: 'min' },
  data: { name: 'Data size', base: 'B', u: { bit: 0.125, B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15, KiB: 1024, MiB: 1048576, GiB: 1073741824, TiB: 1099511627776 }, from: 'MB', to: 'MiB' },
  energy: { name: 'Energy', base: 'J', u: { J: 1, kJ: 1000, MJ: 1e6, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6, BTU: 1055.05585262, eV: 1.602176634e-19, 'ft·lbf': 1.3558179483 }, from: 'kcal', to: 'kJ' },
  pressure: { name: 'Pressure', base: 'Pa', u: { Pa: 1, kPa: 1000, MPa: 1e6, bar: 1e5, mbar: 100, atm: 101325, psi: 6894.757293168, mmHg: 133.322387415, inHg: 3386.389, Torr: 133.3223684 }, from: 'bar', to: 'psi' },
  power: { name: 'Power', base: 'W', u: { W: 1, kW: 1000, MW: 1e6, mW: 0.001, hp: 745.69987158, 'hp (metric)': 735.49875, 'BTU/h': 0.29307107, 'kcal/h': 1.163 }, from: 'kW', to: 'hp' },
  angle: { name: 'Angle', base: 'rad', u: { '°': Math.PI / 180, rad: 1, grad: Math.PI / 200, turn: 2 * Math.PI, arcmin: Math.PI / 10800, arcsec: Math.PI / 648000 }, from: '°', to: 'rad' },
  frequency: { name: 'Frequency', base: 'Hz', u: { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, rpm: 1 / 60, 'BPM': 1 / 60 }, from: 'MHz', to: 'GHz' },
  temperature: {
    name: 'Temperature', u: { '°C': 1, '°F': 1, K: 1, '°R': 1 }, from: '°C', to: '°F',
    conv: (x, f, t) => { const c = { '°C': (y) => y, '°F': (y) => (y - 32) * 5 / 9, K: (y) => y - 273.15, '°R': (y) => (y - 491.67) * 5 / 9 }[f](x); return { '°C': (y) => y, '°F': (y) => y * 9 / 5 + 32, K: (y) => y + 273.15, '°R': (y) => (y + 273.15) * 9 / 5 }[t](c) },
  },
  fuel: {
    name: 'Fuel economy', u: { 'km/L': 1, 'L/100km': 1, 'mpg (US)': 1, 'mpg (UK)': 1 }, from: 'km/L', to: 'mpg (US)',
    conv: (x, f, t) => { const kmpl = { 'km/L': (y) => y, 'L/100km': (y) => 100 / y, 'mpg (US)': (y) => y * 0.425143707, 'mpg (UK)': (y) => y * 0.354006189 }[f](x); return { 'km/L': (y) => y, 'L/100km': (y) => 100 / y, 'mpg (US)': (y) => y / 0.425143707, 'mpg (UK)': (y) => y / 0.354006189 }[t](kmpl) },
  },
}

import { units3 } from './batch3-units.js'
Object.assign(UNITS, units3)
