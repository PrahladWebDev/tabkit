import { MORE } from './tools-more.js'

// Pure data. Add a tool = add one line here (+ a component in src/tools, or a transform in lib/transforms.js).
//   transform: true     -> text-in/text-out tool, config lives in lib/transforms.js under the same slug
//   component: 'Name'   -> src/tools/Name.jsx
//   handles: file kinds for the home-page file drop (image | pdf | zip | csv | json | text | any)
const T = (slug, name, cat, icon, desc, extra = {}) => ({ slug, name, cat, icon, desc, ...extra })

export const TOOLS = [
  // Text
  T('word-counter', 'Word Counter', 'text', 'AlignLeft', 'Words, characters, sentences and reading time.', { component: 'WordCounter', handles: ['text'], keywords: 'character count length' }),
  T('case-converter', 'Case Converter', 'text', 'CaseSensitive', 'UPPER, lower, Title, camelCase, snake_case and more.', { transform: true, handles: ['text'] }),
  T('sort-lines', 'Sort Lines', 'text', 'ArrowDownAZ', 'Sort lines A–Z, Z–A, by length or naturally.', { transform: true, handles: ['text'] }),
  T('remove-duplicate-lines', 'Remove Duplicate Lines', 'text', 'ListFilter', 'Keep the first copy of every repeated line.', { transform: true, handles: ['text'], keywords: 'dedupe unique' }),
  T('remove-empty-lines', 'Remove Empty Lines', 'text', 'Eraser', 'Delete blank lines from any text.', { transform: true, handles: ['text'] }),
  T('reverse-lines', 'Reverse Lines', 'text', 'ArrowUpDown', 'Flip the order of lines.', { transform: true, handles: ['text'] }),
  T('remove-extra-spaces', 'Remove Extra Spaces', 'text', 'Scissors', 'Collapse repeated spaces and trim each line.', { transform: true, handles: ['text'], keywords: 'whitespace trim' }),
  T('slugify', 'Slug Generator', 'text', 'Link2', 'Turn any title into a clean URL slug.', { transform: true, keywords: 'url seo' }),
  T('extract-urls', 'Extract URLs', 'text', 'Link', 'Pull every link out of a block of text.', { transform: true, handles: ['text'] }),
  T('extract-emails', 'Extract Emails', 'text', 'Mail', 'Find every email address in text.', { transform: true, handles: ['text'] }),
  T('lorem-ipsum', 'Lorem Ipsum Generator', 'text', 'Pilcrow', 'Placeholder paragraphs, sentences or words.', { component: 'LoremIpsum', keywords: 'dummy filler' }),
  T('diff-checker', 'Diff Checker', 'text', 'GitCompare', 'Compare two texts and see what changed.', { component: 'DiffChecker', keywords: 'compare difference' }),
  T('markdown-editor', 'Markdown Editor', 'text', 'FileText', 'Write Markdown with a live preview.', { component: 'MarkdownEditor', keywords: 'md preview' }),

  T('latex-editor', 'LaTeX Editor', 'text', 'FileText', 'Write LaTeX and compile real PDFs, with projects, packages, templates and references.', { component: 'LatexEditor', handles: ['text'], keywords: 'tex overleaf equation paper thesis resume beamer tikz bibtex pdf' }),

  // Developer
  T('json-formatter', 'JSON Formatter', 'developer', 'Braces', 'Validate, prettify and indent JSON.', { transform: true, handles: ['json'], keywords: 'pretty print validate beautify' }),
  T('json-minify', 'JSON Minifier', 'developer', 'Minimize2', 'Strip whitespace from JSON.', { transform: true, handles: ['json'], keywords: 'compress' }),
  T('base64-encode', 'Base64 Encode', 'developer', 'Binary', 'Encode text as Base64 (UTF-8 safe).', { transform: true }),
  T('base64-decode', 'Base64 Decode', 'developer', 'Binary', 'Decode Base64 back to text.', { transform: true }),
  T('url-encode', 'URL Encode', 'developer', 'Link', 'Percent-encode text for URLs.', { transform: true }),
  T('url-decode', 'URL Decode', 'developer', 'Link', 'Decode percent-encoded URLs.', { transform: true }),
  T('html-encode', 'HTML Encode', 'developer', 'Code', 'Escape text as HTML entities.', { transform: true }),
  T('html-decode', 'HTML Decode', 'developer', 'Code', 'Turn &amp; and &lt; back into characters.', { transform: true }),
  T('regex-tester', 'Regex Tester', 'developer', 'Regex', 'Live matches, capture groups and replace.', { component: 'RegexTester', keywords: 'regular expression' }),
  T('jwt-decoder', 'JWT Decoder', 'developer', 'KeyRound', 'Read a token’s header, claims and expiry.', { component: 'JwtDecoder', keywords: 'token json web' }),
  T('timestamp-converter', 'Timestamp Converter', 'developer', 'Clock', 'Unix time ⇄ readable dates.', { component: 'TimestampConverter', keywords: 'epoch unix date time' }),
  T('uuid-generator', 'UUID Generator', 'developer', 'Fingerprint', 'Generate v4 and time-ordered v7 UUIDs.', { component: 'UuidGenerator', keywords: 'guid id' }),
  T('sql-formatter', 'SQL Formatter', 'developer', 'Database', 'Format SQL for Postgres, MySQL and more.', { transform: true, handles: ['text'], keywords: 'beautify query' }),
  T('number-base', 'Number Base Converter', 'developer', 'Hash', 'Binary, octal, decimal, hex and base 36.', { component: 'NumberBase', keywords: 'binary hex octal' }),

  // Data
  T('csv-to-json', 'CSV to JSON', 'data', 'FileJson', 'Turn CSV rows into JSON objects.', { transform: true, handles: ['csv'] }),
  T('json-to-csv', 'JSON to CSV', 'data', 'FileSpreadsheet', 'Flatten a JSON array into CSV.', { transform: true, handles: ['json'] }),
  T('yaml-to-json', 'YAML to JSON', 'data', 'FileCode', 'Convert YAML into JSON.', { transform: true, handles: ['text'] }),
  T('json-to-yaml', 'JSON to YAML', 'data', 'FileCode', 'Convert JSON into YAML.', { transform: true, handles: ['json'] }),

  // Design
  T('color-converter', 'Color Converter', 'design', 'Pipette', 'HEX, RGB and HSL, plus a tint and shade scale.', { component: 'ColorConverter', keywords: 'hex rgb hsl picker palette' }),
  T('gradient-generator', 'Gradient Generator', 'design', 'Layers', 'Linear, radial and conic CSS gradients.', { component: 'GradientGenerator', keywords: 'css background' }),
  T('contrast-checker', 'Contrast Checker', 'design', 'Contrast', 'WCAG contrast ratio for text and backgrounds.', { component: 'ContrastChecker', keywords: 'accessibility a11y wcag' }),
  T('shadow-generator', 'Box Shadow Generator', 'design', 'Square', 'Tune a CSS box-shadow with a live preview.', { component: 'ShadowGenerator', keywords: 'css' }),
  T('qr-generator', 'QR Code Generator', 'design', 'QrCode', 'Make QR codes as PNG or SVG.', { component: 'QrGenerator', keywords: 'barcode link wifi' }),

  // Images
  T('image-compress', 'Image Compressor', 'images', 'ImageDown', 'Shrink JPEG, PNG and WebP with a quality slider.', { component: 'ImageTool', props: { mode: 'compress' }, handles: ['image'], keywords: 'reduce size optimize' }),
  T('image-convert', 'Image Converter', 'images', 'Image', 'Convert between PNG, JPEG and WebP.', { component: 'ImageTool', props: { mode: 'convert' }, handles: ['image'], keywords: 'png jpg webp' }),
  T('image-resize', 'Image Resizer', 'images', 'Scaling', 'Resize by pixels or percentage.', { component: 'ImageTool', props: { mode: 'resize' }, handles: ['image'], keywords: 'dimensions scale' }),
  T('image-strip', 'Remove Photo Metadata', 'images', 'EyeOff', 'Strip EXIF, GPS and camera data from photos.', { component: 'ImageTool', props: { mode: 'strip' }, handles: ['image'], keywords: 'exif privacy location' }),

  // PDF & Files
  T('pdf-merge', 'Merge PDF', 'pdf', 'Combine', 'Combine PDFs into one, in the order you choose.', { component: 'PdfMerge', handles: ['pdf'], keywords: 'join combine' }),
  T('pdf-split', 'Split & Extract PDF', 'pdf', 'Scissors', 'Extract, delete or split pages.', { component: 'PdfSplit', handles: ['pdf'], keywords: 'pages range' }),
  T('images-to-pdf', 'Images to PDF', 'pdf', 'FilePlus', 'Turn photos and scans into a PDF.', { component: 'ImagesToPdf', handles: ['image'], keywords: 'jpg png' }),
  T('zip-create', 'ZIP Creator', 'files', 'Archive', 'Bundle files into a ZIP.', { component: 'ZipCreate', handles: ['any'] }),
  T('zip-extract', 'ZIP Extractor', 'files', 'FolderOpen', 'Browse a ZIP and save the files you need.', { component: 'ZipExtract', handles: ['zip'], keywords: 'unzip' }),

  // Calculators
  T('unit-converter', 'Unit Converter', 'calculators', 'Ruler', 'Length, weight, temperature, data and more.', { component: 'UnitConverter', keywords: 'metric imperial' }),
  T('percentage-calculator', 'Percentage Calculator', 'calculators', 'Percent', 'Percent of, what percent, and percent change.', { component: 'PercentageCalculator' }),
  T('compound-interest', 'Compound Interest', 'calculators', 'TrendingUp', 'Growth with monthly contributions, year by year.', { component: 'CompoundInterest', keywords: 'savings investment sip' }),
  T('emi-calculator', 'Loan EMI Calculator', 'calculators', 'Landmark', 'Monthly payment, total interest and schedule.', { component: 'EmiCalculator', keywords: 'loan mortgage' }),

  // Security
  T('password-generator', 'Password Generator', 'security', 'KeyRound', 'Strong random passwords with an entropy estimate.', { component: 'PasswordGenerator', keywords: 'random secure' }),
  T('hash-generator', 'Hash Generator', 'security', 'ShieldCheck', 'SHA-1, SHA-256, SHA-384 and SHA-512 for text or files.', { component: 'HashGenerator', handles: ['any'], keywords: 'checksum sha' }),
  ...MORE,
]

export const POPULAR = ['photo-studio', 'video-studio', 'image-compress', 'pdf-merge', 'json-formatter', 'qr-generator', 'images-to-pdf', 'password-generator', 'word-counter']
export const BY_SLUG = Object.fromEntries(TOOLS.map((t) => [t.slug, t]))
