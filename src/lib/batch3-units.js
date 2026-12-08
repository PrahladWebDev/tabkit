// Batch 3: extra unit categories. Merged into UNITS by units.js.
export const units3 = {
  force: { name: 'Force', base: 'N', u: { N: 1, kN: 1000, MN: 1e6, mN: 0.001, kgf: 9.80665, gf: 0.00980665, tf: 9806.65, lbf: 4.4482216152605, ozf: 0.2780138509537, dyn: 1e-5, pdl: 0.138254954376 }, from: 'kgf', to: 'N' },
  datarate: { name: 'Data rate', base: 'bit/s', u: { 'bit/s': 1, 'kbit/s': 1e3, 'Mbit/s': 1e6, 'Gbit/s': 1e9, 'Tbit/s': 1e12, 'B/s': 8, 'KB/s': 8e3, 'MB/s': 8e6, 'GB/s': 8e9, 'KiB/s': 8192, 'MiB/s': 8388608, 'GiB/s': 8589934592 }, from: 'Mbit/s', to: 'MB/s' },
  density: { name: 'Density', base: 'kg/m³', u: { 'kg/m³': 1, 'g/cm³': 1000, 'g/mL': 1000, 'kg/L': 1000, 'g/L': 1, 'mg/mL': 1, 't/m³': 1000, 'lb/ft³': 16.01846337396, 'lb/in³': 27679.9047102, 'lb/gal (US)': 119.826427, 'oz/in³': 1729.99404 }, from: 'g/cm³', to: 'lb/ft³' },
  flow: { name: 'Flow rate', base: 'L/s', u: { 'L/s': 1, 'L/min': 1 / 60, 'L/h': 1 / 3600, 'mL/s': 0.001, 'm³/s': 1000, 'm³/h': 1000 / 3600, 'gal/min (US)': 3.785411784 / 60, 'gal/h (US)': 3.785411784 / 3600, 'ft³/min (CFM)': 28.316846592 / 60, 'ft³/s': 28.316846592 }, from: 'L/min', to: 'gal/min (US)' },
}
