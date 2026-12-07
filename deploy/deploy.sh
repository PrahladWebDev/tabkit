#!/usr/bin/env bash
# Usage: ./deploy/deploy.sh user@your-vps-ip
set -euo pipefail
HOST="${1:?usage: ./deploy/deploy.sh user@your-vps-ip}"
npm ci
npm run build
rsync -avz --delete dist/ "$HOST:/var/www/tabkit/"
echo "Deployed."
