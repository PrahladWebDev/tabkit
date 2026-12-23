# Tabkit

556 browser-only tools across 13 categories (text, developer, data, design, images, PDF, files, media, utilities, calculators, business, social, security). Vite + React + Tailwind. No backend: the build output is plain static files.

The LaTeX Editor runs a real TeX engine in the browser. Its files (about 125 MB) are in `public/tex`; see the README there.

The Background Remover runs its own model in the browser (46 MB, in `public/models`; see the README there). It uses the GPU when there is one and the CPU otherwise.

Photo Studio and Video Studio share `src/lib/studio` (WebGL color engine, text, undo, autosave) and `src/components/studio`. Video export uses WebCodecs through [Mediabunny](https://mediabunny.dev) (MPL-2.0) and writes MP4 where the browser can encode H.264, WebM otherwise.

## Before you build
Edit `src/config.js` (name, `url`, author, social links). `url` feeds `sitemap.xml` and `robots.txt`.

## Run locally
```bash
npm install
npm run dev
```

## Deploy to your VPS (Ubuntu + nginx)
One-time setup on the VPS:
```bash
sudo apt update && sudo apt install -y nginx rsync
sudo mkdir -p /var/www/tabkit && sudo chown $USER /var/www/tabkit
sudo nano /etc/nginx/sites-available/tabkit      # paste deploy/nginx.conf, set your domain
sudo ln -s /etc/nginx/sites-available/tabkit /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```
Every deploy, from your machine:
```bash
./deploy/deploy.sh user@your-vps-ip
```
No Node needed on the VPS. (Or upload `tabkit-dist.zip` contents straight into `/var/www/tabkit`.)

## Add a tool
Pick the shape that fits, then add one line to `src/data/tools-more.js` (or `tools.js`). Search, category pages, the ⌘K palette and the sitemap pick it up automatically.

| Kind | Registry helper | Where the logic lives |
|---|---|---|
| Text in, text out | `tr('slug', 'Name', 'cat', 'Icon', 'description')` | a config under the same slug in `src/lib/transforms2.js` |
| Calculator (fields → results) | `calc(...)` | `src/lib/calcs.js` |
| Unit converter | `unit(...)` | table in `src/lib/units.js` |
| Generator (random/static output) | `gen(...)` | `src/lib/gens.js` |
| Image effect (canvas) | `fx(...)` | mode in `src/lib/imagefx.js` |
| Reference table | `ref(...)` | data in `src/lib/refs.js` |
| Anything else | `T(...)` with `component: 'MyTool'` | `src/tools/MyTool.jsx` (default export) |

After adding a tool with a new icon, run `node scripts/gen-icons.mjs` to refresh `src/lib/icons.jsx`.

## Where to put sponsor slots / ads
Footer is in `src/components/Layout.jsx`; add a sponsors section in `src/pages/Home.jsx` below the hero.
