export const CATEGORIES = [
  { id: 'text', name: 'Text', blurb: 'Count, clean, convert and compare text.', color: '#2b4bff', icon: 'Type' },
  { id: 'developer', name: 'Developer', blurb: 'Encoders, formatters, testers and generators.', color: '#0f9d8a', icon: 'Code' },
  { id: 'data', name: 'Data', blurb: 'Move between CSV, JSON, XML and YAML.', color: '#d6336c', icon: 'Table' },
  { id: 'design', name: 'Design', blurb: 'Colors, gradients, CSS and screen tools.', color: '#8e44ec', icon: 'Palette' },
  { id: 'images', name: 'Images', blurb: 'Edit, compress, convert and clean photos.', color: '#e8890c', icon: 'Image' },
  { id: 'pdf', name: 'PDF', blurb: 'Merge, split, edit, sign and convert PDFs.', color: '#e03131', icon: 'FileText' },
  { id: 'files', name: 'Files', blurb: 'Zip, unzip, inspect and compare files.', color: '#1c7ed6', icon: 'FolderOpen' },
  { id: 'media', name: 'Media', blurb: 'Trim audio, grab video frames, make GIFs.', color: '#f08c00', icon: 'Film' },
  { id: 'utilities', name: 'Utilities', blurb: 'Unit converters, timers, randomizers and clocks.', color: '#12b886', icon: 'Wrench' },
  { id: 'calculators', name: 'Calculators', blurb: 'Money, dates, health, math and everyday sums.', color: '#2f9e44', icon: 'Calculator' },
  { id: 'business', name: 'Business', blurb: 'Invoices, receipts and the numbers behind a business.', color: '#7048e8', icon: 'Briefcase' },
  { id: 'social', name: 'Social', blurb: 'Post images, captions, hashtags and character limits.', color: '#e64980', icon: 'Share2' },
  { id: 'security', name: 'Security', blurb: 'Passwords, hashes, keys and encryption, locally.', color: '#c92a2a', icon: 'ShieldCheck' },
]
export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))
